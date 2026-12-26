import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-nav-link',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <a
      class="nav-link"
      [routerLink]="route()"
      routerLinkActive="is-active"
      ariaCurrentWhenActive="page"
      [routerLinkActiveOptions]="{ exact: exact() }"
    >
      {{ label() }}
    </a>
  `,
  styles: [
    `
      .nav-link {
        position: relative;
        display: inline-flex;
        align-items: center;
        min-height: 2.5rem;
        padding: 0 0.85rem;
        border-radius: var(--radius-pill);
        color: var(--color-text-tertiary);
        font-size: 0.95rem;
        font-weight: 700;
        text-decoration: none;
        white-space: nowrap;
        transition-property: background-color, color;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      .nav-link.is-active {
        background: var(--color-bg-raised);
        color: var(--color-text-primary);
        box-shadow: var(--shadow-border);
      }

      @media (hover: hover) {
        .nav-link:not(.is-active):hover {
          color: var(--color-text-primary);
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NavLinkComponent {
  readonly route = input.required<string>();
  readonly label = input.required<string>();
  readonly exact = input(false);
}
