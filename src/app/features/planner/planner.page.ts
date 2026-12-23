import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { FareProfile } from '../../core/data/fares.constant';
import { JourneySort, NetworkStop } from '../../core/models/transit.model';
import { TransitNetworkFacade } from '../../core/transit-network.facade';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';
import { ClockPipe, StopNamePipe } from '../../shared/pipes/time.pipes';
import { JourneyCardComponent } from './components/journey-card.component';
import { JourneyCopyButtonComponent } from './components/journey-copy-button.component';
import { JourneyDetailComponent } from './components/journey-detail.component';
import { MapPanelComponent } from './components/map-panel.component';
import { StationBrowserComponent } from './components/station-browser.component';
import { StopPickerComponent } from './components/stop-picker.component';
import { MapPanelFacade } from './map-panel.facade';
import { PlannerFacade } from './planner.facade';
import { DepartureMode, StopTarget } from './planner.model';

@Component({
  selector: 'app-planner-page',
  imports: [
    NgTemplateOutlet, StopPickerComponent, StationBrowserComponent, MapPanelComponent, JourneyCardComponent,
    JourneyCopyButtonComponent, JourneyDetailComponent, EmptyStateComponent, IconComponent, ClockPipe, StopNamePipe,
  ],
  providers: [PlannerFacade, MapPanelFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './planner.page.html',
})
export class PlannerPage {
  protected readonly facade = inject(PlannerFacade);
  protected readonly panel = inject(MapPanelFacade);
  private readonly transit = inject(TransitNetworkFacade);

  /** End of the trip being chosen in the station list, if it is open. */
  protected readonly browsing = signal<StopTarget | null>(null);

  protected readonly departureModes: readonly { readonly value: DepartureMode; readonly label: string }[] = [
    { value: 'now', label: 'Ahora' },
    { value: 'custom', label: 'Otra fecha u hora' },
  ];

  private readonly mapBack = viewChild<ElementRef<HTMLButtonElement>>('mapBack');
  private readonly focusOverlay = effect(() => this.mapBack()?.nativeElement.focus());

  protected readonly search = (query: string): NetworkStop[] => this.transit.searchStops(query);

  protected readonly sortOptions: readonly { readonly value: JourneySort; readonly label: string }[] = [
    { value: 'recommended', label: 'Recomendadas' },
    { value: 'fastest', label: 'Más rápidas' },
    { value: 'fewest-buses', label: 'Menos buses' },
    { value: 'fewest-stops', label: 'Menos paradas' },
    { value: 'least-crowded', label: 'Menos llenas' },
  ];

  protected onBrowsed(target: StopTarget, stopId: string): void {
    this.facade.setStop(target, stopId);
    this.focusTitle();
  }

  protected closeMap(): void {
    this.panel.hide();
    this.focusTitle();
  }

  /** The button that opened the list or map may be gone, so keyboard focus returns to the form. */
  private focusTitle(): void {
    setTimeout(() => document.getElementById('planner-title')?.focus());
  }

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
