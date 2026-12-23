import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FareProfile } from '../../core/data/fares.constant';
import { JourneySort, NetworkStop } from '../../core/models/transit.model';
import { TransitNetworkFacade } from '../../core/transit-network.facade';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { ClockPipe, StopNamePipe } from '../../shared/pipes/time.pipes';
import { JourneyCardComponent } from './components/journey-card.component';
import { JourneyCopyButtonComponent } from './components/journey-copy-button.component';
import { JourneyDetailComponent } from './components/journey-detail.component';
import { StopPickerComponent } from './components/stop-picker.component';
import { PlannerFacade } from './planner.facade';

@Component({
  selector: 'app-planner-page',
  imports: [StopPickerComponent, JourneyCardComponent, JourneyCopyButtonComponent, JourneyDetailComponent, EmptyStateComponent, ClockPipe, StopNamePipe],
  providers: [PlannerFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './planner.page.html',
})
export class PlannerPage {
  protected readonly facade = inject(PlannerFacade);
  private readonly transit = inject(TransitNetworkFacade);

  protected readonly search = (query: string): NetworkStop[] => this.transit.searchStops(query);

  protected readonly sortOptions: readonly { readonly value: JourneySort; readonly label: string }[] = [
    { value: 'recommended', label: 'Recomendadas' },
    { value: 'fastest', label: 'Más rápidas' },
    { value: 'fewest-buses', label: 'Menos buses' },
    { value: 'fewest-stops', label: 'Menos paradas' },
    { value: 'least-crowded', label: 'Menos llenas' },
  ];

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected checkedOf(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected onSort(value: string): void {
    this.facade.sort.set(value as JourneySort);
  }

  protected onFareProfile(value: string): void {
    this.facade.fareProfile.set(value as FareProfile);
  }
}
