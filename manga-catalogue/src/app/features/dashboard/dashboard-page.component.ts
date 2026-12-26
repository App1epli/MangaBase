import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MangaEntry } from '../../core/manga-data';
import { MangaStoreService } from '../../core/manga-store.service';
import { ReadingService } from '../../core/reading.service';
import { PosterCardComponent, ratingFor } from '../../shared/poster-card.component';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [RouterLink, PosterCardComponent],
  template: `
    @if (featured(); as item) {
      <section class="hero card">
        <img class="hero-backdrop" [src]="item.image" alt="" aria-hidden="true" />

        <div class="hero-copy">
          <p class="eyebrow enter">Популярное сегодня</p>
          <h1 class="enter enter-2" [attr.title]="item.title">
            <a [routerLink]="['/app/title', item.id]">{{ item.title }}</a>
          </h1>
          <p class="hero-synopsis enter enter-2">{{ item.synopsis }}</p>

          <ul class="hero-meta enter enter-3" aria-label="О тайтле">
            <li>
              <svg class="icon star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>
              {{ rating(item) }}
            </li>
            <li>{{ item.author }}</li>
            @if (item.chapters) {
              <li>{{ item.chapters }} гл.</li>
            }
            @for (genre of item.genre.slice(0, 3); track genre) {
              <li>{{ genre }}</li>
            }
          </ul>

          <div class="hero-actions enter enter-3">
            <a class="btn btn-accent" [routerLink]="['/app/title', item.id]">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5zM4 21.5V5.5" /></svg>
              Начать читать
            </a>
            <a class="btn" routerLink="/app/catalog">Весь каталог</a>
          </div>
        </div>

        <a class="hero-cover" [routerLink]="['/app/title', item.id]" tabindex="-1" aria-hidden="true">
          <img class="content-image" [src]="item.image" alt="" />
        </a>
      </section>

      @if (history().length) {
        <section class="block" aria-labelledby="continue-title">
          <div class="section-head">
            <div>
              <p class="eyebrow">Ваша история</p>
              <h2 id="continue-title">Продолжить чтение</h2>
            </div>
          </div>

          <div class="continue-row">
            @for (entry of history(); track entry.mangaId) {
              <article class="continue-card">
                <a class="continue-link" [routerLink]="['/read', entry.mangaId, entry.chapterId]">
                  @if (entry.image) {
                    <img class="content-image" [src]="entry.image" alt="" loading="lazy" />
                  } @else {
                    <span class="continue-placeholder" aria-hidden="true">{{ entry.title.charAt(0) }}</span>
                  }
                  <div class="continue-copy">
                    <strong>{{ entry.title }}</strong>
                    <span>{{ entry.chapterName }}</span>
                    <div class="continue-progress" aria-hidden="true">
                      <span [style.width.%]="(entry.page / entry.totalPages) * 100"></span>
                    </div>
                    <small class="tabular">Стр. {{ entry.page }} из {{ entry.totalPages }}</small>
                  </div>
                </a>
                <button
                  type="button"
                  class="btn btn-ghost btn-icon remove"
                  [attr.aria-label]="'Убрать «' + entry.title + '» из истории'"
                  (click)="reading.removeFromHistory(entry.mangaId)"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </article>
            }
          </div>
        </section>
      }

      <section class="block" aria-labelledby="popular-title">
        <div class="section-head">
          <div>
            <p class="eyebrow">В тренде</p>
            <h2 id="popular-title">Популярное сейчас</h2>
          </div>
          <a class="btn btn-ghost btn-sm" routerLink="/app/catalog">
            Смотреть всё
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>
          </a>
        </div>
        <div class="shelf">
          @for (item of popular(); track item.id) {
            <app-poster-card [item]="item" />
          }
        </div>
      </section>

      <section class="block" aria-labelledby="new-title">
        <div class="section-head">
          <div>
            <p class="eyebrow">Свежее</p>
            <h2 id="new-title">Новинки</h2>
          </div>
        </div>
        <div class="shelf">
          @for (item of newest(); track item.id) {
            <app-poster-card [item]="item" />
          }
        </div>
      </section>

      <div class="split block">
        <section class="card panel" aria-labelledby="updates-title">
          <div class="section-head">
            <div>
              <p class="eyebrow">Обновления</p>
              <h2 id="updates-title">Длинные серии</h2>
            </div>
          </div>
          <ul class="update-list">
            @for (item of longReads(); track item.id) {
              <li>
                <a class="update-row" [routerLink]="['/app/title', item.id]">
                  <img class="content-image" [src]="item.image" alt="" loading="lazy" />
                  <div>
                    <strong>{{ item.title }}</strong>
                    <span>{{ item.genre[0] ?? 'Манга' }} · {{ item.year }}</span>
                  </div>
                  <span class="update-chapter">{{ item.latestChapter }}</span>
                </a>
              </li>
            }
          </ul>
        </section>

        <aside class="side">
          <section class="card panel" aria-labelledby="top-title">
            <div class="section-head">
              <div>
                <p class="eyebrow">Рейтинг</p>
                <h2 id="top-title">Топ-5</h2>
              </div>
            </div>
            <ol class="ranking">
              @for (item of popular().slice(0, 5); track item.id; let index = $index) {
                <li>
                  <a class="ranking-row" [routerLink]="['/app/title', item.id]">
                    <span class="rank tabular" aria-hidden="true">{{ index + 1 }}</span>
                    <div>
                      <strong>{{ item.title }}</strong>
                      <span class="tabular">{{ compact(item.popularity) }} в закладках</span>
                    </div>
                    <span class="score tabular">{{ rating(item) }}</span>
                  </a>
                </li>
              }
            </ol>
          </section>

          <section class="card panel" aria-labelledby="genres-title">
            <div class="section-head">
              <div>
                <p class="eyebrow">Жанры</p>
                <h2 id="genres-title">Что почитать</h2>
              </div>
            </div>
            <div class="genre-cloud">
              @for (genre of topGenres(); track genre) {
                <a class="chip" routerLink="/app/catalog" [queryParams]="{ genre }">{{ genre }}</a>
              }
            </div>
          </section>
        </aside>
      </div>
    } @else if (store.isLoading() || !store.loadedOnce()) {
      <div class="loading" aria-hidden="true">
        <div class="skeleton hero-skeleton"></div>
        <div class="shelf">
          @for (i of placeholders; track i) {
            <div class="skeleton poster-skeleton"></div>
          }
        </div>
      </div>
      <p class="sr-only" role="status">Загружаем главную страницу…</p>
    } @else {
      <section class="card empty">
        <h1>Каталог пока пуст</h1>
        <p>Не удалось получить список манги. Нажмите «Повторить» в сообщении выше или обновите страницу.</p>
        <button type="button" class="btn btn-accent" (click)="store.retryCatalog()">Повторить</button>
      </section>
    }
  `,
  styles: [
    `
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 3rem;
      }

      /* Hero */
      .hero {
        position: relative;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 2.5rem;
        padding: clamp(1.5rem, 4vw, 3rem);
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
        filter: blur(48px) saturate(130%);
        opacity: 0.45;
      }

      .hero::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: -1;
        background: linear-gradient(in oklab 90deg, var(--color-bg-surface) 35%, rgb(19 16 14 / 0.55));
      }

      .hero-copy {
        display: grid;
        gap: 1rem;
        max-width: 40rem;
      }

      h1 {
        font-size: clamp(1.75rem, 3.4vw, 2.75rem);
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      h1 a {
        color: inherit;
        text-decoration: none;
      }

      .hero-synopsis {
        color: var(--color-text-secondary);
        line-height: 1.65;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .hero-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem 1rem;
        margin: 0;
        padding: 0;
        list-style: none;
        color: var(--color-text-tertiary);
        font-size: 0.9rem;
        font-weight: 600;
      }

      .hero-meta li {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
      }

      .hero-meta li:first-child {
        color: var(--color-text-primary);
        font-weight: 800;
      }

      .star {
        fill: var(--color-accent-solid);
        stroke: none;
      }

      .hero-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.65rem;
        margin-top: 0.5rem;
      }

      .hero-cover {
        width: clamp(11rem, 20vw, 15rem);
        border-radius: var(--radius-lg);
        box-shadow: 0 24px 48px rgb(0 0 0 / 0.5);
      }

      .hero-cover img {
        width: 100%;
        aspect-ratio: 5 / 7;
        object-fit: cover;
        border-radius: inherit;
      }

      /* Continue reading */
      .continue-row {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(17rem, 21rem);
        gap: 0.85rem;
        overflow-x: auto;
        overscroll-behavior-x: contain;
        scrollbar-width: none;
      }

      .continue-card {
        position: relative;
      }

      .continue-link {
        display: flex;
        gap: 0.85rem;
        height: 100%;
        padding: 0.6rem;
        border: 1px solid transparent;
        border-radius: var(--radius-lg);
        background: var(--color-bg-surface);
        box-shadow: var(--shadow-border);
        color: inherit;
        text-decoration: none;
        transition-property: background-color, box-shadow;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      .continue-link img,
      .continue-placeholder {
        width: 3.75rem;
        aspect-ratio: 5 / 7;
        flex-shrink: 0;
        border-radius: var(--radius-sm);
        object-fit: cover;
      }

      .continue-placeholder {
        display: grid;
        place-items: center;
        background: var(--color-accent-subtle);
        color: var(--color-accent-text);
        font-size: 1.25rem;
        font-weight: 800;
      }

      .continue-copy {
        display: grid;
        align-content: center;
        gap: 0.25rem;
        min-width: 0;
        padding-inline-end: 2.25rem;
      }

      .continue-copy strong,
      .continue-copy span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .continue-copy span,
      .continue-copy small {
        color: var(--color-text-tertiary);
        font-size: 0.85rem;
      }

      .continue-progress {
        height: 3px;
        margin-top: 0.2rem;
        border-radius: var(--radius-pill);
        background: var(--color-border);
        overflow: hidden;
      }

      .continue-progress span {
        display: block;
        height: 100%;
        background: var(--color-accent-solid);
      }

      .remove {
        position: absolute;
        top: 0.3rem;
        right: 0.3rem;
        width: 2.25rem;
        min-height: 2.25rem;
      }

      @media (hover: hover) {
        .continue-link:hover {
          background: var(--color-bg-raised);
          box-shadow: var(--shadow-border-hover);
        }
      }

      /* Lower split */
      .split {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 22rem;
        gap: 1.25rem;
        align-items: start;
      }

      .side {
        display: grid;
        gap: 1.25rem;
      }

      .panel {
        padding: 1.25rem;
      }

      .update-list,
      .ranking {
        display: grid;
        gap: 0.25rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .update-row,
      .ranking-row {
        display: grid;
        align-items: center;
        gap: 0.85rem;
        padding: 0.5rem;
        border-radius: var(--radius-md);
        color: inherit;
        text-decoration: none;
        transition-property: background-color;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      .update-row {
        grid-template-columns: 3rem minmax(0, 1fr) auto;
      }

      .update-row img {
        width: 3rem;
        aspect-ratio: 5 / 7;
        object-fit: cover;
        border-radius: var(--radius-sm);
      }

      .update-row div,
      .ranking-row div {
        display: grid;
        gap: 0.1rem;
        min-width: 0;
      }

      .update-row strong,
      .ranking-row strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .update-row span,
      .ranking-row span {
        color: var(--color-text-tertiary);
        font-size: 0.85rem;
      }

      .update-chapter {
        white-space: nowrap;
      }

      .ranking-row {
        grid-template-columns: 2rem minmax(0, 1fr) auto;
      }

      .rank {
        display: grid;
        place-items: center;
        width: 2rem;
        height: 2rem;
        border-radius: var(--radius-pill);
        background: var(--color-bg-raised);
        color: var(--color-text-secondary) !important;
        font-weight: 800;
      }

      li:first-child .rank {
        background: var(--color-accent-subtle);
        color: var(--color-accent-text) !important;
      }

      .score {
        color: var(--color-text-primary) !important;
        font-weight: 800;
      }

      @media (hover: hover) {
        .update-row:hover,
        .ranking-row:hover {
          background: var(--color-bg-raised);
        }
      }

      .genre-cloud {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }

      /* States */
      .loading {
        display: grid;
        gap: 3rem;
      }

      .hero-skeleton {
        height: clamp(18rem, 32vw, 24rem);
        border-radius: var(--radius-xl);
      }

      .poster-skeleton {
        aspect-ratio: 5 / 7;
      }

      .empty {
        display: grid;
        justify-items: start;
        gap: 1rem;
        padding: 2.5rem;
      }

      .empty h1 {
        font-size: 1.6rem;
      }

      .empty p {
        max-width: 36rem;
        color: var(--color-text-secondary);
      }

      @media (max-width: 1024px) {
        .split {
          grid-template-columns: 1fr;
        }
      }

      @media (max-width: 720px) {
        :host {
          gap: 2.25rem;
        }

        .hero {
          grid-template-columns: 1fr;
        }

        .hero-cover {
          display: none;
        }

        .hero::before {
          background: linear-gradient(in oklab 180deg, rgb(19 16 14 / 0.6), var(--color-bg-surface) 70%);
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardPageComponent {
  readonly store = inject(MangaStoreService);
  readonly reading = inject(ReadingService);
  readonly history = this.reading.history;
  readonly placeholders = [1, 2, 3, 4, 5, 6, 7];

  private readonly compactFormatter = new Intl.NumberFormat('ru-RU', {
    notation: 'compact',
    maximumFractionDigits: 1
  });

  readonly featured = computed(() => this.store.popularNow() ?? this.store.lastManga());
  readonly popular = computed(() =>
    [...this.store.mangaLibrary()].sort((left, right) => right.popularity - left.popularity).slice(0, 12)
  );
  readonly newest = computed(() =>
    [...this.store.mangaLibrary()]
      .sort((left, right) => right.year - left.year || right.popularity - left.popularity)
      .slice(0, 12)
  );
  readonly longReads = computed(() =>
    [...this.store.mangaLibrary()]
      .sort((left, right) => right.chapters - left.chapters || right.popularity - left.popularity)
      .slice(0, 6)
  );
  readonly topGenres = computed(() => {
    const frequency = new Map<string, number>();

    for (const item of this.store.mangaLibrary()) {
      for (const genre of item.genre) {
        frequency.set(genre, (frequency.get(genre) ?? 0) + 1);
      }
    }

    return [...frequency.entries()]
      .sort((left, right) => right[1] - left[1])
      .map(([genre]) => genre)
      .slice(0, 12);
  });

  rating(item: MangaEntry): string {
    return ratingFor(item);
  }

  compact(value: number): string {
    return this.compactFormatter.format(value || 0);
  }
}
