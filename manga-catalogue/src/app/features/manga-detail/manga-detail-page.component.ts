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
    <section class="detail-page">
      @if (resolvedTitle(); as title) {
        <section class="detail-hero">
          <div class="poster-column">
            <div class="poster-shell">
              <img class="content-image" [src]="resolvedImage()" [alt]="title" loading="eager" />
            </div>

            <div class="utility-card">
              <div class="utility-head">
                <p class="eyebrow">Утилиты</p>
                <h2>Ваши действия</h2>
              </div>

              @if (store.isAuthenticated()) {
                <button type="button" class="utility-button pressable" (click)="toggleFavorite()">
                  {{ store.isFavorite(mangaId) ? 'Убрать из избранного' : 'Добавить в избранное' }}
                </button>

                <div class="rating-tools">
                  <span>Мой рейтинг</span>
                  <div class="rating-row">
                    @for (star of ratingScale; track star) {
                      <button
                        type="button"
                        class="rating-chip pressable"
                        [class.is-active]="store.getUserRating(mangaId) >= star"
                        [attr.aria-pressed]="store.getUserRating(mangaId) === star"
                        [attr.aria-label]="'Оценить на ' + star + ' из 5'"
                        (click)="setRating(star)"
                      >
                        {{ star }}
                      </button>
                    }
                  </div>
                  <small>Выставлено: {{ store.getUserRating(mangaId) || 'нет' }}</small>
                </div>
              } @else {
                <p class="utility-copy">
                  Чтобы оценивать тайтлы и добавлять их в избранное, сначала войдите в аккаунт.
                </p>
                <a class="utility-button login-link" routerLink="/login">Перейти ко входу</a>
              }

              @if (utilityMessage()) {
                <p class="utility-note" role="status">{{ utilityMessage() }}</p>
              }
            </div>
          </div>

          <div class="content-column">
            <div class="headline-block">
              <p class="eyebrow">Страница тайтла</p>
              <h1>{{ title }}</h1>
              <p class="summary">{{ resolvedSynopsis() }}</p>

              <div class="read-actions">
                @if (primaryReadTarget(); as target) {
                  <a class="read-button pressable" [routerLink]="['/read', mangaId, target.chapterId]">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5zM4 21.5V5.5" /></svg>
                    <span>{{ target.label }}</span>
                  </a>
                  @if (target.hint) {
                    <span class="read-hint">{{ target.hint }}</span>
                  }
                } @else if (detail()) {
                  <span class="read-hint">Для этого тайтла пока нет глав, доступных для чтения.</span>
                } @else {
                  <span class="read-hint">Загружаем список глав…</span>
                }

                @if (latestChapter(); as latest) {
                  @if (latest.id !== primaryReadTarget()?.chapterId) {
                    <a class="ghost-read pressable" [routerLink]="['/read', mangaId, latest.id]">Новая глава</a>
                  }
                }
              </div>
            </div>

            <div class="stats-grid">
              <article>
                <span>Автор</span>
                <strong>{{ resolvedAuthor() }}</strong>
              </article>
              <article>
                <span>Год</span>
                <strong>{{ resolvedYear() }}</strong>
              </article>
              <article>
                <span>Рейтинг</span>
                <strong>{{ computedRating() }}</strong>
              </article>
              <article>
                <span>Статус</span>
                <strong>{{ resolvedStatus() }}</strong>
              </article>
              <article>
                <span>Глав</span>
                <strong>{{ resolvedChapters() }}</strong>
              </article>
              <article>
                <span>Обновлено</span>
                <strong>{{ resolvedUpdated() }}</strong>
              </article>
            </div>

            <section class="info-panel">
              <div class="section-head">
                <div>
                  <p class="eyebrow">Жанры</p>
                  <h2>Теги и направление</h2>
                </div>
              </div>

              <div class="genre-cloud">
                @for (genre of resolvedGenres(); track genre) {
                  <a [routerLink]="['/app/catalog']" [queryParams]="{ genre }">{{ genre }}</a>
                }
              </div>
            </section>

            <section class="info-panel">
              <div class="section-head chapters-head">
                <div>
                  <p class="eyebrow">Главы</p>
                  <h2>Читать онлайн</h2>
                </div>
                <span class="chapter-count">{{ readCount() }} из {{ allChapters().length }} прочитано</span>
              </div>

              @if (allChapters().length) {
                <div class="chapter-tools">
                  <label class="chapter-search">
                    <span class="sr-only">Найти главу</span>
                    <input
                      type="search"
                      placeholder="Номер или название главы"
                      [value]="chapterQuery()"
                      (input)="onChapterQuery($event)"
                    />
                  </label>
                  <button type="button" class="sort-button pressable" (click)="toggleChapterOrder()">
                    {{ newestFirst() ? 'Сначала новые' : 'Сначала старые' }}
                  </button>
                </div>
              }

              <ol class="chapter-stack">
                @for (chapter of visibleChapters(); track chapter.id) {
                  <li>
                    <a
                      class="chapter-card pressable"
                      [class.is-read]="isRead(chapter.id)"
                      [class.is-current]="chapter.id === progress()?.chapterId"
                      [routerLink]="['/read', mangaId, chapter.id]"
                    >
                      <div>
                        <strong>{{ chapter.name }}</strong>
                        <p>{{ chapter.createdAt }} · {{ chapter.view }}</p>
                      </div>
                      @if (chapter.id === progress()?.chapterId) {
                        <span class="chapter-state current">Читаете · стр. {{ progress()!.page }}</span>
                      } @else if (isRead(chapter.id)) {
                        <span class="chapter-state read">
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
                          Прочитано
                        </span>
                      }
                    </a>
                  </li>
                } @empty {
                  <li class="chapter-card empty-card">
                    <div>
                      @if (!detail()) {
                        <strong>Список глав ещё загружается</strong>
                        <p>Подождите пару секунд.</p>
                      } @else if (chapterQuery()) {
                        <strong>Глав по запросу «{{ chapterQuery() }}» нет</strong>
                        <p>Попробуйте другой номер или очистите поиск.</p>
                      } @else {
                        <strong>Глав для чтения пока нет</strong>
                        <p>Источник не отдал ни одной главы с изображениями.</p>
                      }
                    </div>
                  </li>
                }
              </ol>

              @if (hiddenChapterCount() > 0) {
                <button type="button" class="show-more pressable" (click)="showMoreChapters()">
                  Показать ещё {{ Math.min(hiddenChapterCount(), chapterPageSize) }} из {{ hiddenChapterCount() }}
                </button>
              }
            </section>
          </div>
        </section>
      }
    </section>
  `,
  styles: [
    `
      .detail-page {
        display: grid;
      }

      .detail-hero,
      .info-panel,
      .utility-card {
        border: 1px solid rgba(255, 255, 255, 0.08);
        background: rgba(18, 20, 25, 0.92);
        box-shadow: 0 24px 56px rgba(0, 0, 0, 0.28);
      }

      .detail-hero {
        display: grid;
        grid-template-columns: minmax(260px, 340px) minmax(0, 1fr);
        gap: 1.25rem;
        padding: 1.35rem;
        border-radius: 30px;
      }

      .poster-column,
      .content-column {
        display: grid;
        gap: 1rem;
        align-content: start;
      }

      .poster-shell {
        overflow: hidden;
        border-radius: 24px;
        aspect-ratio: 0.72;
        background: rgba(255, 255, 255, 0.04);
      }

      .poster-shell img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .utility-card,
      .info-panel {
        padding: 1.2rem;
        border-radius: 24px;
      }

      .eyebrow {
        margin: 0;
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: rgba(246, 247, 251, 0.56);
      }

      .headline-block,
      .utility-head {
        display: grid;
        gap: 0.45rem;
      }

      h1,
      h2,
      p {
        margin: 0;
      }

      h1 {
        font-size: clamp(2.4rem, 5vw, 4.2rem);
        line-height: 0.95;
      }

      h2 {
        font-size: 1.5rem;
      }

      .summary,
      .utility-copy,
      .utility-note,
      .chapter-card p {
        color: rgba(246, 247, 251, 0.68);
        line-height: 1.65;
      }

      .stats-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 0.9rem;
      }

      .stats-grid article,
      .chapter-card {
        padding: 0.95rem 1rem;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.04);
      }

      .stats-grid span {
        display: block;
        margin-bottom: 0.35rem;
        color: rgba(246, 247, 251, 0.58);
        font-size: 0.88rem;
      }

      .stats-grid strong {
        font-size: 1.05rem;
      }

      .section-head {
        margin-bottom: 1rem;
      }

      .genre-cloud {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
      }

      .genre-cloud a,
      .utility-button,
      .login-link {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2.85rem;
        padding: 0 1rem;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.08);
        background: rgba(255, 255, 255, 0.04);
        color: #ffffff;
        text-decoration: none;
        font-weight: 700;
      }

      .utility-button {
        width: 100%;
        border: 0;
        background: var(--accent-gradient);
        box-shadow: var(--shadow-accent);
      }

      .login-link {
        background: var(--accent-gradient);
        box-shadow: var(--shadow-accent);
      }

      .rating-tools {
        display: grid;
        gap: 0.75rem;
      }

      .rating-tools span,
      .rating-tools small {
        color: rgba(246, 247, 251, 0.68);
      }

      .rating-row {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 0.5rem;
      }

      .rating-chip {
        min-height: 2.8rem;
        border-radius: 16px;
        border: 1px solid rgba(255, 255, 255, 0.08);
        background: rgba(255, 255, 255, 0.04);
        color: #ffffff;
        font-weight: 800;
      }

      .rating-chip.is-active {
        background: rgba(79, 140, 255, 0.22);
        border-color: rgba(79, 140, 255, 0.42);
      }

      .read-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
        margin-top: 0.5rem;
      }

      .read-actions svg,
      .chapter-state svg {
        width: 1.2rem;
        height: 1.2rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      .read-button,
      .ghost-read {
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
        min-height: 3.1rem;
        padding: 0 1.25rem;
        border: 1px solid transparent;
        border-radius: 999px;
        color: #ffffff;
        text-decoration: none;
        font-weight: 800;
      }

      .read-button {
        padding-inline-start: 1.1rem;
        background: var(--accent-gradient);
        box-shadow: var(--shadow-accent);
      }

      .ghost-read {
        background: var(--surface-raised);
        box-shadow: var(--shadow-border);
      }

      .read-hint {
        color: var(--text-muted);
      }

      .chapters-head {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }

      .chapter-count {
        color: var(--text-muted);
        font-variant-numeric: tabular-nums;
      }

      .chapter-tools {
        display: flex;
        gap: 0.65rem;
        margin-bottom: 0.9rem;
      }

      .chapter-search {
        flex: 1;
      }

      .chapter-search input {
        width: 100%;
        min-height: 2.85rem;
        padding: 0 1rem;
        border: 1px solid var(--line-strong);
        border-radius: 14px;
        background: var(--surface-raised);
        color: var(--text-main);
      }

      .chapter-search input::placeholder {
        color: var(--text-muted);
      }

      .sort-button,
      .show-more {
        min-height: 2.85rem;
        padding: 0 1rem;
        border: 1px solid transparent;
        border-radius: 14px;
        background: var(--surface-raised);
        box-shadow: var(--shadow-border);
        color: var(--text-main);
        font-weight: 700;
        white-space: nowrap;
      }

      .show-more {
        width: 100%;
        margin-top: 0.75rem;
      }

      .chapter-stack {
        display: grid;
        gap: 0.5rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .chapter-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        color: inherit;
        text-decoration: none;
        border: 1px solid transparent;
      }

      .chapter-card strong {
        display: block;
        margin-bottom: 0.25rem;
      }

      .chapter-card.is-read strong {
        color: var(--text-muted);
      }

      .chapter-card.is-current {
        background: var(--accent-soft);
        box-shadow: 0 0 0 1px var(--accent-line);
      }

      .chapter-state {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        color: var(--text-muted);
        font-weight: 700;
        font-size: 0.88rem;
        white-space: nowrap;
      }

      .chapter-state.current {
        color: var(--text-main);
      }

      @media (hover: hover) {
        a.chapter-card:hover,
        .sort-button:hover,
        .show-more:hover,
        .ghost-read:hover,
        .genre-cloud a:hover {
          background: var(--surface-raised-hover);
          box-shadow: var(--shadow-border-hover);
        }

        a.chapter-card.is-current:hover {
          background: rgba(79, 140, 255, 0.24);
          box-shadow: 0 0 0 1px var(--accent-line);
        }
      }

      .empty-card {
        justify-content: flex-start;
      }

      @media (max-width: 980px) {
        .detail-hero {
          grid-template-columns: 1fr;
        }

        .poster-column {
          grid-template-columns: minmax(0, 280px) minmax(0, 1fr);
          align-items: start;
        }
      }

      @media (max-width: 720px) {
        .poster-column {
          grid-template-columns: 1fr;
        }

        .rating-row {
          grid-template-columns: repeat(5, minmax(2.5rem, 1fr));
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
    return this.manga()?.author || this.detail()?.author || 'Unknown author';
  }

  resolvedYear(): string {
    const year = this.manga()?.year || this.detail()?.year;
    return year ? String(year) : '—';
  }

  resolvedStatus(): string {
    return this.detail()?.status || this.manga()?.status || 'Unknown';
  }

  resolvedChapters(): string {
    const chapters = this.detail()?.chapterList.length || this.manga()?.chapters || 0;
    return String(chapters);
  }

  resolvedUpdated(): string {
    return this.manga()?.updated || this.detail()?.updated || 'Unknown update date';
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
