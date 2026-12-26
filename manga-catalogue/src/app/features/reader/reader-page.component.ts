import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChildren
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { ChapterResponse, ReaderMode, ReaderQuality } from '../../core/manga-data';
import { MangaStoreService } from '../../core/manga-store.service';
import { ChapterLoadError, ReadingService } from '../../core/reading.service';

type LoadState = 'loading' | 'ready' | 'error';

const PRELOAD_AHEAD = 2;

@Component({
  selector: 'app-reader-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="reader" [class.chrome-hidden]="!chromeVisible()" [class.is-paged]="settings().mode === 'paged'">
      <header class="reader-bar top-bar">
        <a class="icon-button pressable" [routerLink]="['/app/title', mangaId()]" aria-label="Вернуться к тайтлу">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        </a>

        <div class="bar-title">
          <strong>{{ chapter()?.title || 'Загрузка тайтла…' }}</strong>
          <span>{{ chapter()?.currentChapter || 'Глава загружается' }}</span>
        </div>

        @if (chapterOptions().length) {
          <label class="chapter-select">
            <span class="sr-only">Выбрать главу</span>
            <select (change)="onChapterSelect($event)">
              @for (option of chapterOptions(); track option.id) {
                <option [value]="option.id" [selected]="option.id === chapterId()">{{ option.name }}</option>
              }
            </select>
          </label>
        }

        <button
          type="button"
          class="icon-button pressable"
          [class.is-active]="settingsOpen()"
          aria-controls="reader-settings"
          [attr.aria-expanded]="settingsOpen()"
          aria-label="Настройки чтения"
          (click)="settingsOpen.set(!settingsOpen())"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
        </button>
      </header>

      @if (settingsOpen()) {
        <section id="reader-settings" class="settings-panel" aria-label="Настройки чтения">
          <fieldset>
            <legend>Режим</legend>
            <div class="segmented">
              @for (option of modeOptions; track option.id) {
                <button
                  type="button"
                  class="pressable"
                  [class.is-active]="settings().mode === option.id"
                  [attr.aria-pressed]="settings().mode === option.id"
                  (click)="setMode(option.id)"
                >
                  {{ option.label }}
                </button>
              }
            </div>
          </fieldset>

          <fieldset>
            <legend>Качество</legend>
            <div class="segmented">
              @for (option of qualityOptions; track option.id) {
                <button
                  type="button"
                  class="pressable"
                  [class.is-active]="settings().quality === option.id"
                  [attr.aria-pressed]="settings().quality === option.id"
                  (click)="reading.updateSettings({ quality: option.id })"
                >
                  {{ option.label }}
                </button>
              }
            </div>
          </fieldset>

          @if (settings().mode === 'scroll') {
            <label class="range-field">
              <span>Ширина ленты <output>{{ settings().width }}px</output></span>
              <input
                type="range"
                min="420"
                max="1400"
                step="20"
                [value]="settings().width"
                (input)="onWidthChange($event)"
              />
            </label>

            <label class="toggle-field">
              <input type="checkbox" [checked]="settings().gap" (change)="onGapChange($event)" />
              <span>Отступы между страницами</span>
            </label>
          }

          <dl class="shortcuts">
            <div><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Листать страницы</dd></div>
            <div><dt><kbd>[</kbd> <kbd>]</kbd></dt><dd>Предыдущая / следующая глава</dd></div>
            <div><dt><kbd>F</kbd></dt><dd>Спрятать панели</dd></div>
          </dl>
        </section>
      }

      <main class="reader-stage">
        @switch (state()) {
          @case ('loading') {
            <div class="stage-status" role="status">
              <span class="spinner" aria-hidden="true"></span>
              <p>Загружаем страницы главы…</p>
            </div>
          }

          @case ('error') {
            <div class="stage-status error-card" role="alert">
              <strong>Глава не открылась</strong>
              <p>{{ error()?.message }}</p>
              <div class="status-actions">
                <button type="button" class="primary-button pressable" (click)="retry()">Повторить</button>
                @if (error()?.externalUrl; as externalUrl) {
                  <a class="ghost-button pressable" [href]="externalUrl" target="_blank" rel="noopener">Открыть на сайте</a>
                }
                <a class="ghost-button pressable" [routerLink]="['/app/title', mangaId()]">К списку глав</a>
              </div>
            </div>
          }

          @case ('ready') {
            @if (!pageCount()) {
              <div class="stage-status">
                <strong>В этой главе нет страниц</strong>
                <p>Источник не отдал изображения. Попробуйте другую главу.</p>
              </div>
            } @else if (settings().mode === 'scroll') {
              <div
                class="scroll-strip"
                [class.has-gap]="settings().gap"
                [style.--strip-width]="settings().width + 'px'"
                (click)="toggleChrome()"
              >
                @for (page of chapter()!.images; track page.image; let index = $index) {
                  <figure #pageEl class="page" [attr.data-index]="index" [class.is-loaded]="isLoaded(index)">
                    @if (isFailed(index)) {
                      <div class="page-error">
                        <p>Страница {{ index + 1 }} не загрузилась</p>
                        <button type="button" class="ghost-button pressable" (click)="retryPage(index, $event)">Загрузить снова</button>
                      </div>
                    } @else {
                      <img
                        [src]="pageSrc(index)"
                        [alt]="'Страница ' + (index + 1)"
                        [attr.loading]="index < 3 ? 'eager' : 'lazy'"
                        decoding="async"
                        (load)="markLoaded(index)"
                        (error)="markFailed(index)"
                      />
                    }
                  </figure>
                }

                <section class="chapter-end" (click)="$event.stopPropagation()">
                  <p class="eyebrow">Конец главы</p>
                  <strong>{{ chapter()?.currentChapter }}</strong>
                  <div class="status-actions">
                    @if (chapter()?.nextChapterId) {
                      <button type="button" class="primary-button pressable" (click)="goToChapter(chapter()!.nextChapterId)">
                        Следующая глава
                      </button>
                    } @else {
                      <p class="end-note">Это последняя доступная глава.</p>
                    }
                    <a class="ghost-button pressable" [routerLink]="['/app/title', mangaId()]">К тайтлу</a>
                  </div>
                </section>
              </div>
            } @else {
              <div class="paged-view">
                @if (pageIndex() < pageCount()) {
                  <figure class="paged-page" [class.is-loaded]="isLoaded(pageIndex())">
                    @if (isFailed(pageIndex())) {
                      <div class="page-error">
                        <p>Страница {{ pageIndex() + 1 }} не загрузилась</p>
                        <button type="button" class="ghost-button pressable" (click)="retryPage(pageIndex(), $event)">Загрузить снова</button>
                      </div>
                    } @else {
                      <img
                        [src]="pageSrc(pageIndex())"
                        [alt]="'Страница ' + (pageIndex() + 1)"
                        decoding="async"
                        (load)="markLoaded(pageIndex())"
                        (error)="markFailed(pageIndex())"
                      />
                    }
                  </figure>

                  @for (index of preloadIndices(); track index) {
                    <img class="preload" [src]="pageSrc(index)" alt="" aria-hidden="true" (load)="markLoaded(index)" />
                  }

                  <button type="button" class="tap-zone prev" aria-label="Предыдущая страница" (click)="previousPage()"></button>
                  <button type="button" class="tap-zone next" aria-label="Следующая страница" (click)="nextPage()"></button>
                } @else {
                  <section class="chapter-end">
                    <p class="eyebrow">Конец главы</p>
                    <strong>{{ chapter()?.currentChapter }}</strong>
                    <div class="status-actions">
                      <button type="button" class="ghost-button pressable" (click)="previousPage()">Назад к страницам</button>
                      @if (chapter()?.nextChapterId) {
                        <button type="button" class="primary-button pressable" (click)="goToChapter(chapter()!.nextChapterId)">
                          Следующая глава
                        </button>
                      } @else {
                        <p class="end-note">Это последняя доступная глава.</p>
                      }
                    </div>
                  </section>
                }
              </div>
            }
          }
        }
      </main>

      <footer class="reader-bar bottom-bar">
        <button
          type="button"
          class="chapter-button pressable"
          [disabled]="!chapter()?.prevChapterId"
          (click)="goToChapter(chapter()?.prevChapterId ?? null)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          <span>Пред. глава</span>
        </button>

        <label class="page-progress">
          <span class="page-label">
            @if (pageCount()) {
              Стр. <strong>{{ displayPage() }}</strong> из {{ pageCount() }}
            } @else {
              Страницы загружаются
            }
          </span>
          <input
            type="range"
            min="1"
            [max]="pageCount() || 1"
            [value]="displayPage()"
            [disabled]="!pageCount()"
            aria-label="Перейти к странице"
            (input)="onPageSlider($event)"
          />
        </label>

        <button
          type="button"
          class="chapter-button next pressable"
          [disabled]="!chapter()?.nextChapterId"
          (click)="goToChapter(chapter()?.nextChapterId ?? null)"
        >
          <span>След. глава</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>
        </button>
      </footer>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
        background: #08090b;
      }

      .reader {
        --bar-height: 4rem;
        min-height: 100vh;
      }

      .reader-bar {
        position: fixed;
        left: 0;
        right: 0;
        z-index: 30;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.65rem clamp(0.75rem, 2vw, 1.25rem);
        background: rgba(12, 13, 16, 0.86);
        backdrop-filter: blur(18px);
        transition-property: translate, opacity;
        transition-duration: var(--duration-base);
        transition-timing-function: var(--ease-out);
      }

      .top-bar {
        top: 0;
        box-shadow: 0 1px 0 var(--line);
      }

      .bottom-bar {
        bottom: 0;
        box-shadow: 0 -1px 0 var(--line);
        padding-bottom: max(0.65rem, env(safe-area-inset-bottom));
      }

      .chrome-hidden .reader-bar {
        opacity: 0;
        pointer-events: none;
      }

      @media (prefers-reduced-motion: no-preference) {
        .chrome-hidden .top-bar {
          translate: 0 -100%;
        }

        .chrome-hidden .bottom-bar {
          translate: 0 100%;
        }
      }

      .reader-bar:focus-within {
        opacity: 1;
        translate: 0 0;
        pointer-events: auto;
      }

      svg {
        width: 1.25rem;
        height: 1.25rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
        flex-shrink: 0;
      }

      .icon-button,
      .chapter-button,
      .primary-button,
      .ghost-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        min-height: 2.75rem;
        border: 1px solid transparent;
        border-radius: 999px;
        color: var(--text-main);
        text-decoration: none;
        font-weight: 700;
      }

      .icon-button {
        width: 2.75rem;
        flex-shrink: 0;
        background: var(--surface-raised);
        box-shadow: var(--shadow-border);
      }

      .icon-button.is-active {
        background: var(--accent-soft);
        box-shadow: 0 0 0 1px var(--accent-line);
      }

      .chapter-button,
      .ghost-button {
        padding: 0 1rem;
        background: var(--surface-raised);
        box-shadow: var(--shadow-border);
      }

      .chapter-button:disabled {
        opacity: 0.4;
      }

      .primary-button {
        padding: 0 1.25rem;
        background: var(--accent-gradient);
        box-shadow: var(--shadow-accent);
      }

      @media (hover: hover) {
        .icon-button:hover,
        .chapter-button:not(:disabled):hover,
        .ghost-button:hover {
          background: var(--surface-raised-hover);
          box-shadow: var(--shadow-border-hover);
        }
      }

      .bar-title {
        display: grid;
        flex: 1;
        min-width: 0;
        line-height: 1.25;
      }

      .bar-title strong,
      .bar-title span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .bar-title span {
        color: var(--text-muted);
        font-size: 0.88rem;
      }

      .chapter-select select {
        max-width: 16rem;
        min-height: 2.75rem;
        padding: 0 2.25rem 0 1rem;
        border: 1px solid var(--line-strong);
        border-radius: 999px;
        background:
          url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23f6f7fb' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")
            no-repeat right 0.85rem center / 1rem,
          var(--surface-raised);
        color: var(--text-main);
        font-weight: 600;
        appearance: none;
      }

      .chapter-select option {
        background: var(--bg-soft);
      }

      .settings-panel {
        position: fixed;
        top: calc(var(--bar-height) + 0.5rem);
        right: clamp(0.75rem, 2vw, 1.25rem);
        z-index: 31;
        display: grid;
        gap: 1rem;
        width: min(22rem, calc(100vw - 1.5rem));
        max-height: calc(100vh - var(--bar-height) - 6rem);
        padding: 1rem;
        overflow: auto;
        overscroll-behavior: contain;
        border: 1px solid transparent;
        border-radius: 20px;
        background: var(--surface-strong);
        box-shadow: var(--shadow);
        transform-origin: top right;
        animation: fade-in var(--duration-base) ease-out both;
      }

      @media (prefers-reduced-motion: no-preference) {
        .settings-panel {
          animation-name: panel-in;
        }
      }

      @keyframes panel-in {
        from {
          opacity: 0;
          scale: 0.97;
          translate: 0 -8px;
        }
      }

      fieldset {
        display: grid;
        gap: 0.5rem;
        margin: 0;
        padding: 0;
        border: 0;
      }

      legend,
      .range-field > span {
        margin-bottom: 0.5rem;
        color: var(--text-muted);
        font-size: 0.8rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
      }

      .segmented {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.25rem;
        padding: 0.25rem;
        border-radius: 14px;
        background: rgba(0, 0, 0, 0.25);
      }

      .segmented button {
        min-height: 2.5rem;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: var(--text-soft);
        font-weight: 700;
      }

      .segmented button.is-active {
        background: var(--surface-raised-hover);
        color: var(--text-main);
        box-shadow: var(--shadow-border);
      }

      .range-field {
        display: grid;
      }

      .range-field > span {
        display: flex;
        justify-content: space-between;
      }

      .range-field output {
        color: var(--text-main);
        font-variant-numeric: tabular-nums;
        letter-spacing: 0;
      }

      input[type='range'] {
        width: 100%;
        accent-color: var(--accent);
      }

      .toggle-field {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        min-height: 2.75rem;
        font-weight: 600;
      }

      .toggle-field input {
        width: 1.15rem;
        height: 1.15rem;
        accent-color: var(--accent);
      }

      .shortcuts {
        display: grid;
        gap: 0.4rem;
        margin: 0;
        padding-top: 0.85rem;
        border-top: 1px solid var(--line);
        font-size: 0.88rem;
      }

      .shortcuts div {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
      }

      .shortcuts dt {
        white-space: nowrap;
      }

      .shortcuts dd {
        margin: 0;
        color: var(--text-muted);
        text-align: right;
      }

      kbd {
        display: inline-grid;
        place-items: center;
        min-width: 1.6rem;
        padding: 0.1rem 0.35rem;
        border-radius: 6px;
        background: var(--surface-raised-hover);
        box-shadow: var(--shadow-border);
        font-family: inherit;
        font-size: 0.8rem;
        font-weight: 700;
      }

      .reader-stage {
        min-height: 100vh;
        padding-top: var(--bar-height);
        padding-bottom: calc(var(--bar-height) + 0.5rem);
      }

      .stage-status {
        display: grid;
        justify-items: center;
        gap: 0.85rem;
        max-width: 30rem;
        margin: 18vh auto 0;
        padding: 1.5rem;
        text-align: center;
      }

      .stage-status p {
        margin: 0;
        color: var(--text-soft);
        line-height: 1.6;
      }

      .error-card {
        border: 1px solid transparent;
        border-radius: 24px;
        background: var(--surface-strong);
        box-shadow: var(--shadow);
      }

      .error-card strong {
        color: var(--text-danger);
        font-size: 1.15rem;
      }

      .status-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.65rem;
      }

      .spinner {
        width: 2rem;
        height: 2rem;
        border-radius: 999px;
        border: 3px solid var(--line-strong);
        border-top-color: var(--accent);
        animation: spin 800ms linear infinite;
      }

      @media (prefers-reduced-motion: reduce) {
        .spinner {
          animation-duration: 2400ms;
        }
      }

      @keyframes spin {
        to {
          rotate: 360deg;
        }
      }

      .scroll-strip {
        display: grid;
        justify-items: center;
        width: min(100%, var(--strip-width, 860px));
        margin: 0 auto;
      }

      .scroll-strip.has-gap {
        gap: 0.75rem;
        padding-top: 0.75rem;
      }

      .page {
        width: 100%;
        margin: 0;
        background: rgba(255, 255, 255, 0.03);
      }

      .page:not(.is-loaded) {
        min-height: 70vh;
      }

      .page img,
      .paged-page img {
        width: 100%;
        height: auto;
        user-select: none;
        -webkit-user-drag: none;
      }

      .page-error {
        display: grid;
        place-items: center;
        gap: 0.75rem;
        min-height: 50vh;
        padding: 1.5rem;
        color: var(--text-soft);
        text-align: center;
      }

      .page-error p {
        margin: 0;
      }

      .chapter-end {
        display: grid;
        justify-items: center;
        gap: 0.65rem;
        width: min(100% - 2rem, 30rem);
        margin: 2.5rem auto 1.5rem;
        padding: 1.75rem 1.25rem;
        border: 1px solid transparent;
        border-radius: 24px;
        background: var(--surface-strong);
        box-shadow: var(--shadow);
        text-align: center;
      }

      .chapter-end strong {
        font-size: 1.2rem;
      }

      .eyebrow {
        margin: 0;
        color: var(--text-muted);
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      .end-note {
        width: 100%;
        margin: 0;
        color: var(--text-muted);
      }

      .paged-view {
        position: relative;
        display: grid;
        place-items: center;
        min-height: calc(100vh - var(--bar-height) * 2 - 0.5rem);
      }

      .paged-page {
        display: grid;
        place-items: center;
        margin: 0;
      }

      .paged-page img {
        width: auto;
        max-width: 100vw;
        max-height: calc(100vh - var(--bar-height) * 2 - 0.5rem);
        object-fit: contain;
      }

      .chrome-hidden .paged-page img {
        max-height: 100vh;
      }

      .preload {
        display: none;
      }

      .tap-zone {
        position: absolute;
        top: 0;
        bottom: 0;
        border: 0;
        background: transparent;
        cursor: pointer;
      }

      .tap-zone.prev {
        left: 0;
        width: 35%;
        cursor: w-resize;
      }

      .tap-zone.next {
        right: 0;
        width: 65%;
        cursor: e-resize;
      }

      .tap-zone:focus-visible {
        outline-offset: -4px;
      }

      .page-progress {
        display: grid;
        flex: 1;
        gap: 0.2rem;
        min-width: 0;
      }

      .page-label {
        color: var(--text-muted);
        font-size: 0.85rem;
        text-align: center;
        font-variant-numeric: tabular-nums;
      }

      .page-label strong {
        color: var(--text-main);
      }

      @media (max-width: 720px) {
        .chapter-select {
          display: none;
        }

        .chapter-button span {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
        }

        .chapter-button {
          width: 2.75rem;
          padding: 0;
        }

        .scroll-strip {
          width: 100%;
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReaderPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly store = inject(MangaStoreService);
  readonly reading = inject(ReadingService);

  readonly modeOptions: ReadonlyArray<{ id: ReaderMode; label: string }> = [
    { id: 'scroll', label: 'Лента' },
    { id: 'paged', label: 'Страницы' }
  ];
  readonly qualityOptions: ReadonlyArray<{ id: ReaderQuality; label: string }> = [
    { id: 'data', label: 'Оригинал' },
    { id: 'saver', label: 'Экономия' }
  ];

  readonly mangaId = signal('');
  readonly chapterId = signal('');
  readonly chapter = signal<ChapterResponse | null>(null);
  readonly state = signal<LoadState>('loading');
  readonly error = signal<ChapterLoadError | null>(null);
  readonly pageIndex = signal(0);
  readonly chromeVisible = signal(true);
  readonly settingsOpen = signal(false);
  private readonly loadedPages = signal<ReadonlySet<number>>(new Set());
  private readonly failedPages = signal<ReadonlySet<number>>(new Set());
  private readonly retryNonce = signal<Record<number, number>>({});

  private readonly pageElements = viewChildren<ElementRef<HTMLElement>>('pageEl');
  private observer: IntersectionObserver | null = null;
  private lastScrollY = 0;
  private loadToken = 0;

  readonly settings = this.reading.settings;
  readonly pageCount = computed(() => this.chapter()?.images.length ?? 0);
  readonly chapterOptions = computed(() => this.chapter()?.chapterListIds ?? []);
  readonly displayPage = computed(() => Math.min(this.pageIndex() + 1, Math.max(this.pageCount(), 1)));
  readonly preloadIndices = computed(() => {
    const indices: number[] = [];

    for (let offset = 1; offset <= PRELOAD_AHEAD; offset += 1) {
      const index = this.pageIndex() + offset;

      if (index < this.pageCount() && !this.loadedPages().has(index)) {
        indices.push(index);
      }
    }

    return indices;
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const mangaId = params.get('id') ?? '';
      const chapterId = params.get('chapter') ?? '';
      this.mangaId.set(mangaId);
      this.chapterId.set(chapterId);
      this.store.ensureMangaDetail(mangaId);
      void this.load();
    });

    effect(() => {
      const chapter = this.chapter();
      const total = this.pageCount();

      if (!chapter || !total) {
        return;
      }

      const manga = this.store.getMangaById(chapter.mangaId);
      this.reading.saveProgress({
        mangaId: chapter.mangaId,
        chapterId: chapter.chapterId,
        chapterName: chapter.currentChapter,
        title: chapter.title,
        image: manga?.image ?? '',
        page: Math.min(this.pageIndex() + 1, total),
        totalPages: total
      });
    });

    effect(() => {
      const elements = this.pageElements();

      if (!this.isBrowser) {
        return;
      }

      this.observer?.disconnect();

      if (!elements.length) {
        return;
      }

      this.observer ??= new IntersectionObserver((entries) => this.onPagesIntersect(entries), {
        rootMargin: '-45% 0px -45% 0px'
      });
      elements.forEach((element) => this.observer!.observe(element.nativeElement));
    });

    this.destroyRef.onDestroy(() => this.observer?.disconnect());
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (!this.isBrowser || this.settings().mode !== 'scroll') {
      return;
    }

    const y = window.scrollY;
    const delta = y - this.lastScrollY;

    if (Math.abs(delta) < 12) {
      return;
    }

    if (!this.settingsOpen()) {
      this.chromeVisible.set(delta < 0 || y < 120);
    }

    this.lastScrollY = y;

    const nearEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 240;

    if (nearEnd && this.pageCount()) {
      this.pageIndex.set(this.pageCount());
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;

    if (event.altKey || event.ctrlKey || event.metaKey || target?.closest('input, select, textarea')) {
      return;
    }

    switch (event.key) {
      case 'ArrowRight':
      case 'd':
        event.preventDefault();
        this.nextPage();
        break;
      case 'ArrowLeft':
      case 'a':
        event.preventDefault();
        this.previousPage();
        break;
      case ']':
        this.goToChapter(this.chapter()?.nextChapterId ?? null);
        break;
      case '[':
        this.goToChapter(this.chapter()?.prevChapterId ?? null);
        break;
      case 'f':
      case 'F':
        this.toggleChrome();
        break;
      case 'Escape':
        this.settingsOpen.set(false);
        break;
    }
  }

  retry(): void {
    void this.load();
  }

  setMode(mode: ReaderMode): void {
    const page = this.pageIndex();
    this.reading.updateSettings({ mode });
    this.chromeVisible.set(true);

    if (mode === 'scroll') {
      this.scrollToPage(page);
    } else {
      this.scrollToTop();
    }
  }

  onWidthChange(event: Event): void {
    this.reading.updateSettings({ width: Number((event.target as HTMLInputElement).value) });
  }

  onGapChange(event: Event): void {
    this.reading.updateSettings({ gap: (event.target as HTMLInputElement).checked });
  }

  onChapterSelect(event: Event): void {
    this.goToChapter((event.target as HTMLSelectElement).value);
  }

  onPageSlider(event: Event): void {
    this.goToPage(Number((event.target as HTMLInputElement).value) - 1);
  }

  toggleChrome(): void {
    this.chromeVisible.update((visible) => !visible);

    if (!this.chromeVisible()) {
      this.settingsOpen.set(false);
    }
  }

  nextPage(): void {
    const total = this.pageCount();

    if (!total) {
      return;
    }

    if (this.pageIndex() >= total) {
      this.goToChapter(this.chapter()?.nextChapterId ?? null);
      return;
    }

    this.goToPage(this.pageIndex() + 1);
  }

  previousPage(): void {
    if (this.pageIndex() > 0) {
      this.goToPage(this.pageIndex() - 1);
    }
  }

  goToPage(index: number): void {
    const total = this.pageCount();
    const maxIndex = this.settings().mode === 'paged' ? total : total - 1;
    const clamped = Math.max(0, Math.min(index, maxIndex));

    this.pageIndex.set(clamped);

    if (this.settings().mode === 'scroll') {
      this.scrollToPage(clamped);
    } else {
      this.scrollToTop();
    }
  }

  goToChapter(chapterId: string | null): void {
    if (!chapterId || chapterId === this.chapterId()) {
      return;
    }

    void this.router.navigate(['/read', this.mangaId(), chapterId]);
  }

  pageSrc(index: number): string {
    const page = this.chapter()?.images[index];

    if (!page) {
      return '';
    }

    const source = this.reading.pageSource(page, this.settings().quality);
    const nonce = this.retryNonce()[index];
    return nonce ? `${source}&retry=${nonce}` : source;
  }

  isLoaded(index: number): boolean {
    return this.loadedPages().has(index);
  }

  isFailed(index: number): boolean {
    return this.failedPages().has(index);
  }

  markLoaded(index: number): void {
    if (!this.loadedPages().has(index)) {
      this.loadedPages.update((pages) => new Set(pages).add(index));
    }
  }

  markFailed(index: number): void {
    this.failedPages.update((pages) => new Set(pages).add(index));
  }

  retryPage(index: number, event: Event): void {
    event.stopPropagation();
    this.retryNonce.update((current) => ({ ...current, [index]: (current[index] ?? 0) + 1 }));
    this.failedPages.update((pages) => {
      const next = new Set(pages);
      next.delete(index);
      return next;
    });
  }

  private async load(): Promise<void> {
    const token = ++this.loadToken;
    const mangaId = this.mangaId();
    const chapterId = this.chapterId();

    this.state.set('loading');
    this.error.set(null);
    this.chapter.set(null);
    this.pageIndex.set(0);
    this.loadedPages.set(new Set());
    this.failedPages.set(new Set());
    this.retryNonce.set({});
    this.chromeVisible.set(true);
    this.scrollToTop();

    try {
      const chapter = await this.reading.loadChapter(mangaId, chapterId);

      if (token !== this.loadToken) {
        return;
      }

      const saved = this.reading.getProgress(mangaId);
      const resumeIndex =
        saved?.chapterId === chapterId && saved.page > 1 && saved.page < chapter.images.length
          ? saved.page - 1
          : 0;

      this.chapter.set(chapter);
      this.state.set('ready');
      this.title.setTitle(`${chapter.currentChapter} · ${chapter.title} — Manga-hub`);
      this.reading.prefetchChapter(mangaId, chapter.nextChapterId);

      if (resumeIndex) {
        this.pageIndex.set(resumeIndex);

        if (this.settings().mode === 'scroll') {
          this.scrollToPage(resumeIndex);
        }
      }
    } catch (error) {
      if (token !== this.loadToken) {
        return;
      }

      this.error.set(this.reading.describeError(error));
      this.state.set('error');
    }
  }

  private onPagesIntersect(entries: IntersectionObserverEntry[]): void {
    const visible = entries.find((entry) => entry.isIntersecting);

    if (!visible) {
      return;
    }

    const index = Number((visible.target as HTMLElement).dataset['index']);

    if (Number.isFinite(index)) {
      this.pageIndex.set(index);
    }
  }

  private scrollToPage(index: number): void {
    if (!this.isBrowser) {
      return;
    }

    afterNextRender(
      () => {
        const element = this.pageElements()[index]?.nativeElement;
        element?.scrollIntoView({ block: 'start', behavior: 'instant' });
      },
      { injector: this.injector }
    );
  }

  private scrollToTop(): void {
    if (this.isBrowser) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }
}
