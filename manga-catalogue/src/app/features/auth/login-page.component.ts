import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { MangaStoreService } from '../../core/manga-store.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <main class="login">
      <section class="showcase" aria-hidden="true">
        <div class="mosaic">
          @for (cover of covers(); track $index) {
            <img [src]="cover" alt="" loading="lazy" />
          }
        </div>
        <div class="showcase-copy">
          <a class="brand" routerLink="/app" tabindex="-1">
            <svg viewBox="0 0 32 32"><rect width="32" height="32" rx="9" /><path d="M9 10.5c2.6-1 5-.6 7 1.2v11.3c-2-1.8-4.4-2.2-7-1.2zM23 10.5c-2.6-1-5-.6-7 1.2v11.3c2-1.8 4.4-2.2 7-1.2z" /></svg>
            MangaBase
          </a>
          <p class="tagline">Тысячи тайтлов, читалка в браузере и закладка на каждой странице.</p>
        </div>
      </section>

      <section class="panel">
        <a class="btn btn-ghost btn-sm back" routerLink="/app">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          На главную
        </a>

        <form class="form" (ngSubmit)="submit()" novalidate>
          <div class="form-head">
            <h1>{{ isRegistering() ? 'Создать аккаунт' : 'С возвращением' }}</h1>
            <p class="muted">
              {{ isRegistering() ? 'Сохраняйте избранное и оценки между устройствами.' : 'Войдите, чтобы оценивать тайтлы и вести избранное.' }}
            </p>
          </div>

          <div class="mode" role="group" aria-label="Режим">
            <button type="button" class="mode-option" [class.is-active]="!isRegistering()" [attr.aria-pressed]="!isRegistering()" (click)="setMode(false)">Вход</button>
            <button type="button" class="mode-option" [class.is-active]="isRegistering()" [attr.aria-pressed]="isRegistering()" (click)="setMode(true)">Регистрация</button>
          </div>

          @if (!isRegistering()) {
            <label class="field">
              <span>Имя</span>
              <input class="input" [(ngModel)]="userName" name="userName" autocomplete="username" placeholder="Ваше имя" />
            </label>
            <label class="field">
              <span>Пароль</span>
              <input class="input" [(ngModel)]="password" name="password" type="password" autocomplete="current-password" placeholder="••••••••" />
            </label>
          } @else {
            <label class="field">
              <span>Имя пользователя</span>
              <input class="input" [(ngModel)]="regUsername" name="regUsername" autocomplete="username" placeholder="username" />
            </label>
            <label class="field">
              <span>Email</span>
              <input class="input" [(ngModel)]="regEmail" name="regEmail" type="email" autocomplete="email" placeholder="you@example.com" />
            </label>
            <label class="field">
              <span>Пароль</span>
              <input class="input" [(ngModel)]="regPassword" name="regPassword" type="password" autocomplete="new-password" placeholder="Минимум 6 символов" />
            </label>
            <label class="field">
              <span>Повторите пароль</span>
              <input class="input" [(ngModel)]="regPasswordConfirm" name="regPasswordConfirm" type="password" autocomplete="new-password" placeholder="••••••••" />
            </label>
          }

          @if (errorMessage()) {
            <p class="notice notice-danger" role="alert">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" /></svg>
              {{ errorMessage() }}
            </p>
          }

          <button type="submit" class="btn btn-accent btn-block submit" [disabled]="isLoading()">
            {{ isLoading() ? 'Подождите…' : isRegistering() ? 'Создать аккаунт' : 'Войти' }}
          </button>
        </form>
      </section>
    </main>
  `,
  styles: [
    `
      .login {
        display: grid;
        grid-template-columns: minmax(0, 1.1fr) minmax(22rem, 32rem);
        min-height: 100vh;
      }

      .showcase {
        position: relative;
        overflow: hidden;
        isolation: isolate;
        background: var(--color-bg-surface);
      }

      .mosaic {
        position: absolute;
        inset: -4rem;
        z-index: -2;
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 0.75rem;
        rotate: -8deg;
        opacity: 0.55;
      }

      .mosaic img {
        width: 100%;
        aspect-ratio: 5 / 7;
        object-fit: cover;
        border-radius: var(--radius-md);
      }

      .showcase::after {
        content: '';
        position: absolute;
        inset: 0;
        z-index: -1;
        background: linear-gradient(in oklab 0deg, var(--color-bg-page) 8%, rgb(13 10 9 / 0.35) 70%);
      }

      .showcase-copy {
        position: absolute;
        left: clamp(1.5rem, 4vw, 3.5rem);
        right: clamp(1.5rem, 4vw, 3.5rem);
        bottom: clamp(1.5rem, 5vw, 3.5rem);
        display: grid;
        gap: 1rem;
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: 0.7rem;
        color: var(--color-text-primary);
        font-family: var(--font-display);
        font-size: 1.4rem;
        font-weight: 600;
        text-decoration: none;
      }

      .brand svg {
        width: 2.5rem;
        height: 2.5rem;
      }

      .brand rect {
        fill: var(--color-accent-solid);
      }

      .brand path {
        fill: var(--color-text-on-accent);
      }

      .tagline {
        max-width: 28rem;
        font-family: var(--font-display);
        font-size: clamp(1.4rem, 2.6vw, 2.1rem);
        font-weight: 600;
        line-height: 1.2;
        letter-spacing: -0.02em;
      }

      .panel {
        display: grid;
        align-content: center;
        gap: 2rem;
        padding: clamp(1.5rem, 5vw, 4rem);
      }

      .back {
        justify-self: start;
        margin-left: -0.6rem;
      }

      .form {
        display: grid;
        gap: 1.1rem;
        width: min(100%, 24rem);
      }

      .form-head {
        display: grid;
        gap: 0.5rem;
        margin-bottom: 0.25rem;
      }

      h1 {
        font-size: 1.75rem;
      }

      .mode {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.25rem;
        padding: 0.25rem;
        border-radius: var(--radius-pill);
        background: var(--color-bg-sunken);
      }

      .mode-option {
        min-height: 2.5rem;
        border: 0;
        border-radius: var(--radius-pill);
        background: transparent;
        color: var(--color-text-tertiary);
        font-weight: 700;
        transition-property: background-color, color;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      .mode-option.is-active {
        background: var(--color-bg-active);
        color: var(--color-text-primary);
        box-shadow: var(--shadow-border);
      }

      .field {
        display: grid;
        gap: 0.4rem;
      }

      .field span {
        color: var(--color-text-secondary);
        font-size: 0.875rem;
        font-weight: 700;
      }

      .submit {
        min-height: 3rem;
        margin-top: 0.25rem;
      }

      @media (max-width: 860px) {
        .login {
          grid-template-columns: 1fr;
        }

        .showcase {
          display: none;
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginPageComponent implements OnInit {
  private readonly store = inject(MangaStoreService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  readonly covers = computed(() =>
    this.store
      .mangaLibrary()
      .map((item) => item.image)
      .filter(Boolean)
      .slice(0, 30)
  );

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.store.ensureCatalogLoaded();
    }
  }

  readonly isRegistering = signal(false);
  readonly isLoading = signal(false);

  userName = '';
  password = '';

  regUsername = '';
  regEmail = '';
  regPassword = '';
  regPasswordConfirm = '';

  readonly errorMessage = signal('');

  setMode(isRegistering: boolean): void {
    this.isRegistering.set(isRegistering);
    this.errorMessage.set('');
  }

  async submit(): Promise<void> {
    if (this.isRegistering()) {
      await this.handleRegister();
    } else {
      this.handleLogin();
    }
  }

  private handleLogin(): void {
    const loggedIn = this.store.login(this.userName, this.password);

    if (!loggedIn) {
      this.errorMessage.set('Введите имя и пароль.');
      return;
    }

    this.errorMessage.set('');
    this.store.ensureCatalogLoaded();
    void this.router.navigateByUrl('/app');
  }

  private async handleRegister(): Promise<void> {
    if (!this.regUsername.trim()) {
      this.errorMessage.set('Введите имя пользователя.');
      return;
    }

    if (!this.regEmail.trim() || !this.isValidEmail(this.regEmail)) {
      this.errorMessage.set('Введите корректный email, например you@example.com.');
      return;
    }

    if (!this.regPassword.trim()) {
      this.errorMessage.set('Введите пароль.');
      return;
    }

    if (this.regPassword !== this.regPasswordConfirm) {
      this.errorMessage.set('Пароли не совпадают.');
      return;
    }

    if (this.regPassword.length < 6) {
      this.errorMessage.set('Пароль должен быть не короче 6 символов.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    try {
      const success = await this.store.register(
        this.regUsername,
        this.regEmail,
        this.regPassword
      );

      if (success) {
        this.store.ensureCatalogLoaded();
        void this.router.navigateByUrl('/app');
      } else {
        this.errorMessage.set('Сервер регистрации сейчас недоступен. Попробуйте позже или войдите по имени.');
      }
    } catch (error) {
      this.errorMessage.set('Сервер регистрации сейчас недоступен. Попробуйте позже или войдите по имени.');
    } finally {
      this.isLoading.set(false);
    }
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}
