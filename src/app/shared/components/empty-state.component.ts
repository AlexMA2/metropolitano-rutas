import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent, IconName } from './icon.component';

@Component({
  selector: 'app-empty-state',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center" role="status">
      <app-icon [name]="icon()" [size]="32" class="text-slate-500" />
      <p class="mt-2 text-lg font-semibold text-slate-900">{{ title() }}</p>
      @if (message()) {
        <p class="mx-auto mt-1 max-w-prose text-slate-600">{{ message() }}</p>
      }
      <ng-content />
    </div>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly message = input<string>('');
  readonly icon = input<IconName>('bus');
}
