import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { MangaEntry } from '../../core/manga-data';
import { MangaStoreService } from '../../core/manga-store.service';
import { ReadingService } from '../../core/reading.service';

const CHAPTER_PAGE_SIZE = 30;

@Component({
  selector: 'app-manga-detail-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (manga() || detail()) {
      <section class="hero card">
        <img class="hero-backdrop" [src]="resolvedImage()" alt="" aria-hidden="true" />

        <div class="cover">
          <img class="content-image" [src]="resolvedImage()" [alt]="'Обложка: ' + resolvedTitle()" />
        </div>

        <div class="hero-copy">
          <p class="eyebrow">{{ statusLabel() }}</p>
          <h1 [class.is-long]="resolvedTitle().length > 70">{{ resolvedTitle() }}</h1>
          <p class="author">{{ resolvedAuthor() }}</p>

          <dl class="stats">
            <div>
              <dt>Рейтинг</dt>
              <dd class="tabular">
                <svg class="icon star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>
                {{ computedRating() }}
              </dd>
            </div>
            <div><dt>Год</dt><dd class="tabular">{{ resolvedYear() }}</dd></div>
            <div><dt>Глав</dt><dd class="tabular">{{ resolvedChapters() }}</dd></div>
            <div><dt>Обновлено</dt><dd class="tabular">{{ resolvedUpdated() }}</dd></div>
          </dl>

          <div class="actions">
            @if (primaryReadTarget(); as target) {
              <a class="btn btn-accent" [routerLink]="['/read', mangaId, target.chapterId]">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5zM4 21.5V5.5" /></svg>
                {{ target.label }}
              </a>
            } @else if (!detail() && !store.detailErrors()[mangaId]) {
              <span class="btn" aria-disabled="true">Загружаем главы…</span>
            }

            @if (latestChapter(); as latest) {
              @if (latest.id !== primaryReadTarget()?.chapterId) {
                <a class="btn" [routerLink]="['/read', mangaId, latest.id]">Новая глава</a>
              }
            }

            <button
              type="button"
              class="btn btn-icon"
              [attr.aria-pressed]="store.isFavorite(mangaId)"
              [attr.aria-label]="store.isFavorite(mangaId) ? 'Убрать из избранного' : 'Добавить в избранное'"
              (click)="toggleFavorite()"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" [class.filled]="store.isFavorite(mangaId)"><path d="M6 3.5h12v17l-6-4-6 4z" /></svg>
            </button>
          </div>

          @if (primaryReadTarget()?.hint) {
            <p class="hint tabular">{{ primaryReadTarget()!.hint }}</p>
          }
          @if (utilityMessage()) {
            <p class="hint" role="status">{{ utilityMessage() }}</p>
          }
        </div>
      </section>

      <div class="layout">
        <div class="main">
          <section class="card panel" aria-labelledby="about-title">
            <h2 id="about-title">О тайтле</h2>
            <p class="synopsis">{{ resolvedSynopsis() }}</p>
            @if (resolvedGenres().length) {
              <div class="genres">
                @for (genre of resolvedGenres(); track genre) {
                  <a class="chip" routerLink="/app/catalog" [queryParams]="{ genre }">{{ genre }}</a>
                }
              </div>
            }
          </section>

          <section class="card panel" aria-labelledby="chapters-title">
            <div class="chapters-head">
              <h2 id="chapters-title">Главы</h2>
              <span class="muted tabular">{{ readCount() }} из {{ allChapters().length }} прочитано</span>
            </div>

            @if (allChapters().length) {
              <div class="chapter-tools">
                <label class="sr-only" for="chapter-search">Найти главу</label>
                <input
                  id="chapter-search"
                  class="input"
                  type="search"
                  placeholder="Номер или название"
                  [value]="chapterQuery()"
                  (input)="onChapterQuery($event)"
                />
                <button type="button" class="btn" (click)="toggleChapterOrder()">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" /></svg>
                  {{ newestFirst() ? 'Сначала новые' : 'Сначала старые' }}
                </button>
              </div>
            }

            <ol class="chapter-list">
              @for (chapter of visibleChapters(); track chapter.id) {
                <li>
                  <a
                    class="chapter-row"
                    [class.is-read]="isRead(chapter.id)"
                    [class.is-current]="chapter.id === progress()?.chapterId"
                    [routerLink]="['/read', mangaId, chapter.id]"
                  >
                    <span class="chapter-name">{{ chapter.name }}</span>
                    <span class="chapter-meta tabular">{{ chapter.createdAt }}</span>
                    @if (chapter.id === progress()?.chapterId) {
                      <span class="chapter-state current">Стр. {{ progress()!.page }}</span>
                    } @else if (isRead(chapter.id)) {
                      <span class="chapter-state">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
                        Прочитано
                      </span>
                    } @else {
                      <span class="chapter-state"></span>
                    }
                  </a>
                </li>
              } @empty {
                <li class="chapter-empty">
                  @if (store.detailErrors()[mangaId]) {
                    <strong>Список глав не загрузился</strong>
                    <p class="muted">Источник не ответил. Проверьте подключение.</p>
                    <button type="button" class="btn btn-sm retry" (click)="retry()">Повторить</button>
                  } @else if (!detail()) {
                    @for (i of [1, 2, 3, 4]; track i) {
                      <div class="skeleton row-skeleton" aria-hidden="true"></div>
                    }
                  } @else if (chapterQuery()) {
                    <strong>Нет глав по запросу «{{ chapterQuery() }}»</strong>
                    <p class="muted">Попробуйте другой номер или очистите поиск.</p>
                  } @else {
                    <strong>Глав для чтения пока нет</strong>
                    <p class="muted">Источник не отдал ни одной главы с изображениями.</p>
                  }
                </li>
              }
            </ol>

            @if (hiddenChapterCount() > 0) {
              <button type="button" class="btn btn-block more" (click)="showMoreChapters()">
                Показать ещё {{ Math.min(hiddenChapterCount(), chapterPageSize) }} из {{ hiddenChapterCount() }}
              </button>
            }
          </section>
        </div>

        <aside class="side">
          <section class="card panel" aria-labelledby="rate-title">
            <h2 id="rate-title">Ваша оценка</h2>
            @if (store.isAuthenticated()) {
              <div class="rating-row" role="group" aria-label="Оценка от 1 до 5">
                @for (star of ratingScale; track star) {
                  <button
                    type="button"
                    class="rate"
                    [class.is-on]="store.getUserRating(mangaId) >= star"
                    [attr.aria-pressed]="store.getUserRating(mangaId) === star"
                    [attr.aria-label]="'Оценить на ' + star + ' из 5'"
                    (click)="setRating(star)"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>
                  </button>
                }
              </div>
              <p class="muted tabular">{{ store.getUserRating(mangaId) ? 'Ваша оценка: ' + store.getUserRating(mangaId) + ' из 5' : 'Вы ещё не оценили этот тайтл' }}</p>
            } @else {
              <p class="muted">Войдите, чтобы ставить оценки и добавлять тайтлы в избранное.</p>
              <a class="btn btn-block" routerLink="/login">Войти</a>
            }
          </section>
        </aside>
      </div>
    } @else if (store.detailErrors()[mangaId]) {
      <section class="card state">
        <h1>Тайтл не загрузился</h1>
        <p>Источник не ответил. Проверьте подключение и попробуйте ещё раз.</p>
        <div class="actions">
          <button type="button" class="btn btn-accent" (click)="retry()">Повторить</button>
          <a class="btn" routerLink="/app/catalog">В каталог</a>
        </div>
      </section>
    } @else {
      <div class="loading" aria-hidden="true">
        <div class="skeleton" style="height: 22rem; border-radius: var(--radius-xl)"></div>
        <div class="skeleton" style="height: 14rem; border-radius: var(--radius-xl)"></div>
      </div>
      <p class="sr-only" role="status">Загружаем тайтл…</p>
    }
  `,
  styles: [
    `
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 1.25rem;
      }

      .hero {
        position: relative;
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: clamp(1.25rem, 3vw, 2.5rem);
        padding: clamp(1.25rem, 3vw, 2.25rem);
        overflow: hidden;
        isolation: isolate;
      }

      .hero-backdrop {
        position: absolute;
        inset: -10%;
        z-index: -2;
        width: 120%;
        height: 120%;
        object-fit: cover;
        filter: blur(56px) saturate(130%);
        opacity: 0.4;
      }

      .hero::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: -1;
        background: linear-gradient(in oklab 180deg, rgb(19 16 14 / 0.35), var(--color-bg-surface) 85%);
      }

      .cover {
        align-self: start;
        width: clamp(10rem, 18vw, 14.5rem);
        border-radius: var(--radius-lg);
        box-shadow: 0 24px 48px rgb(0 0 0 / 0.5);
      }

      .cover img {
        width: 100%;
        aspect-ratio: 5 / 7;
        object-fit: cover;
        border-radius: inherit;
      }

      .hero-copy {
        display: grid;
        align-content: end;
        gap: 0.75rem;
        min-width: 0;
      }

      h1 {
        font-size: clamp(1.6rem, 3.2vw, 2.5rem);
        overflow-wrap: anywhere;
      }

      h1.is-long {
        font-size: clamp(1.25rem, 2.2vw, 1.75rem);
        line-height: 1.2;
      }

      .author {
        color: var(--color-text-secondary);
        font-weight: 600;
      }

      .stats {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem 2rem;
        margin: 0.5rem 0 0;
      }

      .stats div {
        display: grid;
        gap: 0.15rem;
      }

      .stats dt {
        color: var(--color-text-tertiary);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
      }

      .stats dd {
        display: flex;
        align-items: center;
        gap: 0.3rem;
        margin: 0;
        font-size: 1.05rem;
        font-weight: 800;
      }

      .star {
        fill: var(--color-accent-solid);
        stroke: none;
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
        margin-top: 0.5rem;
      }

      .btn-icon svg.filled {
        fill: var(--color-accent-solid);
        stroke: var(--color-accent-solid);
      }

      .btn-icon[aria-pressed='true'] {
        background: var(--color-accent-subtle);
      }

      .hint {
        color: var(--color-text-tertiary);
        font-size: 0.9rem;
        font-weight: 600;
      }

      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 20rem;
        gap: 1.25rem;
        align-items: start;
      }

      .main,
      .side {
        display: grid;
        gap: 1.25rem;
      }

      .side {
        position: sticky;
        top: calc(var(--header-height) + 1rem);
      }

      .panel {
        display: grid;
        gap: 1rem;
        padding: 1.5rem;
      }

      .panel h2 {
        font-size: 1.15rem;
      }

      .synopsis {
        max-width: 70ch;
        color: var(--color-text-secondary);
        line-height: 1.7;
      }

      .genres {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }

      .chapters-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }

      .chapters-head span {
        font-size: 0.9rem;
        font-weight: 600;
      }

      .chapter-tools {
        display: flex;
        gap: 0.5rem;
      }

      .chapter-list {
        display: grid;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .chapter-list li + li {
        border-top: 1px solid var(--color-separator);
      }

      .chapter-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto 7.5rem;
        align-items: center;
        gap: 1rem;
        min-height: 3.25rem;
        padding: 0 0.75rem;
        margin: 0 -0.75rem;
        border-radius: var(--radius-md);
        color: inherit;
        text-decoration: none;
        transition-property: background-color;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      .chapter-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 700;
      }

      .chapter-row.is-read .chapter-name {
        color: var(--color-text-tertiary);
        font-weight: 600;
      }

      .chapter-meta {
        color: var(--color-text-tertiary);
        font-size: 0.85rem;
      }

      .chapter-state {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.3rem;
        color: var(--color-text-tertiary);
        font-size: 0.85rem;
        font-weight: 700;
      }

      .chapter-state svg {
        width: 1rem;
        height: 1rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      .chapter-state.current {
        color: var(--color-accent-text);
      }

      .chapter-row.is-current {
        background: var(--color-accent-subtle);
      }

      @media (hover: hover) {
        .chapter-row:hover {
          background: var(--color-bg-raised);
        }

        .chapter-row.is-current:hover {
          background: var(--color-accent-subtle-hover);
        }
      }

      .chapter-empty {
        display: grid;
        gap: 0.5rem;
        padding: 0.5rem 0;
      }

      .retry {
        justify-self: start;
        margin-top: 0.25rem;
      }

      .row-skeleton {
        height: 2.5rem;
      }

      .more {
        margin-top: 0.25rem;
      }

      .rating-row {
        display: flex;
        gap: 0.25rem;
      }

      .rate {
        display: grid;
        place-items: center;
        width: 2.75rem;
        height: 2.75rem;
        border: 0;
        border-radius: var(--radius-md);
        background: transparent;
        color: var(--color-border-strong);
        transition-property: color, scale, background-color;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      .rate:active {
        scale: 0.96;
      }

      .rate svg {
        width: 1.6rem;
        height: 1.6rem;
        fill: currentColor;
      }

      .rate.is-on {
        color: var(--color-accent-solid);
      }

      @media (hover: hover) {
        .rate:hover {
          background: var(--color-bg-raised);
        }
      }

      .state {
        display: grid;
        justify-items: start;
        gap: 1rem;
        padding: 2.5rem;
      }

      .state h1 {
        font-size: 1.6rem;
      }

      .state p {
        color: var(--color-text-secondary);
      }

      .loading {
        display: grid;
        gap: 1.25rem;
      }

      @media (max-width: 1024px) {
        .layout {
          grid-template-columns: 1fr;
        }

        .side {
          position: static;
        }
      }

      @media (max-width: 640px) {
        .hero {
          grid-template-columns: 1fr;
        }

        .cover {
          width: 9rem;
        }

        .chapter-row {
          grid-template-columns: minmax(0, 1fr) auto;
        }

        .chapter-meta {
          display: none;
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MangaDetailPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  readonly store = inject(MangaStoreService);

  readonly mangaId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly ratingScale = [1, 2, 3, 4, 5];
  readonly utilityMessage = signal('');

  readonly manga = computed(() => this.store.getMangaById(this.mangaId));
  readonly detail = computed(() => this.store.getMangaDetail(this.mangaId));
  private readonly reading = inject(ReadingService);
  readonly Math = Math;
  readonly chapterPageSize = CHAPTER_PAGE_SIZE;
  readonly chapterQuery = signal('');
  readonly newestFirst = signal(true);
  readonly chapterLimit = signal(CHAPTER_PAGE_SIZE);

  readonly progress = computed(() => this.reading.progress()[this.mangaId] ?? null);
  readonly allChapters = computed(() => this.detail()?.chapterList ?? []);
  readonly latestChapter = computed(() => this.allChapters()[0] ?? null);
  readonly readCount = computed(() => {
    const read = new Set(this.reading.readChapters()[this.mangaId] ?? []);
    return this.allChapters().filter((chapter) => read.has(chapter.id)).length;
  });
  readonly filteredChapters = computed(() => {
    const query = this.chapterQuery().trim().toLowerCase();
    const ordered = this.newestFirst() ? this.allChapters() : [...this.allChapters()].reverse();

    if (!query) {
      return ordered;
    }

    return ordered.filter(
      (chapter) => chapter.name.toLowerCase().includes(query) || chapter.number === query
    );
  });
  readonly visibleChapters = computed(() => this.filteredChapters().slice(0, this.chapterLimit()));
  readonly hiddenChapterCount = computed(() =>
    Math.max(0, this.filteredChapters().length - this.chapterLimit())
  );
  readonly primaryReadTarget = computed(() => {
    const chapters = this.allChapters();
    const saved = this.progress();

    if (saved && chapters.some((chapter) => chapter.id === saved.chapterId)) {
      return {
        chapterId: saved.chapterId,
        label: 'Продолжить чтение',
        hint: `${saved.chapterName} · стр. ${saved.page} из ${saved.totalPages}`
      };
    }

    const first = chapters[chapters.length - 1];
    return first ? { chapterId: first.id, label: 'Читать с первой главы', hint: '' } : null;
  });

  ngOnInit(): void {
    this.store.ensureMangaDetail(this.mangaId);
  }

  resolvedTitle(): string {
    return this.manga()?.title || this.detail()?.name || 'Загрузка тайтла...';
  }

  resolvedImage(): string {
    return this.manga()?.image || this.detail()?.imageUrl || '';
  }

  resolvedSynopsis(): string {
    return this.manga()?.synopsis || this.detail()?.description || 'Описание загружается.';
  }

  resolvedAuthor(): string {
    return this.manga()?.author || this.detail()?.author || 'Автор не указан';
  }

  statusLabel(): string {
    const status = (this.detail()?.status || '').toLowerCase();
    const labels: Record<string, string> = {
      ongoing: 'Выходит',
      completed: 'Завершён',
      hiatus: 'Перерыв',
      cancelled: 'Заброшен'
    };
    return labels[status] ?? 'Манга';
  }

  retry(): void {
    this.store.ensureMangaDetail(this.mangaId);
  }

  resolvedYear(): string {
    const year = this.manga()?.year || this.detail()?.year;
    return year ? String(year) : '—';
  }

  resolvedStatus(): string {
    return this.detail()?.status || this.manga()?.status || '—';
  }

  resolvedChapters(): string {
    const chapters = this.detail()?.chapterList.length || this.manga()?.chapters || 0;
    return chapters ? String(chapters) : '—';
  }

  resolvedUpdated(): string {
    return this.manga()?.updated || this.detail()?.updated || '—';
  }

  resolvedGenres(): string[] {
    return this.detail()?.genres?.length ? this.detail()!.genres : this.manga()?.genre ?? [];
  }

  computedRating(): string {
    const item = this.manga();

    if (!item) {
      return '—';
    }

    const score = Math.min(9.9, 6.2 + Math.log10(Math.max(item.popularity, 1)) * 0.62);
    return score.toFixed(1);
  }

  isRead(chapterId: string): boolean {
    return this.reading.isChapterRead(this.mangaId, chapterId);
  }

  onChapterQuery(event: Event): void {
    this.chapterQuery.set((event.target as HTMLInputElement).value);
    this.chapterLimit.set(CHAPTER_PAGE_SIZE);
  }

  toggleChapterOrder(): void {
    this.newestFirst.update((value) => !value);
    this.chapterLimit.set(CHAPTER_PAGE_SIZE);
  }

  showMoreChapters(): void {
    this.chapterLimit.update((limit) => limit + CHAPTER_PAGE_SIZE);
  }

  toggleFavorite(): void {
    const updated = this.store.toggleFavorite(this.mangaId);
    this.utilityMessage.set(updated ? 'Избранное обновлено.' : 'Для этого нужно войти.');
  }

  setRating(value: number): void {
    const updated = this.store.setUserRating(this.mangaId, value);
    this.utilityMessage.set(updated ? `Ваш рейтинг: ${value}/5.` : 'Для этого нужно войти.');
  }
}
