import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { JourneyHighlights, journeyTags } from '../../../core/helpers/journey-planner.helper';
import { CrowdingBadgeComponent } from './crowding-badge.component';
import { JourneyCopyButtonComponent } from './journey-copy-button.component';
import { JourneyCrowding } from '../../../core/models/crowding.model';
import { Journey } from '../../../core/models/transit.model';
import { ClockPipe, DurationPipe, SolesPipe, StopNamePipe } from '../../../shared/pipes/time.pipes';

/** Compact summary of one journey option. */
@Component({
  selector: 'app-journey-card',
  imports: [ClockPipe, DurationPipe, SolesPipe, StopNamePipe, JourneyCopyButtonComponent, CrowdingBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="group relative">
    <button type="button" (click)="selected.emit(journey().signature)" [attr.aria-pressed]="active()"
            class="w-full rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            [class.border-blue-700]="active()" [class.ring-1]="active()" [class.ring-blue-700]="active()"
            [class.border-slate-200]="!active()">
      @if (tags().length) {
        <div class="mb-2 flex flex-wrap gap-1.5">
          @for (tag of tags(); track tag) {
            <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">{{ tag }}</span>
          }
        </div>
      }
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-lg font-bold text-slate-900">
            {{ journey().departAt | clock }} <span class="text-slate-400" aria-hidden="true">→</span>
            <span class="sr-only">hasta</span> {{ journey().arriveAt | clock }}
          </p>
          <p class="text-sm text-slate-600">
            {{ journey().durationMin | duration }} ·
            {{ journey().transfers === 0 ? 'Directo' : journey().transfers + (journey().transfers === 1 ? ' transbordo' : ' transbordos') }} ·
            {{ journey().stopsRidden }} paradas
          </p>
        </div>
        <p class="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-sm font-semibold text-slate-800" aria-label="Tarifa">{{ fare() | soles }}</p>
      </div>

      <ol class="mt-3 flex flex-wrap items-center gap-1.5" aria-label="Buses">
        @for (leg of journey().legs; track $index; let last = $last) {
          <li class="flex items-center gap-1.5">
            <span class="rounded-md px-2 py-1 text-xs font-bold" [style.background-color]="leg.color"
                  [class.text-white]="leg.kind !== 'alimentador'" [class.text-slate-900]="leg.kind === 'alimentador'"
                  [attr.aria-label]="leg.name + ' desde ' + (leg.fromStopId | stopName)">{{ leg.code }}</span>
            @if (!last) {
              <span class="text-slate-400" aria-hidden="true">›</span>
            }
          </li>
        }
      </ol>

      @if (crowding(); as c) {
        @if (c.worstBus || c.worstQueue) {
          <div class="mt-2 flex flex-wrap gap-1.5" aria-label="Aforo estimado">
            @if (c.worstQueue) {
              <app-crowding-badge kind="queue" [level]="c.worstQueue" [extraMin]="roundedExtra()" />
            }
            @if (c.worstBus) {
              <app-crowding-badge kind="bus" [level]="c.worstBus" />
            }
          </div>
        }
      }

      @if (journey().legs[0].waitsForServiceStart) {
        <p class="mt-2 text-xs font-medium text-amber-800">
          ⏰ El servicio aún no opera: primer bus a las {{ journey().legs[0].boardAt | clock }}.
        </p>
      }
    </button>
    <app-journey-copy-button [journey]="journey()" class="absolute bottom-2 right-2" />
    </div>
  `,
})
export class JourneyCardComponent {
  readonly journey = input.required<Journey>();
  readonly highlights = input.required<JourneyHighlights>();
  readonly fare = input.required<number>();
  readonly active = input(false);
  readonly crowding = input<JourneyCrowding | null>(null);
  readonly selected = output<string>();

  protected readonly roundedExtra = computed(() => Math.round(this.crowding()?.extraWaitMin ?? 0));

  protected readonly tags = computed(() => {
    return journeyTags(this.journey().signature, this.highlights());
  });
}
