import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { TransitNetworkFacade } from '../../core/transit-network.facade';
import { PlannerFacade } from './planner.facade';
import { StopTarget } from './planner.model';

const PREFERENCE_KEY = 'metropath.map';
const DESKTOP_QUERY = '(min-width: 1024px)';

/**
 * State of the optional map. The map never owns trip data: it reads and writes PlannerFacade,
 * exactly like the text search and the station list, so everything works with the map closed.
 */
@Injectable()
export class MapPanelFacade {
  private readonly planner = inject(PlannerFacade);
  private readonly transit = inject(TransitNetworkFacade);

  private readonly media = typeof matchMedia === 'function' ? matchMedia(DESKTOP_QUERY) : null;
  readonly desktop = signal(this.media?.matches ?? false);
  /** Desktop: beside the list unless the user hid it. Phones: always start on the list. */
  readonly open = signal(this.desktop() && this.prefersMap());
  /** On phones the map covers the screen. */
  readonly overlay = computed(() => this.open() && !this.desktop());

  readonly focusedStationId = signal<string | null>(null);
  private readonly picking = signal<StopTarget | null>(null);

  /** Which end the next tapped station most likely is. */
  readonly nextTarget = computed<StopTarget>(() => this.picking() ?? (this.planner.originId() ? 'destination' : 'origin'));

  readonly focusedStation = computed(() => {
    const id = this.focusedStationId();
    const station = id ? this.transit.station(id) : undefined;
    return station && { station, services: this.transit.servicesAtStation(station.id), feeders: this.transit.feedersAtStation(station.id) };
  });

  readonly hint = computed(() => {
    if (this.planner.ready() && !this.picking()) return '';
    return this.nextTarget() === 'origin' ? 'Toca la estación de donde sales' : 'Toca la estación a donde vas';
  });

  private readonly watchViewport = (() => {
    const media = this.media;
    if (!media) return;
    const onChange = (event: MediaQueryListEvent): void => {
      this.desktop.set(event.matches);
      this.open.set(event.matches && this.prefersMap());
    };
    media.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() => media.removeEventListener('change', onChange));
  })();

  show(target: StopTarget | null = null): void {
    this.picking.set(target);
    this.open.set(true);
    this.remember('shown');
  }

  hide(): void {
    this.open.set(false);
    this.picking.set(null);
    this.focusedStationId.set(null);
    this.remember('hidden');
  }

  focus(stationId: string | null): void {
    this.focusedStationId.set(stationId);
  }

  /** Uses the station shown in the map card as origin or destination. */
  useFocusedAs(target: StopTarget): void {
    const id = this.focusedStationId();
    if (!id) return;
    const other: StopTarget = target === 'origin' ? 'destination' : 'origin';
    const otherId = other === 'origin' ? this.planner.originId() : this.planner.destinationId();
    if (otherId === id) this.planner.setStop(other, null);
    this.planner.setStop(target, id);
    this.focusedStationId.set(null);
    this.picking.set(null);
  }

  private prefersMap(): boolean {
    try {
      return localStorage.getItem(PREFERENCE_KEY) !== 'hidden';
    } catch {
      return true;
    }
  }

  /** Only desktop has a lasting preference; phones always open on the list. */
  private remember(value: 'shown' | 'hidden'): void {
    if (!this.desktop()) return;
    try {
      localStorage.setItem(PREFERENCE_KEY, value);
    } catch {
      /* storage unavailable (private mode) */
    }
  }
}
