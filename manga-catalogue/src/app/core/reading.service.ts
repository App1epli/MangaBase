import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import {
  ChapterPage,
  ChapterResponse,
  ReaderQuality,
  ReaderSettings,
  ReadingProgress
} from './manga-data';
import { proxiedCover } from './images';

const API_BASE_PATH = '/api/mangahook';
const PROGRESS_KEY = 'manga-hub:progress';
const READ_CHAPTERS_KEY = 'manga-hub:read-chapters';
const SETTINGS_KEY = 'manga-hub:reader-settings';
const HISTORY_LIMIT = 24;

const DEFAULT_SETTINGS: ReaderSettings = {
  mode: 'scroll',
  quality: 'data',
  width: 860,
  gap: false
};

export interface ChapterLoadError {
  message: string;
  externalUrl?: string;
}

@Injectable({ providedIn: 'root' })
export class ReadingService {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly chapterCache = new Map<string, ChapterResponse>();
  private readonly pendingChapters = new Map<string, Promise<ChapterResponse>>();

  readonly settings = signal<ReaderSettings>(this.readStorage(SETTINGS_KEY, DEFAULT_SETTINGS));
  readonly progress = signal<Record<string, ReadingProgress>>(
    Object.fromEntries(
      Object.entries(this.readStorage<Record<string, ReadingProgress>>(PROGRESS_KEY, {})).map(
        ([id, entry]) => [id, { ...entry, image: proxiedCover(entry.image) }]
      )
    )
  );
  readonly readChapters = signal<Record<string, string[]>>(this.readStorage(READ_CHAPTERS_KEY, {}));

  readonly history = computed(() =>
    Object.values(this.progress())
      .sort((left, right) => right.updatedAt - left.updatedAt)
      .slice(0, HISTORY_LIMIT)
  );

  async loadChapter(mangaId: string, chapterId: string): Promise<ChapterResponse> {
    const key = `${mangaId}/${chapterId}`;
    const cached = this.chapterCache.get(key);

    if (cached) {
      return cached;
    }

    const pending = this.pendingChapters.get(key);

    if (pending) {
      return pending;
    }

    const request = firstValueFrom(
      this.http.get<ChapterResponse>(`${API_BASE_PATH}/manga/${mangaId}/${chapterId}`)
    )
      .then((response) => {
        this.chapterCache.set(key, response);
        return response;
      })
      .finally(() => this.pendingChapters.delete(key));

    this.pendingChapters.set(key, request);
    return request;
  }

  prefetchChapter(mangaId: string, chapterId: string | null): void {
    if (chapterId) {
      void this.loadChapter(mangaId, chapterId).catch(() => undefined);
    }
  }

  describeError(error: unknown): ChapterLoadError {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 422) {
        return {
          message: 'Эта глава размещена на внешнем сайте и не открывается в читалке.',
          externalUrl: error.error?.externalUrl
        };
      }

      if (error.status === 0 || error.status === 504) {
        return {
          message: 'Сервер MangaHook не отвечает. Запустите его на http://localhost:3000 и нажмите «Повторить».'
        };
      }
    }

    return { message: 'Не удалось загрузить главу. Проверьте соединение и нажмите «Повторить».' };
  }

  /**
   * Pages load straight from MangaDex@Home. The <img> must not send a Referer,
   * otherwise MangaDex serves a placeholder; the proxy is only a fallback.
   */
  pageSource(page: ChapterPage, quality: ReaderQuality, viaProxy = false): string {
    const source = quality === 'saver' && page.imageSaver ? page.imageSaver : page.image;
    return viaProxy ? `${API_BASE_PATH}/image?url=${encodeURIComponent(source)}` : source;
  }

  updateSettings(patch: Partial<ReaderSettings>): void {
    this.settings.update((current) => ({ ...current, ...patch }));
    this.writeStorage(SETTINGS_KEY, this.settings());
  }

  getProgress(mangaId: string): ReadingProgress | null {
    return this.progress()[mangaId] ?? null;
  }

  isChapterRead(mangaId: string, chapterId: string): boolean {
    return this.readChapters()[mangaId]?.includes(chapterId) ?? false;
  }

  saveProgress(entry: Omit<ReadingProgress, 'updatedAt'>): void {
    this.progress.update((current) => ({
      ...current,
      [entry.mangaId]: { ...entry, updatedAt: Date.now() }
    }));
    this.writeStorage(PROGRESS_KEY, this.progress());

    if (entry.totalPages > 0 && entry.page >= entry.totalPages) {
      this.markChapterRead(entry.mangaId, entry.chapterId);
    }
  }

  markChapterRead(mangaId: string, chapterId: string): void {
    if (this.isChapterRead(mangaId, chapterId)) {
      return;
    }

    this.readChapters.update((current) => ({
      ...current,
      [mangaId]: [...(current[mangaId] ?? []), chapterId]
    }));
    this.writeStorage(READ_CHAPTERS_KEY, this.readChapters());
  }

  removeFromHistory(mangaId: string): void {
    this.progress.update(({ [mangaId]: _removed, ...rest }) => rest);
    this.writeStorage(PROGRESS_KEY, this.progress());
  }

  private readStorage<T>(key: string, fallback: T): T {
    if (!this.isBrowser) {
      return fallback;
    }

    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
    } catch {
      return fallback;
    }
  }

  private writeStorage(key: string, value: unknown): void {
    if (!this.isBrowser) {
      return;
    }

    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage may be full or disabled; reading still works without persistence.
    }
  }
}
