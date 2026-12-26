import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-segmented-control',
  standalone: true,
  template: `
    <div class="segments" role="group" [attr.aria-label]="label() || null">
      @for (option of options(); track option) {
        <button
          type="button"
          class="segment"
          [class.is-active]="option === selected()"
          [attr.aria-pressed]="option === selected()"
          (click)="selectionChange.emit(option)"
        >
          {{ labels()[option] ?? option }}
        </button>
      }
    </div>
  `,
  styles: [
    `
      .segments {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 0.25rem;
        padding: 0.25rem;
        border-radius: var(--radius-pill);
        background: var(--color-bg-sunken);
      }

      .segment {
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

      .segment.is-active {
        background: var(--color-bg-active);
        color: var(--color-text-primary);
        box-shadow: var(--shadow-border);
      }

      @media (hover: hover) {
        .segment:not(.is-active):hover {
          color: var(--color-text-primary);
        }
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SegmentedControlComponent {
  readonly label = input('');
  readonly options = input.required<readonly string[]>();
  readonly labels = input<Record<string, string>>({});
  readonly selected = input.required<string>();
  readonly fullWidth = input(false);

  readonly selectionChange = output<string>();
}
