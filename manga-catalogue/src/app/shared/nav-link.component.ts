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
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2.9rem;
        padding: 0.75rem 1.15rem;
        border-radius: 999px;
        border: 1px solid transparent;
        background: var(--surface-raised);
        color: var(--text-soft);
        text-decoration: none;
        font-weight: 700;
        letter-spacing: 0.02em;
        white-space: nowrap;
        transition-property: background-color, color, box-shadow;
        transition-duration: var(--duration-fast);
        transition-timing-function: ease-out;
      }

      @media (hover: hover) {
        .nav-link:hover {
          background: var(--surface-raised-hover);
          color: var(--text-main);
        }
      }

      .nav-link.is-active {
        background: var(--accent-gradient);
        color: #ffffff;
        box-shadow: var(--shadow-accent);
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
