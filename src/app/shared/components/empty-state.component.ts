import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center" role="status">
      <p class="text-3xl" aria-hidden="true">{{ icon() }}</p>
      <p class="mt-2 font-semibold text-slate-800">{{ title() }}</p>
      @if (message()) {
        <p class="mt-1 text-sm text-slate-600">{{ message() }}</p>
      }
      <ng-content />
    </div>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly message = input<string>('');
  readonly icon = input<string>('🚌');
}
