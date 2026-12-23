import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../../../shared/components/icon.component';
import { LineChipComponent } from '../../../shared/components/line-chip.component';
import { ServiceRow } from '../network-directory.facade';

/** Expandable card describing one service: directions, schedule and stops as a line diagram. */
@Component({
  selector: 'app-service-row',
  imports: [IconComponent, LineChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="group rounded-2xl bg-white ring-1 ring-slate-300 open:ring-2 open:ring-brand-700">
      <summary class="flex items-center gap-3 rounded-2xl p-4">
        <app-line-chip [code]="row().code" [color]="row().color" />
        <span class="min-w-0 flex-1">
          <span class="block font-semibold">{{ row().name }}</span>
          <span class="block text-sm text-slate-600">{{ row().directions[0].label }}</span>
          <span class="mt-0.5 block text-sm font-semibold" [class]="row().runningNow ? 'text-emerald-800' : 'text-slate-600'">
            {{ row().runningNow ? 'Funciona ahora' : 'Fuera de horario' }}
          </span>
        </span>
        <app-icon name="chevron" class="text-slate-500 transition-transform group-open:rotate-180" />
      </summary>
      <div class="border-t border-slate-200 p-4">
        @if (row().extendsName) {
          <p class="mb-3 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-900">Es una extensión de {{ row().extendsName }}.</p>
        }
        @for (note of row().notes; track note) {
          <p class="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{{ note }}</p>
        }
        <div class="grid gap-6 sm:grid-cols-2">
          @for (d of row().directions; track d.label) {
            <section>
              <h3 class="font-semibold">{{ d.label }}</h3>
              <p class="text-sm font-semibold" [class]="d.runningNow ? 'text-emerald-800' : 'text-slate-600'">{{ d.runningNow ? 'Funciona ahora' : 'Fuera de horario' }}</p>
              <ul class="mt-1 text-sm text-slate-700">
                @for (s of d.schedule; track s) { <li>{{ s }}</li> }
              </ul>
              <ol class="mt-3" [attr.aria-label]="'Paradas ' + d.label">
                @for (stop of d.stopNames; track $index) {
                  <li class="relative py-1 pl-7">
                    <span class="absolute left-[5px] w-1.5" [style.background-color]="row().color" aria-hidden="true"
                          [class]="($first ? 'top-1/2 ' : 'top-0 ') + ($last ? 'bottom-1/2' : 'bottom-0')"></span>
                    <span class="absolute left-0 top-1/2 size-4 -translate-y-1/2 rounded-full border-[3px] bg-white" [style.border-color]="row().color" aria-hidden="true"></span>
                    <span [class.font-semibold]="$first || $last">{{ stop }}</span>
                  </li>
                }
              </ol>
            </section>
          }
        </div>
        <a [href]="row().sourceUrl" target="_blank" rel="noopener" class="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
          Ver en la web de la ATU <app-icon name="external" [size]="16" />
        </a>
      </div>
    </details>
  `,
})
export class ServiceRowComponent {
  readonly row = input.required<ServiceRow>();
}
