import { Pipe, PipeTransform, inject } from '@angular/core';
import { formatClock, formatDuration } from '../../core/helpers/schedule.helper';
import { TransitNetworkFacade } from '../../core/transit-network.facade';

@Pipe({ name: 'clock' })
export class ClockPipe implements PipeTransform {
  transform(minutes: number): string {
    return formatClock(minutes);
  }
}

@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(minutes: number): string {
    return formatDuration(minutes);
  }
}

@Pipe({ name: 'stopName' })
export class StopNamePipe implements PipeTransform {
  private readonly network = inject(TransitNetworkFacade);

  transform(stopId: string): string {
    return this.network.stopName(stopId);
  }
}

@Pipe({ name: 'soles' })
export class SolesPipe implements PipeTransform {
  transform(amount: number): string {
    return `S/ ${amount.toFixed(2)}`;
  }
}
