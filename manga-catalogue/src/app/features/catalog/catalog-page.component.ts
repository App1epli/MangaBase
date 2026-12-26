import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { MangaEntry } from '../../core/manga-data';
import { MangaStoreService } from '../../core/manga-store.service';
import { PosterCardComponent } from '../../shared/poster-card.component';

type SortMode = 'popularity' | 'newest' | 'alphabetical';
type ChapterBucket = 'any' | 'lt20' | 'lt50' | 'gte50' | 'gte100';

const INITIAL_LOAD_COUNT = 40;
const SUGGESTION_LIMIT = 10;

@Component({
  selector: 'app-catalog-page',
  standalone: true,
  imports: [PosterCardComponent],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Библиотека</p>
        <h1>Каталог</h1>
      </div>
      <p class="count tabular" aria-live="polite">
        <strong>{{ filteredManga().length }}</strong>
        {{ activeQuery() ? 'по запросу «' + activeQuery() + '»' : 'тайтлов загружено' }}
      </p>
    </header>

    <div class="toolbar">
      <div class="sort" role="group" aria-label="Сортировка">
        @for (option of sortOptions; track option.id) {
          <button
            type="button"
            class="sort-option"
            [class.is-active]="selectedSort() === option.id"
            [attr.aria-pressed]="selectedSort() === option.id"
            (click)="updateSort(option.id)"
          >
            {{ option.label }}
          </button>
        }
      </div>

      <button
        type="button"
        class="btn btn-sm filters-toggle"
        aria-controls="catalog-filters"
        [attr.aria-expanded]="isFilterPanelOpen()"
        (click)="toggleFilterPanel()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
        Фильтры
        @if (activeFilterCount()) {
          <span class="filter-count tabular">{{ activeFilterCount() }}</span>
        }
      </button>
    </div>

    <div class="genre-rail" role="group" aria-label="Популярные жанры">
      <button type="button" class="chip" [attr.aria-pressed]="isAllGenresActive()" (click)="clearGenres()">Все жанры</button>
      @for (genre of topGenreRail(); track genre) {
        <button type="button" class="chip" [attr.aria-pressed]="hasActiveGenre(genre)" (click)="toggleGenre(genre)">
          <svg class="chip-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
          {{ genre }}
        </button>
      }
    </div>

    <div class="layout">
      <section class="results" aria-label="Результаты">
        <div class="grid">
          @for (item of filteredManga(); track item.id) {
            <app-poster-card [item]="item" />
          } @empty {
            @if (store.isLoading()) {
              @for (i of placeholders; track i) {
                <div class="skeleton poster-skeleton" aria-hidden="true"></div>
              }
            } @else {
              <div class="empty">
                <strong>Ничего не найдено</strong>
                <p>Измените запрос или снимите часть фильтров.</p>
                <button type="button" class="btn btn-sm" (click)="resetFilters()">Сбросить фильтры</button>
              </div>
            }
          }
        </div>

        @if (filteredManga().length) {
          <p class="feed-state muted" role="status">
            @if (store.isLoading()) {
              Подгружаем ещё…
            } @else if (store.hasMoreCatalogPages()) {
              Листайте ниже, чтобы загрузить ещё
            } @else {
              Это всё, что нашлось
            }
          </p>
        }
      </section>

      <aside id="catalog-filters" class="filters card" [class.open]="isFilterPanelOpen()" aria-label="Фильтры">
        <div class="filters-head">
          <h2>Фильтры</h2>
          <button type="button" class="btn btn-ghost btn-sm" (click)="resetFilters()">Сбросить</button>
        </div>

        <section class="filter-group">
          <label class="group-label" for="catalog-search">Название</label>
          <div class="search-wrap">
            <input
              id="catalog-search"
              class="input"
              type="search"
              placeholder="Например, Berserk"
              autocomplete="off"
              [value]="searchQuery()"
              (focus)="isSearchFocused.set(true)"
              (blur)="hideSearchSuggestions()"
              (input)="updateSearch($event)"
            />
            @if (searchSuggestions().length) {
              <ul class="suggestions" role="listbox" aria-label="Подсказки">
                @for (item of searchSuggestions(); track item.id) {
                  <li>
                    <button type="button" class="suggestion" (mousedown)="applySuggestion(item.title)">
                      <span>{{ item.title }}</span>
                      <small>{{ item.genre.slice(0, 2).join(', ') }} · {{ item.year }}</small>
                    </button>
                  </li>
                }
              </ul>
            }
          </div>
        </section>

        <section class="filter-group">
          <label class="group-label" for="genre-search">Жанры</label>
          <input
            id="genre-search"
            class="input"
            type="search"
            placeholder="Найти жанр"
            [value]="genreSearchQuery()"
            (input)="updateGenreSearch($event)"
          />
          <div class="genre-list">
            @for (genre of sidebarGenres(); track genre) {
              <label class="check-row">
                <input type="checkbox" [checked]="hasActiveGenre(genre)" (change)="toggleGenre(genre)" />
                <span>{{ genre }}</span>
              </label>
            } @empty {
              <p class="muted">Жанр не найден</p>
            }
          </div>
        </section>

        <section class="filter-group">
          <h3 class="group-label">Год</h3>
          <select class="input" [value]="selectedYear()" (change)="onYearChange($event)" aria-label="Год выпуска">
            @for (year of yearOptions(); track year) {
              <option [value]="year">{{ year === 'All Years' ? 'Любой год' : year }}</option>
            }
          </select>
        </section>

        <section class="filter-group">
          <h3 class="group-label">Статус</h3>
          <div class="chips">
            @for (status of statusOptions; track status) {
              <button type="button" class="chip" [attr.aria-pressed]="selectedStatus() === status" (click)="selectedStatus.set(status)">
                {{ statusLabels[status] }}
              </button>
            }
          </div>
        </section>

        <section class="filter-group">
          <h3 class="group-label">Глав</h3>
          <div class="chips">
            @for (bucket of chapterOptions; track bucket.id) {
              <button type="button" class="chip" [attr.aria-pressed]="selectedChapterBucket() === bucket.id" (click)="selectedChapterBucket.set(bucket.id)">
                {{ bucket.label }}
              </button>
            }
          </div>
        </section>
      </aside>
    </div>
  `,
  styles: [
    `
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 1.25rem;
      }

      .page-head {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }

      .page-head .eyebrow {
        margin-bottom: 0.4rem;
      }

      h1 {
        font-size: clamp(1.8rem, 3.5vw, 2.6rem);
      }

      .count {
        color: var(--color-text-tertiary);
        font-weight: 600;
      }

      .count strong {
        color: var(--color-text-primary);
      }

      .toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
      }

      .sort {
        display: inline-flex;
        gap: 0.25rem;
        padding: 0.25rem;
        border-radius: var(--radius-pill);
        background: var(--color-bg-surface);
        box-shadow: var(--shadow-border);
      }

      .sort-option {
        min-height: 2.25rem;
        padding: 0 0.95rem;
        border: 0;
        border-radius: var(--radius-pill);
        background: transparent;
        color: var(--color-text-tertiary);
        font-size: 0.875rem;
        font-weight: 700;
        transition-property: background-color, color;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      .sort-option.is-active {
        background: var(--color-bg-active);
        color: var(--color-text-primary);
      }

      @media (hover: hover) {
        .sort-option:not(.is-active):hover {
          color: var(--color-text-primary);
        }
      }

      .filters-toggle {
        display: none;
      }

      .filter-count {
        display: grid;
        place-items: center;
        min-width: 1.35rem;
        height: 1.35rem;
        padding: 0 0.3rem;
        border-radius: var(--radius-pill);
        background: var(--color-accent-solid);
        color: var(--color-text-on-accent);
        font-size: 0.75rem;
      }

      .genre-rail {
        display: flex;
        gap: 0.5rem;
        overflow-x: auto;
        scrollbar-width: none;
        padding-bottom: 0.25rem;
      }

      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 19rem;
        gap: 1.5rem;
        align-items: start;
        margin-top: 0.5rem;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
        gap: 1.75rem 1.1rem;
      }

      .poster-skeleton {
        aspect-ratio: 5 / 7;
      }

      .empty {
        grid-column: 1 / -1;
        display: grid;
        justify-items: start;
        gap: 0.5rem;
        padding: 2rem;
        border-radius: var(--radius-xl);
        background: var(--color-bg-surface);
        box-shadow: var(--shadow-border);
      }

      .empty p {
        color: var(--color-text-secondary);
      }

      .empty .btn {
        margin-top: 0.5rem;
      }

      .feed-state {
        margin-top: 2rem;
        text-align: center;
        font-size: 0.9rem;
        font-weight: 600;
      }

      .filters {
        position: sticky;
        top: calc(var(--header-height) + 1rem);
        display: grid;
        gap: 1.5rem;
        max-height: calc(100vh - var(--header-height) - 2rem);
        padding: 1.25rem;
        overflow: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
      }

      .filters-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .filters-head h2 {
        font-size: 1.05rem;
      }

      .filter-group {
        display: grid;
        gap: 0.65rem;
      }

      .group-label {
        color: var(--color-text-tertiary);
        font-family: var(--font-body);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      .search-wrap {
        position: relative;
      }

      .suggestions {
        position: absolute;
        top: calc(100% + 0.35rem);
        left: 0;
        right: 0;
        z-index: 5;
        display: grid;
        margin: 0;
        padding: 0.35rem;
        list-style: none;
        border-radius: var(--radius-md);
        background: var(--color-bg-raised);
        box-shadow: var(--shadow-raised);
        max-height: 18rem;
        overflow: auto;
        overscroll-behavior: contain;
      }

      .suggestion {
        display: grid;
        gap: 0.1rem;
        width: 100%;
        padding: 0.55rem 0.65rem;
        border: 0;
        border-radius: var(--radius-sm);
        background: transparent;
        text-align: left;
      }

      .suggestion span {
        font-weight: 700;
      }

      .suggestion small {
        color: var(--color-text-tertiary);
      }

      @media (hover: hover) {
        .suggestion:hover {
          background: var(--color-bg-raised-hover);
        }
      }

      .genre-list {
        display: grid;
        gap: 0.1rem;
        max-height: 16rem;
        overflow: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
      }

      .check-row {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        min-height: 2.25rem;
        padding: 0 0.5rem;
        border-radius: var(--radius-sm);
        color: var(--color-text-secondary);
        font-size: 0.9rem;
        font-weight: 600;
        cursor: pointer;
      }

      .check-row input {
        width: 1rem;
        height: 1rem;
        accent-color: var(--color-accent-solid);
      }

      .check-row:has(input:checked) {
        color: var(--color-text-primary);
      }

      @media (hover: hover) {
        .check-row:hover {
          background: var(--color-bg-raised);
        }
      }

      select.input {
        appearance: none;
        padding-right: 2.25rem;
        background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a09a97' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")
            no-repeat right 0.8rem center / 1rem,
          var(--color-bg-sunken);
      }

      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }

      @media (max-width: 1100px) {
        .layout {
          grid-template-columns: 1fr;
        }

        .filters-toggle {
          display: inline-flex;
        }

        .filters {
          position: static;
          order: -1;
          max-height: none;
          display: none;
        }

        .filters.open {
          display: grid;
        }
      }

      @media (max-width: 560px) {
        .grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1.25rem 0.75rem;
        }

        .sort {
          width: 100%;
        }

        .sort-option {
          flex: 1;
          padding: 0 0.5rem;
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CatalogPageComponent implements OnInit, OnDestroy {
  readonly store = inject(MangaStoreService);
  private readonly route = inject(ActivatedRoute);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly sortOptions = [
    { id: 'popularity' as const, label: 'По популярности' },
    { id: 'newest' as const, label: 'Сначала новое' },
    { id: 'alphabetical' as const, label: 'По алфавиту' }
  ];
  readonly statusOptions = ['Все', 'Reading', 'Completed', 'Plan to Read'] as const;
  readonly statusLabels: Record<(typeof this.statusOptions)[number], string> = {
    Все: 'Любой',
    Reading: 'Читаю',
    Completed: 'Завершено',
    'Plan to Read': 'В планах'
  };
  readonly placeholders = Array.from({ length: 12 }, (_, index) => index);
  readonly chapterOptions = [
    { id: 'any' as const, label: 'Любое' },
    { id: 'lt20' as const, label: '<20' },
    { id: 'lt50' as const, label: '<50' },
    { id: 'gte50' as const, label: '50+' },
    { id: 'gte100' as const, label: '100+' }
  ];
  readonly themePresets = [
    { id: 'all' as const, genres: [] },
    { id: 'fantasy' as const, genres: ['Fantasy', 'Action', 'Adventure'] },
    { id: 'ladies' as const, genres: ['Romance', 'Drama', 'Slice of Life'] },
    { id: 'romance' as const, genres: ['Romance', 'Comedy'] },
    { id: 'dark' as const, genres: ['Psychological', 'Mystery', 'Horror'] }
  ];

  readonly selectedSort = signal<SortMode>('popularity');
  readonly selectedGenres = signal<string[]>([]);
  readonly selectedYear = signal('All Years');
  readonly selectedStatus = signal<(typeof this.statusOptions)[number]>('Все');
  readonly selectedChapterBucket = signal<ChapterBucket>('any');
  readonly selectedThemePreset = signal<'all' | 'fantasy' | 'ladies' | 'romance' | 'dark'>('all');
  readonly searchQuery = signal('');
  readonly genreSearchQuery = signal('');
  readonly isSearchFocused = signal(false);
  readonly isFilterPanelOpen = signal(false);

  private searchDebounceHandle: number | null = null;

  readonly activeQuery = computed(() => this.searchQuery().trim());
  readonly activeFilterCount = computed(
    () =>
      this.selectedGenres().length +
      (this.selectedYear() !== 'All Years' ? 1 : 0) +
      (this.selectedStatus() !== 'Все' ? 1 : 0) +
      (this.selectedChapterBucket() !== 'any' ? 1 : 0)
  );
  readonly yearOptions = computed(() => [
    'All Years',
    ...new Set(this.store.mangaLibrary().map((item) => item.year).sort((a, b) => b - a).map(String))
  ]);
  readonly topGenreRail = computed(() => {
    const loaded = this.store.genreOptions().filter((item) => item !== 'All Genres').slice(0, 7);
    return loaded.length ? loaded : this.collectGenres().slice(0, 7);
  });
  readonly sidebarGenres = computed(() => {
    const query = this.normalizeText(this.genreSearchQuery());
    const source = this.store.genreOptions().filter((item) => item !== 'All Genres');
    const genres = source.length ? source : this.collectGenres();
    return query ? genres.filter((genre) => this.normalizeText(genre).includes(query)) : genres;
  });
  readonly filteredManga = computed(() => {
    let result = [...this.store.mangaLibrary()];
    const activeGenres = this.selectedGenres();
    if (activeGenres.length) {
      result = result.filter((item) => activeGenres.every((genre) => item.genre.includes(genre)));
    }
    const preset = this.themePresets.find((item) => item.id === this.selectedThemePreset());
    if (preset && preset.id !== 'all') {
      result = result.filter((item) => item.genre.some((genre) => preset.genres.includes(genre)));
    }
    if (this.selectedYear() !== 'All Years') {
      result = result.filter((item) => item.year === Number(this.selectedYear()));
    }
    if (this.selectedStatus() !== 'Все') {
      result = result.filter((item) => item.status === this.selectedStatus());
    }
    if (this.selectedChapterBucket() !== 'any') {
      result = result.filter((item) => this.matchesChapterBucket(item, this.selectedChapterBucket()));
    }
    return result.sort((left, right) => {
      if (this.selectedSort() === 'alphabetical') return left.title.localeCompare(right.title);
      if (this.selectedSort() === 'newest') return right.year - left.year || right.popularity - left.popularity;
      return right.popularity - left.popularity;
    });
  });
  readonly searchSuggestions = computed(() => {
    const query = this.normalizeText(this.searchQuery());
    if (!this.isSearchFocused() || query.length < 2) return [];
    return [...this.store.mangaLibrary()]
      .map((item) => ({ item, score: this.suggestionScore(item.title, query) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || b.item.popularity - a.item.popularity)
      .slice(0, SUGGESTION_LIMIT)
      .map((entry) => entry.item);
  });

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.route.queryParamMap.subscribe((params) => {
      this.searchQuery.set(params.get('query') ?? '');
      const genre = params.get('genre');
      this.selectedGenres.set(genre ? [genre] : []);
      this.reloadFeed(true);
    });
  }

  ngOnDestroy(): void {
    if (this.searchDebounceHandle) clearTimeout(this.searchDebounceHandle);
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (this.isBrowser) this.loadMoreIfNeeded();
  }

  updateSort(sort: SortMode): void { this.selectedSort.set(sort); }
  hasActiveGenre(genre: string): boolean { return this.selectedGenres().includes(genre); }
  isAllGenresActive(): boolean { return this.selectedGenres().length === 0; }

  toggleGenre(genre: string): void {
    const next = this.hasActiveGenre(genre)
      ? this.selectedGenres().filter((item) => item !== genre)
      : [...this.selectedGenres(), genre].sort((a, b) => a.localeCompare(b));
    this.selectedGenres.set(next);
    this.genreSearchQuery.set('');
    if (this.activeQuery()) this.scrollToTop(); else this.reloadFeed(true);
  }

  clearGenres(): void {
    if (!this.selectedGenres().length) return;
    this.selectedGenres.set([]);
    this.genreSearchQuery.set('');
    if (this.activeQuery()) this.scrollToTop(); else this.reloadFeed(true);
  }

  updateYear(year: string): void { this.selectedYear.set(year); this.scrollToTop(); }
  onYearChange(event: Event): void { this.updateYear((event.target as HTMLSelectElement).value); }
  updateGenreSearch(event: Event): void { this.genreSearchQuery.set((event.target as HTMLInputElement).value); }

  updateSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.scheduleSearchReload();
  }

  applySuggestion(title: string): void {
    this.searchQuery.set(title);
    this.isSearchFocused.set(false);
    this.reloadFeed(true);
  }

  hideSearchSuggestions(): void {
    if (!this.isBrowser) { this.isSearchFocused.set(false); return; }
    window.setTimeout(() => this.isSearchFocused.set(false), 120);
  }

  toggleFilterPanel(): void { this.isFilterPanelOpen.update((value) => !value); }

  resetFilters(): void {
    this.selectedSort.set('popularity');
    this.selectedGenres.set([]);
    this.selectedYear.set('All Years');
    this.selectedStatus.set('Все');
    this.selectedChapterBucket.set('any');
    this.selectedThemePreset.set('all');
    this.searchQuery.set('');
    this.genreSearchQuery.set('');
    this.isSearchFocused.set(false);
    this.reloadFeed(true);
  }


  private scheduleSearchReload(): void {
    if (!this.isBrowser) { this.reloadFeed(true); return; }
    if (this.searchDebounceHandle) clearTimeout(this.searchDebounceHandle);
    this.searchDebounceHandle = window.setTimeout(() => this.reloadFeed(true), 350);
  }

  private reloadFeed(reset: boolean): void {
    const targetPage = Math.ceil(INITIAL_LOAD_COUNT / this.store.pageSize());
    this.store.loadCatalogPages({ query: this.activeQuery(), genres: this.selectedGenres(), targetPage, reset });
    this.scrollToTop();
  }

  private loadMoreIfNeeded(): void {
    if (this.store.isLoading() || !this.store.hasMoreCatalogPages()) return;
    const viewportBottom = window.innerHeight + window.scrollY;
    const threshold = document.documentElement.scrollHeight - 420;
    if (viewportBottom < threshold) return;
    this.store.loadCatalogPages({ query: this.activeQuery(), genres: this.selectedGenres(), targetPage: this.store.currentPage() + 1 });
  }

  private scrollToTop(): void {
    if (this.isBrowser) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private collectGenres(): string[] {
    return [...new Set(this.store.mangaLibrary().flatMap((item) => item.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  }

  private normalizeText(value: string): string {
    return value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  }

  private suggestionScore(title: string, query: string): number {
    const normalized = this.normalizeText(title);
    if (!normalized || !query) return 0;
    if (normalized === query) return 300;
    let score = 0;
    if (normalized.startsWith(query)) score += 180;
    if (normalized.includes(` ${query}`)) score += 80;
    if (normalized.includes(query)) score += 60;
    const overlap = query.split(' ').filter((token) => normalized.split(' ').some((word) => word.startsWith(token))).length;
    return score + overlap * 35 - Math.abs(normalized.length - query.length);
  }

  private matchesChapterBucket(item: MangaEntry, bucket: ChapterBucket): boolean {
    if (bucket === 'lt20') return item.chapters < 20;
    if (bucket === 'lt50') return item.chapters < 50;
    if (bucket === 'gte50') return item.chapters >= 50;
    if (bucket === 'gte100') return item.chapters >= 100;
    return true;
  }
}
