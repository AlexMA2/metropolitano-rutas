import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BUS_LEVEL_LABELS, QUEUE_LEVEL_LABELS } from '../../../core/data/crowding.constant';
import { BusCrowdLevel, StationQueueLevel } from '../../../core/models/crowding.model';
import { IconComponent } from '../../../shared/components/icon.component';

type Tone = 'calm' | 'ok' | 'busy' | 'bad';

const BUS_TONE: Readonly<Record<BusCrowdLevel, Tone>> = { 'almost-empty': 'calm', seated: 'ok', standing: 'busy', crowded: 'bad' };
const QUEUE_TONE: Readonly<Record<StationQueueLevel, Tone>> = { 'almost-empty': 'calm', quick: 'ok', slow: 'bad' };

/** Small pill showing an estimated bus or queue crowding level. */
@Component({
  selector: 'app-crowding-badge',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium"
          [class.bg-emerald-50]="tone() === 'calm'" [class.text-emerald-800]="tone() === 'calm'"
          [class.bg-sky-50]="tone() === 'ok'" [class.text-sky-800]="tone() === 'ok'"
          [class.bg-amber-50]="tone() === 'busy'" [class.text-amber-900]="tone() === 'busy'"
          [class.bg-red-50]="tone() === 'bad'" [class.text-red-800]="tone() === 'bad'"
          [attr.title]="title()">
      <app-icon [name]="kind() === 'bus' ? 'bus' : 'person'" [size]="16" />
      <span class="sr-only">{{ kind() === 'bus' ? 'Bus (estimado):' : 'Cola en la estación (estimado):' }}</span>
      {{ label() }}@if (extraMin() > 0) { <span>+{{ extraMin() }} min</span> }
    </span>
  `,
})
export class CrowdingBadgeComponent {
  readonly kind = input.required<'bus' | 'queue'>();
  readonly level = input.required<BusCrowdLevel | StationQueueLevel>();
  /** Extra minutes of queue (only shown for slow queues). */
  readonly extraMin = input(0);

  protected readonly label = computed(() =>
    this.kind() === 'bus' ? BUS_LEVEL_LABELS[this.level() as BusCrowdLevel] : QUEUE_LEVEL_LABELS[this.level() as StationQueueLevel],
  );
  protected readonly tone = computed<Tone>(() =>
    this.kind() === 'bus' ? BUS_TONE[this.level() as BusCrowdLevel] : QUEUE_TONE[this.level() as StationQueueLevel],
  );
  protected readonly title = computed(() =>
    this.kind() === 'bus'
      ? 'Qué tan lleno va el bus en el tramo más cargado (estimado)'
      : 'Cola al subir: rápida si todos suben al primer bus, lenta si llegan llenos (estimado)',
  );
}
