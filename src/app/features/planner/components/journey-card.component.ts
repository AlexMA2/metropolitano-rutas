import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { JourneyHighlights, journeyTags } from '../../../core/helpers/journey-planner.helper';
import { JourneyCrowding } from '../../../core/models/crowding.model';
import { Journey } from '../../../core/models/transit.model';
import { IconComponent } from '../../../shared/components/icon.component';
import { LineChipComponent } from '../../../shared/components/line-chip.component';
import { ClockPipe, DurationPipe, SolesPipe } from '../../../shared/pipes/time.pipes';
import { CrowdingBadgeComponent } from './crowding-badge.component';

/** One journey option. The active one unfolds the projected content (its steps) right below the summary. */
@Component({
  selector: 'app-journey-card',
  imports: [ClockPipe, DurationPipe, SolesPipe, CrowdingBadgeComponent, IconComponent, LineChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="overflow-hidden rounded-2xl bg-white ring-inset"
             [class]="active() ? 'ring-2 ring-brand-700' : 'ring-1 ring-slate-300 hover:ring-brand-600'">
      <button type="button" (click)="selected.emit(journey().signature)" [attr.aria-expanded]="active()"
              class="block w-full rounded-2xl p-4 text-left -outline-offset-4">
        @if (tags().length) {
          <span class="mb-1 block text-sm font-semibold text-emerald-800">{{ tags().join(' · ') }}</span>
        }
        <span class="flex items-baseline justify-between gap-3">
          <span class="text-2xl font-bold">{{ journey().durationMin | duration }}</span>
          <span class="font-semibold"><span class="sr-only">Tarifa: </span>{{ fare() | soles }}</span>
        </span>
        <span class="mt-0.5 block text-slate-700">
          Sales {{ journey().departAt | clock }}, llegas {{ journey().arriveAt | clock }}
        </span>

        <span class="mt-3 flex flex-wrap items-center gap-2">
          @for (leg of journey().legs; track $index; let last = $last) {
            <app-line-chip [code]="leg.code" [color]="leg.color" />
            @if (!last) { <app-icon name="transfer" [size]="18" class="text-slate-500" /> }
          }
          <span class="text-sm text-slate-700">{{ transferText() }}</span>
        </span>

        @if (crowding(); as c) {
          @if (c.worstBus || c.worstQueue) {
            <span class="mt-3 flex flex-wrap gap-2">
              @if (c.worstQueue) { <app-crowding-badge kind="queue" [level]="c.worstQueue" [extraMin]="roundedExtra()" /> }
              @if (c.worstBus) { <app-crowding-badge kind="bus" [level]="c.worstBus" /> }
            </span>
          }
        }

        @if (journey().legs[0].waitsForServiceStart) {
          <span class="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
            <app-icon name="clock" [size]="18" /> Aún no hay servicio. El primer bus pasa a las {{ journey().legs[0].boardAt | clock }}.
          </span>
        }
        @if (!active()) {
          <span class="mt-3 flex items-center gap-1 text-sm font-semibold text-brand-700">Ver los pasos <app-icon name="chevron" [size]="18" /></span>
        }
      </button>
      @if (active()) {
        <div class="border-t border-slate-200 p-4"><ng-content /></div>
      }
    </article>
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
  protected readonly tags = computed(() => journeyTags(this.journey().signature, this.highlights()));
  protected readonly transferText = computed(() => {
    const n = this.journey().transfers;
    return n === 0 ? 'Directo, un solo bus' : n === 1 ? 'Cambias de bus 1 vez' : `Cambias de bus ${n} veces`;
  });
}
