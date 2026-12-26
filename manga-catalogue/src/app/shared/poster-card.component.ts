import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MangaEntry } from '../core/manga-data';

export function ratingFor(item: MangaEntry): string {
  const score = Math.min(9.9, 6.2 + Math.log10(Math.max(item.popularity, 1)) * 0.62);
  return score.toFixed(1);
}

@Component({
  selector: 'app-poster-card',
  standalone: true,
  imports: [RouterLink],
  template: `
    <a class="poster-card" [routerLink]="['/app/title', item().id]">
      <div class="poster">
        @if (attempt() < 2 && item().image) {
          <img
            class="content-image"
            [src]="attempt() ? item().image + '&retry=1' : item().image"
            [alt]="item().title"
            loading="lazy"
            decoding="async"
            (error)="attempt.set(attempt() + 1)"
          />
        } @else {
          <span class="fallback" role="img" [attr.aria-label]="item().title">{{ item().title.charAt(0) }}</span>
        }
        <span class="rating tabular" [attr.aria-label]="'Рейтинг ' + rating()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>
          {{ rating() }}
        </span>
      </div>
      <p class="meta">{{ item().year }} · {{ item().genre[0] ?? 'Манга' }}</p>
      <h3>{{ item().title }}</h3>
    </a>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }

      .poster-card {
        display: grid;
        gap: 0.35rem;
        color: inherit;
        text-decoration: none;
        border-radius: var(--radius-md);
      }

      .poster-card:focus-visible {
        outline-offset: 4px;
      }

      .poster {
        position: relative;
        overflow: hidden;
        aspect-ratio: 5 / 7;
        margin-bottom: 0.35rem;
        border-radius: var(--radius-md);
        background: var(--color-bg-raised);
      }

      .poster img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: inherit;
        transition: transform var(--duration-base) var(--ease-out);
      }

      .fallback {
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
        background: linear-gradient(in oklab 160deg, var(--color-bg-raised-hover), var(--color-bg-raised));
        color: var(--color-text-tertiary);
        font-family: var(--font-display);
        font-size: 2.5rem;
        font-weight: 600;
      }

      .rating {
        position: absolute;
        left: 0.5rem;
        bottom: 0.5rem;
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.2rem 0.5rem;
        border-radius: var(--radius-pill);
        background: var(--color-bg-overlay);
        backdrop-filter: blur(8px);
        font-size: 0.78rem;
        font-weight: 800;
      }

      .rating svg {
        width: 0.8rem;
        height: 0.8rem;
        fill: var(--color-accent-solid);
      }

      .meta {
        color: var(--color-text-tertiary);
        font-size: 0.8rem;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      h3 {
        font-size: 0.95rem;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      @media (hover: hover) {
        .poster-card:hover h3 {
          color: var(--color-accent-text);
        }
      }

      @media (hover: hover) and (prefers-reduced-motion: no-preference) {
        .poster-card:hover .poster img {
          transform: scale(1.04);
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PosterCardComponent {
  readonly item = input.required<MangaEntry>();
  readonly rating = computed(() => ratingFor(this.item()));
  readonly attempt = signal(0);
}
