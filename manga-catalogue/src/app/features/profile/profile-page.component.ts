import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MangaEntry, MangaStatus } from '../../core/manga-data';
import { MangaStoreService } from '../../core/manga-store.service';
import { ReadingService } from '../../core/reading.service';
import { PosterCardComponent } from '../../shared/poster-card.component';
import { SegmentedControlComponent } from '../../shared/segmented-control.component';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [RouterLink, SegmentedControlComponent, PosterCardComponent],
  template: `
    <header class="profile-head card">
      <div class="identity">
        <span class="avatar" aria-hidden="true">{{ initials() }}</span>
        <div>
          <p class="eyebrow">Профиль</p>
          <h1>{{ store.userName() }}</h1>
        </div>
      </div>

      <dl class="stats">
        <div><dt>Читаю</dt><dd class="tabular">{{ store.byStatus('Reading').length }}</dd></div>
        <div><dt>Завершено</dt><dd class="tabular">{{ store.byStatus('Completed').length }}</dd></div>
        <div><dt>В избранном</dt><dd class="tabular">{{ store.favorites().length }}</dd></div>
        <div><dt>История</dt><dd class="tabular">{{ reading.history().length }}</dd></div>
      </dl>
    </header>

    <div class="layout">
      <section class="card panel" aria-labelledby="shelf-title">
        <div class="panel-head">
          <h2 id="shelf-title">Моя полка</h2>
          <app-segmented-control
            label="Статус"
            [options]="statusOptions"
            [labels]="statusLabels"
            [selected]="selectedStatus()"
            (selectionChange)="updateStatus($event)"
          />
        </div>

        <div class="grid">
          @for (item of visibleShelf(); track item.id) {
            <app-poster-card [item]="item" />
          } @empty {
            <div class="empty">
              <strong>На этой полке пока пусто</strong>
              <p class="muted">Тайтлы появятся здесь, когда загрузится каталог.</p>
            </div>
          }
        </div>
      </section>

      <aside class="side">
        <section class="card panel" aria-labelledby="fav-title">
          <h2 id="fav-title">Избранное</h2>
          <ul class="list">
            @for (item of favoriteShelf(); track item.id) {
              <li>
                <a class="row" [routerLink]="['/app/title', item.id]">
                  <img class="content-image" [src]="item.image" alt="" loading="lazy" />
                  <div>
                    <strong>{{ item.title }}</strong>
                    <span>{{ firstGenre(item) }} · {{ item.year }}</span>
                  </div>
                </a>
              </li>
            } @empty {
              <li class="muted">Добавьте тайтл в избранное кнопкой с закладкой на его странице.</li>
            }
          </ul>
        </section>

        <section class="card panel" aria-labelledby="history-title">
          <h2 id="history-title">Недавно читали</h2>
          <ul class="list">
            @for (entry of reading.history().slice(0, 5); track entry.mangaId) {
              <li>
                <a class="row" [routerLink]="['/read', entry.mangaId, entry.chapterId]">
                  @if (entry.image) {
                    <img class="content-image" [src]="entry.image" alt="" loading="lazy" />
                  }
                  <div>
                    <strong>{{ entry.title }}</strong>
                    <span class="tabular">{{ entry.chapterName }} · стр. {{ entry.page }}</span>
                  </div>
                </a>
              </li>
            } @empty {
              <li class="muted">Откройте любую главу — она появится здесь.</li>
            }
          </ul>
        </section>

        <section class="card panel" aria-labelledby="friends-title">
          <h2 id="friends-title">Друзья</h2>
          <ul class="list">
            @for (friend of store.friends(); track friend.id) {
              <li class="row friend">
                <span class="friend-avatar" aria-hidden="true">{{ friend.name.charAt(0) }}</span>
                <div>
                  <strong>{{ friend.name }}</strong>
                  <span>Читает: {{ friend.currentlyReading }}</span>
                </div>
              </li>
            }
          </ul>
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

      .profile-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1.5rem;
        flex-wrap: wrap;
        padding: clamp(1.25rem, 3vw, 2rem);
      }

      .identity {
        display: flex;
        align-items: center;
        gap: 1rem;
      }

      .identity .eyebrow {
        margin-bottom: 0.35rem;
      }

      .avatar {
        display: grid;
        place-items: center;
        width: 4rem;
        height: 4rem;
        border-radius: var(--radius-pill);
        background: var(--color-accent-subtle);
        color: var(--color-accent-text);
        font-family: var(--font-display);
        font-size: 1.35rem;
        font-weight: 600;
      }

      h1 {
        font-size: clamp(1.5rem, 3vw, 2.1rem);
      }

      .stats {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem 2.25rem;
        margin: 0;
      }

      .stats div {
        display: grid;
        gap: 0.1rem;
      }

      .stats dt {
        color: var(--color-text-tertiary);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
      }

      .stats dd {
        margin: 0;
        font-size: 1.5rem;
        font-weight: 800;
      }

      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 21rem;
        gap: 1.25rem;
        align-items: start;
      }

      .side {
        display: grid;
        gap: 1.25rem;
      }

      .panel {
        display: grid;
        gap: 1rem;
        padding: 1.5rem;
      }

      .panel h2 {
        font-size: 1.1rem;
      }

      .panel-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
        gap: 1.5rem 1rem;
      }

      .empty {
        grid-column: 1 / -1;
        display: grid;
        gap: 0.35rem;
        padding: 1rem 0;
      }

      .list {
        display: grid;
        gap: 0.25rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .list > .muted {
        font-size: 0.9rem;
      }

      .row {
        display: grid;
        grid-template-columns: 2.75rem minmax(0, 1fr);
        align-items: center;
        gap: 0.75rem;
        padding: 0.45rem;
        margin: 0 -0.45rem;
        border-radius: var(--radius-md);
        color: inherit;
        text-decoration: none;
        transition-property: background-color;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      .row img {
        width: 2.75rem;
        aspect-ratio: 5 / 7;
        object-fit: cover;
        border-radius: var(--radius-sm);
      }

      .row div {
        display: grid;
        gap: 0.1rem;
        min-width: 0;
      }

      .row strong,
      .row span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .row span {
        color: var(--color-text-tertiary);
        font-size: 0.85rem;
      }

      @media (hover: hover) {
        a.row:hover {
          background: var(--color-bg-raised);
        }
      }

      .friend-avatar {
        display: grid;
        place-items: center;
        width: 2.75rem;
        height: 2.75rem;
        border-radius: var(--radius-pill);
        background: var(--color-bg-raised-hover);
        color: var(--color-text-secondary) !important;
        font-weight: 800;
        font-size: 1rem !important;
      }

      @media (max-width: 1024px) {
        .layout {
          grid-template-columns: 1fr;
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProfilePageComponent {
  readonly store = inject(MangaStoreService);
  readonly reading = inject(ReadingService);
  readonly statusLabels: Record<string, string> = {
    Reading: 'Читаю',
    Completed: 'Завершено',
    'Plan to Read': 'В планах'
  };
  readonly statusOptions: readonly MangaStatus[] = ['Reading', 'Completed', 'Plan to Read'];
  readonly selectedStatus = signal<MangaStatus>('Reading');

  readonly filteredManga = computed(() => this.store.byStatus(this.selectedStatus()));
  readonly visibleShelf = computed(() => this.filteredManga().slice(0, 12));
  readonly favoriteShelf = computed(() => this.store.favorites().slice(0, 6));

  updateStatus(status: string): void {
    this.selectedStatus.set(status as MangaStatus);
  }

  initials(): string {
    return this.store
      .userName()
      .split(' ')
      .map((part) => part.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }

  firstGenre(item: MangaEntry): string {
    return item.genre[0] ?? 'Тайтл';
  }

}
