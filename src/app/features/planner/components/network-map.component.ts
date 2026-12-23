import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import * as L from 'leaflet';
import { LatLng } from '../../../core/helpers/geo.helper';
import { NETWORK_SHAPES, ShapePoint, legShape } from '../../../core/helpers/route-shape.helper';
import { Journey, Station } from '../../../core/models/transit.model';
import { readableTextOn } from '../../../shared/helpers/color.helper';

const BRAND = '#0b3d91';
const MUTED = '#64748b';
const LABEL_ZOOM = 13;
/** Taps this close (px) to a station select it, so small dots are still easy to hit. */
const TAP_RADIUS = 30;

const toLine = (points: readonly ShapePoint[]): L.LatLngTuple[] => points.map(([lat, lng]) => [lat, lng]);

/**
 * Street map of the corridor. Purely visual input: every action it offers (choosing a stop,
 * reading the route) also exists in the search fields, the station list and the trip steps.
 */
@Component({
  selector: 'app-network-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  template: `<div #host class="network-map h-full" role="application"
                  aria-label="Mapa del Metropolitano. Usa las flechas para moverte y + o − para acercar. La lista de estaciones ofrece lo mismo sin mapa."></div>`,
})
export class NetworkMapComponent {
  readonly stations = input.required<readonly Station[]>();
  readonly originId = input<string | null>(null);
  readonly destinationId = input<string | null>(null);
  readonly journey = input<Journey | null>(null);
  readonly focusedId = input<string | null>(null);
  readonly userLocation = input<LatLng | null>(null);
  /** Station tapped, or null when tapping empty map. */
  readonly stationPicked = output<string | null>();
  /** The street background failed to load (offline or blocked); lines and stations still work. */
  readonly tilesFailed = output<void>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly map = signal<L.Map | null>(null);
  private readonly routeLayer = L.layerGroup();
  private readonly stationLayer = L.layerGroup();
  private readonly hoverTip = L.tooltip({ className: 'station-label', direction: 'right', offset: [10, 0] });
  private readonly animate = !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /** Changes only when a different trip is shown (journeys are recalculated every 30 s). */
  private readonly tripKey = computed(() => {
    const journey = this.journey();
    return journey ? `${this.originId()}|${this.destinationId()}|${journey.signature}` : '';
  });

  private readonly init = afterNextRender(() => {
    const element = this.host().nativeElement;
    const map = L.map(element, { zoomControl: false, minZoom: 10, maxZoom: 18, fadeAnimation: this.animate, zoomAnimation: this.animate });
    L.control.zoom({ position: 'topright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map);
    map.attributionControl.setPrefix(false);
    let failed = false;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    })
      .on('tileerror', () => {
        if (!failed) this.tilesFailed.emit();
        failed = true;
      })
      .addTo(map);
    this.routeLayer.addTo(map);
    this.stationLayer.addTo(map);

    const syncLabels = (): void => void element.classList.toggle('labels-off', map.getZoom() < LABEL_ZOOM);
    map.on('zoomend', syncLabels);
    map.on('click', (event) => this.stationPicked.emit(this.stationNear(map, event.containerPoint)?.id ?? null));
    map.on('mousemove', (event) => this.onHover(map, event.containerPoint));
    map.on('mouseout', () => this.hoverTip.remove());

    const resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    resize.observe(element);
    this.destroyRef.onDestroy(() => {
      resize.disconnect();
      map.remove();
    });

    map.fitBounds(this.networkBounds(), { animate: false });
    syncLabels();
    this.map.set(map);
  });

  private readonly draw = effect(() => {
    if (!this.map()) return;
    this.drawLines(this.journey());
    this.drawStations(this.journey());
  });

  private readonly fitTrip = effect(() => {
    if (this.map() && this.tripKey()) untracked(() => this.showTrip());
  });

  private readonly panToUser = effect(() => {
    const at = this.userLocation();
    if (at) this.map()?.panTo([at.lat, at.lng], { animate: this.animate });
  });

  showNetwork(): void {
    this.fit(this.networkBounds());
  }

  showTrip(): void {
    const points = this.journey()?.legs.flatMap((leg) => toLine(legShape(leg))) ?? [];
    if (points.length) this.fit(L.latLngBounds(points));
  }

  private fit(bounds: L.LatLngBounds): void {
    // Room for the hint above and the card below, which float over the map.
    this.map()?.fitBounds(bounds, { paddingTopLeft: [40, 80], paddingBottomRight: [90, 110], maxZoom: 15, animate: this.animate });
  }

  private networkBounds(): L.LatLngBounds {
    return L.latLngBounds(this.stations().map((s) => [s.lat, s.lng]));
  }

  private drawLines(journey: Journey | null): void {
    this.routeLayer.clearLayers();
    const line = (points: readonly ShapePoint[], color: string, weight: number): void => {
      if (points.length) L.polyline(toLine(points), { color, weight, interactive: false }).addTo(this.routeLayer);
    };
    for (const shape of NETWORK_SHAPES) line(shape, '#ffffff', 8);
    for (const shape of NETWORK_SHAPES) line(shape, journey ? MUTED : BRAND, journey ? 3 : 5);
    for (const leg of journey?.legs ?? []) {
      line(legShape(leg), '#ffffff', 13);
      line(legShape(leg), leg.color, 8);
    }
  }

  private drawStations(journey: Journey | null): void {
    this.stationLayer.clearLayers();
    const legs = journey?.legs ?? [];
    const stopsOnTrip = new Set(legs.flatMap((leg) => leg.intermediateStopIds));
    const transfers = new Set(legs.slice(1).map((leg) => leg.fromStopId));

    for (const station of this.stations()) {
      const role =
        station.id === this.originId() ? 'origin'
        : station.id === this.destinationId() ? 'destination'
        : transfers.has(station.id) ? 'transfer'
        : null;
      const focused = station.id === this.focusedId();
      if (role === 'origin' || role === 'destination') {
        this.addPin(station, role === 'origin' ? 'A' : 'B', role === 'origin' ? '#15803d' : '#b91c1c');
      } else {
        L.circleMarker([station.lat, station.lng], {
          radius: focused || role ? 9 : stopsOnTrip.has(station.id) || !journey ? 6 : 4,
          color: focused ? '#0f172a' : role || stopsOnTrip.has(station.id) ? '#0f172a' : journey ? MUTED : BRAND,
          weight: focused || role ? 4 : 2.5,
          fillColor: focused ? '#f5a800' : '#ffffff',
          fillOpacity: 1,
          interactive: false,
        }).addTo(this.stationLayer);
      }
      const key = !!role || focused;
      const text = role === 'transfer' ? `Cambia en ${station.name}` : station.name;
      L.tooltip([station.lat, station.lng], {
        permanent: true,
        direction: key ? 'auto' : 'right', // key labels flip sides instead of leaving the screen
        offset: [key ? 16 : 9, 0],
        opacity: 1,
        className: `station-label ${key ? 'station-label--key' : 'station-label--minor'}`,
        content: text,
      }).addTo(this.stationLayer);
    }

    const user = this.userLocation();
    if (user) {
      L.circleMarker([user.lat, user.lng], { radius: 8, color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1, interactive: false })
        .bindTooltip('Estás aquí', { permanent: true, direction: 'top', className: 'station-label', offset: [0, -8] })
        .addTo(this.stationLayer);
    }
  }

  private addPin(station: Station, letter: string, color: string): void {
    const html = `<span style="display:grid;place-items:center;width:30px;height:30px;border:3px solid #fff;border-radius:50%;background:${color};color:${readableTextOn(color)};font-weight:700;font-size:14px;box-shadow:0 1px 5px rgb(15 23 42/.45)">${letter}</span>`;
    L.marker([station.lat, station.lng], {
      icon: L.divIcon({ html, className: '', iconSize: [30, 30] }),
      interactive: false,
      keyboard: false,
    }).addTo(this.stationLayer);
  }

  private stationNear(map: L.Map, point: L.Point): Station | null {
    let best: { station: Station; px: number } | null = null;
    for (const station of this.stations()) {
      const px = map.latLngToContainerPoint([station.lat, station.lng]).distanceTo(point);
      if (px <= TAP_RADIUS && (!best || px < best.px)) best = { station, px };
    }
    return best?.station ?? null;
  }

  private onHover(map: L.Map, point: L.Point): void {
    const station = this.stationNear(map, point);
    map.getContainer().style.cursor = station ? 'pointer' : '';
    if (station && map.getZoom() < LABEL_ZOOM) this.hoverTip.setLatLng([station.lat, station.lng]).setContent(station.name).addTo(map);
    else this.hoverTip.remove();
  }
}
