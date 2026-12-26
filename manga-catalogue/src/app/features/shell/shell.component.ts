import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';

import { MangaStoreService } from '../../core/manga-store.service';
import { NavLinkComponent } from '../../shared/nav-link.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [NavLinkComponent, RouterLink, RouterOutlet],
  template: `
    <a class="skip-link" href="#main">Перейти к содержимому</a>

    <header class="app-header">
      <div class="header-inner">
        <a class="brand" routerLink="/app" aria-label="MangaBase — на главную">
          <svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="9" />
            <path d="M9 10.5c2.6-1 5-.6 7 1.2v11.3c-2-1.8-4.4-2.2-7-1.2zM23 10.5c-2.6-1-5-.6-7 1.2v11.3c2-1.8 4.4-2.2 7-1.2z" />
          </svg>
          <span>MangaBase</span>
        </a>

        <nav class="app-nav" aria-label="Основная навигация">
          <app-nav-link route="/app" label="Главная" [exact]="true" />
          <app-nav-link route="/app/catalog" label="Каталог" />
          <app-nav-link route="/app/profile" label="Профиль" />
        </nav>

        <label class="search-field">
          <span class="sr-only">Поиск манги</span>
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input
            #searchInput
            type="search"
            placeholder="Поиск манги"
            [value]="searchQuery()"
            (input)="onSearch($event)"
          />
          <kbd aria-hidden="true">/</kbd>
        </label>

        <div class="account">
          @if (store.isAuthenticated()) {
            <a class="avatar" routerLink="/app/profile" [attr.aria-label]="'Профиль: ' + store.userName()">
              {{ store.userName().charAt(0).toUpperCase() }}
            </a>
            <button type="button" class="btn btn-ghost btn-sm" (click)="logout()">Выйти</button>
          } @else {
            <a class="btn btn-accent btn-sm" routerLink="/login">Войти</a>
          }
        </div>
      </div>

      @if (store.isLoading()) {
        <div class="progress" role="status">
          <span class="sr-only">Загружаем каталог…</span>
        </div>
      }
    </header>

    @if (store.errorMessage()) {
      <div class="page error-wrap">
        <p class="notice notice-danger" role="alert">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" /></svg>
          <span class="error-text">{{ store.errorMessage() }}</span>
          <button type="button" class="btn btn-sm" (click)="store.retryCatalog()">Повторить</button>
        </p>
      </div>
    }

    <main id="main" class="page">
      <router-outlet />
    </main>

    <footer class="page app-footer">
      <span>MangaBase</span>
      <span class="muted">Данные и изображения — MangaDex</span>
    </footer>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        min-height: 100vh;
      }

      .page {
        width: min(100%, var(--page-width));
        margin: 0 auto;
        padding-inline: var(--page-gutter);
      }

      main.page {
        flex: 1;
        padding-top: 1.75rem;
        padding-bottom: 3rem;
      }

      .skip-link {
        position: fixed;
        top: 0.5rem;
        left: 0.5rem;
        z-index: 100;
        padding: 0.75rem 1rem;
        border-radius: var(--radius-md);
        background: var(--color-accent-solid);
        color: var(--color-text-on-accent);
        font-weight: 700;
        text-decoration: none;
        translate: 0 -200%;
      }

      .skip-link:focus-visible {
        translate: 0 0;
      }

      .app-header {
        position: sticky;
        top: 0;
        z-index: 20;
        background: var(--color-bg-header);
        backdrop-filter: blur(16px) saturate(140%);
        box-shadow: 0 1px 0 var(--color-separator);
      }

      .header-inner {
        display: flex;
        align-items: center;
        gap: 1.25rem;
        width: min(100%, var(--page-width));
        min-height: var(--header-height);
        margin: 0 auto;
        padding-inline: var(--page-gutter);
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        color: var(--color-text-primary);
        font-family: var(--font-display);
        font-size: 1.05rem;
        font-weight: 600;
        letter-spacing: -0.02em;
        text-decoration: none;
        border-radius: var(--radius-sm);
      }

      .brand-mark {
        width: 2rem;
        height: 2rem;
      }

      .brand-mark rect {
        fill: var(--color-accent-solid);
      }

      .brand-mark path {
        fill: var(--color-text-on-accent);
      }

      .app-nav {
        display: flex;
        gap: 0.25rem;
      }

      .search-field {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        flex: 1;
        max-width: 26rem;
        min-height: 2.5rem;
        margin-left: auto;
        padding: 0 0.5rem 0 0.85rem;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-pill);
        background: var(--color-bg-sunken);
        color: var(--color-text-tertiary);
        transition-property: border-color;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      .search-field:focus-within {
        border-color: var(--color-accent-solid);
      }

      .search-field input {
        flex: 1;
        min-width: 0;
        min-height: 2.5rem;
        border: 0;
        outline: 0;
        background: transparent;
        color: var(--color-text-primary);
      }

      .search-field input::placeholder {
        color: var(--color-text-disabled);
      }

      .search-field:has(input:focus-visible) {
        outline: 2px solid var(--color-focus-ring);
        outline-offset: 2px;
      }

      kbd {
        display: inline-grid;
        place-items: center;
        min-width: 1.5rem;
        height: 1.5rem;
        border-radius: 6px;
        background: var(--color-bg-raised-hover);
        color: var(--color-text-tertiary);
        font: inherit;
        font-size: 0.75rem;
        font-weight: 700;
      }

      .account {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }

      .avatar {
        display: grid;
        place-items: center;
        width: 2.5rem;
        height: 2.5rem;
        border-radius: var(--radius-pill);
        background: var(--color-accent-subtle);
        color: var(--color-accent-text);
        font-weight: 800;
        text-decoration: none;
      }

      .progress {
        position: absolute;
        left: 0;
        right: 0;
        bottom: -1px;
        height: 2px;
        overflow: hidden;
      }

      .progress::after {
        content: '';
        position: absolute;
        inset: 0;
        background: var(--color-accent-solid);
        transform-origin: left;
        animation: progress 1400ms ease-in-out infinite;
      }

      @keyframes progress {
        0% {
          transform: translateX(-100%) scaleX(0.4);
        }
        100% {
          transform: translateX(100%) scaleX(0.4);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .progress::after {
          animation: pulse 1600ms ease-in-out infinite;
        }
      }

      .error-wrap {
        padding-top: 1rem;
      }

      .error-wrap .notice {
        align-items: center;
      }

      .error-text {
        flex: 1;
      }

      .app-footer {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        padding-block: 1.5rem 2rem;
        border-top: 1px solid var(--color-separator);
        font-size: 0.875rem;
        font-weight: 600;
      }

      @media (max-width: 900px) {
        .header-inner {
          flex-wrap: wrap;
          gap: 0.5rem 1rem;
          padding-block: 0.6rem;
        }

        .search-field {
          order: 3;
          flex-basis: 100%;
          max-width: none;
          margin-left: 0;
        }

        .account {
          margin-left: auto;
        }
      }

      @media (max-width: 560px) {
        .brand span {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
        }

        .app-nav {
          order: 4;
          flex-basis: 100%;
          justify-content: space-between;
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShellComponent implements OnInit {
  readonly store = inject(MangaStoreService);
  readonly searchQuery = signal('');
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;

    if (event.key !== '/' || target?.closest('input, textarea, select, [contenteditable]')) {
      return;
    }

    event.preventDefault();
    this.searchInput()?.nativeElement.focus();
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.store.ensureCatalogLoaded();
    }
  }

  onSearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    const query = target.value;
    this.searchQuery.set(query);

    void this.router.navigate(['/app/catalog'], {
      queryParams: { query },
      queryParamsHandling: 'merge'
    });
  }

  logout(): void {
    this.store.logout();
    void this.router.navigateByUrl('/app');
  }
}
