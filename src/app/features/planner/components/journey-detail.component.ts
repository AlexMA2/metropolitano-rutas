import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TRANSFER_MIN } from '../../../core/data/fares.constant';
import { JourneyCrowding } from '../../../core/models/crowding.model';
import { CrowdingBadgeComponent } from './crowding-badge.component';
import { Journey } from '../../../core/models/transit.model';
import { ClockPipe, DurationPipe, StopNamePipe } from '../../../shared/pipes/time.pipes';

/** Step-by-step timeline of a journey. */
@Component({
  selector: 'app-journey-detail',
  imports: [ClockPipe, DurationPipe, StopNamePipe, CrowdingBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="relative" aria-label="Pasos del viaje">
      @for (leg of journey().legs; track $index; let first = $first; let i = $index) {
        @if (!first) {
          <li class="my-3 ml-4 flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
            <span aria-hidden="true">🔁</span>
            Transbordo en <strong>{{ leg.fromStopId | stopName }}</strong> · sin pagar de nuevo · ~{{ transferMin }} min
          </li>
        }
        <li class="border-l-4 pb-1 pl-4" [style.border-color]="leg.color">
          <p class="flex items-baseline justify-between gap-2">
            <span class="font-semibold text-slate-900">{{ leg.fromStopId | stopName }}</span>
            <span class="text-sm tabular-nums text-slate-600">{{ leg.boardAt | clock }}</span>
          </p>
          <div class="my-2 flex flex-wrap items-center gap-2">
            <span class="rounded-md px-2 py-1 text-xs font-bold" [style.background-color]="leg.color"
                  [class.text-white]="leg.kind !== 'alimentador'" [class.text-slate-900]="leg.kind === 'alimentador'">{{ leg.code }}</span>
            <span class="text-sm text-slate-800">{{ leg.name }}</span>
            <span class="text-xs text-slate-500">dirección {{ leg.headsignStopId | stopName }}</span>
          </div>
          <p class="text-xs text-slate-600">
            @if (leg.waitsForServiceStart) {
              Espera el primer bus del día ({{ leg.boardAt | clock }}) ·
            } @else {
              Espera estimada ~{{ leg.boardAt - leg.readyAt | duration }} ·
            }
            Viaje {{ leg.alightAt - leg.boardAt | duration }} · {{ leg.intermediateStopIds.length + 1 }} paradas
          </p>
          @if (crowding()?.legs?.[i]; as c) {
            <div class="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <p class="mb-1 flex flex-wrap items-center gap-1.5">
                <span class="font-semibold">Aforo estimado ({{ c.hour }}:00):</span>
                <app-crowding-badge kind="queue" [level]="c.queueLevel" [extraMin]="round(c.extraWaitMin)" />
                <app-crowding-badge kind="bus" [level]="c.busLevel" />
              </p>
              <p>
                @switch (c.queueLevel) {
                  @case ('slow') {
                    Los buses llegan casi llenos a {{ leg.fromStopId | stopName }}: sube poca gente en cada uno y dejarías pasar
                    ~{{ c.boarding.busesToBoard - 1 }} {{ c.boarding.busesToBoard === 2 ? 'bus' : 'buses' }}.
                  }
                  @case ('quick') { Hay cola, pero los buses llegan con espacio y avanza rápido. }
                  @default { Poca gente esperando. }
                }
                Probabilidad de ir sentado al subir: {{ round(c.boarding.seatChance * 100) }} %.
                @if (c.peak.stopId !== c.boarding.stopId) {
                  Tramo más lleno: después de {{ c.peak.stopId | stopName }} (~{{ round(c.peak.onBoardOnDeparture) }} pasajeros).
                }
              </p>
            </div>
          }
          @if (leg.intermediateStopIds.length) {
            <details class="mt-1 text-sm">
              <summary class="cursor-pointer text-blue-800 hover:underline">
                Paradas intermedias ({{ leg.intermediateStopIds.length }})
              </summary>
              <ul class="mt-1 list-inside list-disc text-slate-600">
                @for (stopId of leg.intermediateStopIds; track $index) {
                  <li>{{ stopId | stopName }}</li>
                }
              </ul>
            </details>
          }
          <p class="mt-2 flex items-baseline justify-between gap-2">
            <span class="font-semibold text-slate-900">Baja en {{ leg.toStopId | stopName }}</span>
            <span class="text-sm tabular-nums text-slate-600">{{ leg.alightAt | clock }}</span>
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
