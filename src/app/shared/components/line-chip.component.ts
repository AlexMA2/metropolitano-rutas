import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { readableTextOn } from '../helpers/color.helper';

/** Service code on its line color, as painted on the bus sign. */
@Component({
  selector: 'app-line-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-grid h-8 min-w-10 place-items-center rounded-lg px-2 text-sm font-bold" [style.background-color]="color()"
          [style.color]="textColor()">{{ code() }}</span>
  `,
})
export class LineChipComponent {
  readonly code = input.required<string>();
  readonly color = input.required<string>();
  protected readonly textColor = computed(() => readableTextOn(this.color()));
}
