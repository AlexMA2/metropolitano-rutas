import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ServiceRow } from '../network-directory.facade';

/** Expandable card describing one service: directions, stops and schedule. */
@Component({
  selector: 'app-service-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="group rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 open:ring-blue-300">
      <summary class="flex cursor-pointer list-none items-center gap-3 p-4">
        <span class="min-w-12 rounded-lg px-2 py-1 text-center text-sm font-bold" [style.background-color]="row().color"
              [class.text-white]="row().kind !== 'alimentador'" [class.text-slate-900]="row().kind === 'alimentador'">{{ row().code }}</span>
        <span class="flex-1">
          <span class="block font-semibold text-slate-900">{{ row().name }}</span>
          <span class="block text-xs text-slate-600">{{ kindLabel() }} · {{ row().directions[0].label }}</span>
        </span>
        <span class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
              [class.bg-emerald-100]="row().runningNow" [class.text-emerald-800]="row().runningNow"
              [class.bg-slate-100]="!row().runningNow" [class.text-slate-600]="!row().runningNow">
          {{ row().runningNow ? 'En servicio' : 'Fuera de horario' }}
        </span>
        <span class="text-slate-400 transition group-open:rotate-180" aria-hidden="true">▾</span>
      </summary>
      <div class="space-y-4 border-t border-slate-100 p-4">
        @if (row().extendsName) {
          <p class="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">Extensión (escalonado) de: {{ row().extendsName }}</p>
        }
        @for (note of row().notes; track note) {
          <p class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{{ note }}</p>
        }
        @for (d of row().directions; track d.label) {
          <section>
            <h4 class="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
              {{ d.label }}
              @if (d.runningNow) {
                <span class="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] text-emerald-800">operando ahora</span>
              }
            </h4>
            <ul class="mt-1 text-xs text-slate-600">
              @for (s of d.schedule; track s) {
                <li>🕒 {{ s }}</li>
              }
            </ul>
            <ol class="mt-2 flex flex-wrap gap-1.5" [attr.aria-label]="'Paradas ' + d.label">
              @for (stop of d.stopNames; track $index) {
                <li class="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-800">{{ $index + 1 }}. {{ stop }}</li>
              }
            </ol>
          </section>
        }
        <a [href]="row().sourceUrl" target="_blank" rel="noopener" class="inline-block text-xs font-medium text-blue-800 hover:underline">
          Fuente oficial ATU ↗
        </a>
      </div>
    </details>
  `,
})
export class ServiceRowComponent {
  readonly row = input.required<ServiceRow>();
  readonly kindLabel = input.required<string>();
}
