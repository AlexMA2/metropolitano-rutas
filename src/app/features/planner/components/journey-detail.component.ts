import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TRANSFER_MIN } from '../../../core/data/fares.constant';
import { JourneyCrowding } from '../../../core/models/crowding.model';
import { Journey } from '../../../core/models/transit.model';
import { IconComponent } from '../../../shared/components/icon.component';
import { LineChipComponent } from '../../../shared/components/line-chip.component';
import { ClockPipe, DurationPipe, StopNamePipe } from '../../../shared/pipes/time.pipes';

/** The trip told as instructions. Complete on its own: nothing here depends on the map. */
@Component({
  selector: 'app-journey-detail',
  imports: [ClockPipe, DurationPipe, StopNamePipe, IconComponent, LineChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol aria-label="Pasos del viaje">
      @for (leg of journey().legs; track $index; let first = $first; let i = $index) {
        @if (!first) {
          <li class="my-3 flex items-start gap-3 rounded-xl bg-slate-100 px-3 py-3">
            <app-icon name="transfer" class="mt-0.5 text-slate-700" />
            <p><strong>Cambia de bus en {{ leg.fromStopId | stopName }}.</strong> No pagas de nuevo. Calcula unos {{ transferMin }} min.</p>
          </li>
        }
        <li class="relative pl-8">
          <span class="absolute bottom-3 left-[7px] top-3 w-1.5 rounded-full" [style.background-color]="leg.color" aria-hidden="true"></span>
          <p class="flex items-baseline justify-between gap-3">
            <span class="absolute left-0 top-1 size-5 rounded-full border-4 bg-white" [style.border-color]="leg.color" aria-hidden="true"></span>
            <strong class="text-base">{{ first ? 'Ve a' : 'Espera en' }} {{ leg.fromStopId | stopName }}</strong>
            <span class="shrink-0 tabular-nums text-slate-700">{{ leg.readyAt | clock }}</span>
          </p>

          <div class="mt-3 flex items-start gap-3">
            <app-line-chip [code]="leg.code" [color]="leg.color" />
            <div>
              <p>Sube al <strong>{{ leg.name }}</strong>, dirección <strong>{{ leg.headsignStopId | stopName }}</strong></p>
              <p class="text-sm text-slate-700">
                @if (leg.waitsForServiceStart) { Primer bus del día: {{ leg.boardAt | clock }} }
                @else { Esperas unos {{ leg.boardAt - leg.readyAt | duration }} }
              </p>
            </div>
          </div>

          @if (crowding()?.legs?.[i]; as c) {
            <p class="mt-2 text-sm text-slate-700">
              @switch (c.queueLevel) {
                @case ('slow') {
                  Los buses suelen llegar casi llenos: quizá dejes pasar {{ c.boarding.busesToBoard - 1 }}
                  {{ c.boarding.busesToBoard === 2 ? 'bus' : 'buses' }}.
                }
                @case ('quick') { Suele haber cola, pero avanza rápido. }
                @default { Suele haber poca gente esperando. }
              }
              Probabilidad de ir sentado: {{ round(c.boarding.seatChance * 100) }} %.
              @if (c.peak.stopId !== c.boarding.stopId) { Se llena más después de {{ c.peak.stopId | stopName }}. }
            </p>
          }

          @if (leg.intermediateStopIds.length) {
            <details class="group my-1">
              <summary class="inline-flex min-h-11 items-center gap-1 font-medium text-brand-700">
                Viaja {{ leg.alightAt - leg.boardAt | duration }} y pasa {{ leg.intermediateStopIds.length }}
                {{ leg.intermediateStopIds.length === 1 ? 'parada' : 'paradas' }}
                <app-icon name="chevron" [size]="18" class="transition-transform group-open:rotate-180" />
              </summary>
              <ol class="mb-2 space-y-1.5 text-slate-700">
                @for (stopId of leg.intermediateStopIds; track $index) {
                  <li class="relative">
                    <span class="absolute -left-[26px] top-2 size-2 rounded-full bg-white" aria-hidden="true"></span>{{ stopId | stopName }}
                  </li>
                }
              </ol>
            </details>
          } @else {
            <p class="my-3">Viaja {{ leg.alightAt - leg.boardAt | duration }}, es la siguiente parada</p>
          }

          <p class="relative flex items-baseline justify-between gap-3">
            <span class="absolute -left-8 top-1 size-5 rounded-full border-4 bg-white" [style.border-color]="leg.color" aria-hidden="true"></span>
            <strong class="text-base">Baja en {{ leg.toStopId | stopName }}</strong>
            <span class="shrink-0 tabular-nums text-slate-700">{{ leg.alightAt | clock }}</span>
          </p>
        </li>
      }
    </ol>
  `,
})
export class JourneyDetailComponent {
  readonly journey = input.required<Journey>();
  readonly crowding = input<JourneyCrowding | null>(null);
  protected readonly transferMin = TRANSFER_MIN;
  protected readonly round = Math.round;
}
