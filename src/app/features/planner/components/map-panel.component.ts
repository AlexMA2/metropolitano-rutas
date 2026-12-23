import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TransitNetworkFacade } from '../../../core/transit-network.facade';
import { IconComponent } from '../../../shared/components/icon.component';
import { LineChipComponent } from '../../../shared/components/line-chip.component';
import { DurationPipe } from '../../../shared/pipes/time.pipes';
import { MapPanelFacade } from '../map-panel.facade';
import { PlannerFacade } from '../planner.facade';
import { NetworkMapComponent } from './network-map.component';

/** Map plus what floats over it: hint, view buttons, station card and trip summary. */
@Component({
  selector: 'app-map-panel',
  imports: [NetworkMapComponent, IconComponent, LineChipComponent, DurationPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative isolate block h-full' },
  template: `
    <app-network-map #map class="relative z-0" [stations]="transit.stations()" [originId]="planner.originId()" [destinationId]="planner.destinationId()"
                     [journey]="planner.selectedJourney()" [focusedId]="panel.focusedStationId()" [userLocation]="planner.userLocation()"
                     (stationPicked)="panel.focus($event)" (tilesFailed)="noTiles.set(true)" />

    <div class="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-col items-start gap-2 pr-14">
      @if (panel.hint()) {
        <p class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg" role="status">{{ panel.hint() }}</p>
      }
      @if (noTiles()) {
        <p class="rounded-xl bg-white px-4 py-2.5 text-sm text-slate-800 shadow-lg" role="status">
          No se pudieron cargar las calles. Las estaciones y rutas sí funcionan.
        </p>
      }
    </div>

    <div class="absolute right-2.5 top-28 z-10 flex flex-col gap-2">
      <button type="button" class="map-btn" (click)="map.showNetwork()" aria-label="Ver toda la red" title="Ver toda la red"><app-icon name="expand" /></button>
      @if (planner.selectedJourney()) {
        <button type="button" class="map-btn" (click)="map.showTrip()" aria-label="Ver mi ruta" title="Ver mi ruta"><app-icon name="transfer" /></button>
      }
    </div>

    <div class="absolute inset-x-3 bottom-7 z-10 mx-auto max-w-md" aria-live="polite">
      @if (panel.focusedStation(); as f) {
        <section class="rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-200" [attr.aria-label]="'Estación ' + f.station.name">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h2 class="text-lg font-bold">{{ f.station.name }}</h2>
              <p class="text-sm text-slate-600">{{ f.station.district }}</p>
            </div>
            <button type="button" class="-mr-2 -mt-2 grid size-11 place-items-center rounded-full text-slate-600 hover:bg-slate-100"
                    (click)="panel.focus(null)" aria-label="Cerrar estación"><app-icon name="close" /></button>
          </div>
          <p class="mt-1 text-sm text-slate-700">Buses: {{ f.services.join(', ') }}</p>
          @if (f.feeders.length) {
            <p class="mt-1 text-sm text-slate-700">{{ f.feeders.length }} alimentadores salen de aquí</p>
          }
          <div class="mt-3 grid grid-cols-2 gap-2">
            <button type="button" class="btn" [class]="panel.nextTarget() === 'origin' ? 'btn-primary' : 'btn-secondary'"
                    (click)="panel.useFocusedAs('origin')">Salir de aquí</button>
            <button type="button" class="btn" [class]="panel.nextTarget() === 'destination' ? 'btn-primary' : 'btn-secondary'"
                    (click)="panel.useFocusedAs('destination')">Ir hasta aquí</button>
          </div>
        </section>
      } @else if (planner.selectedJourney() && (panel.overlay() || feederNotice())) {
        @let journey = planner.selectedJourney()!;
        <section class="rounded-2xl bg-white p-3 shadow-xl ring-1 ring-slate-200" aria-label="Ruta en el mapa">
          <div class="flex items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-1.5">
              <strong class="mr-1 text-lg">{{ journey.durationMin | duration }}</strong>
              @for (leg of journey.legs; track $index) { <app-line-chip [code]="leg.code" [color]="leg.color" /> }
            </div>
            @if (panel.overlay()) {
              <button type="button" class="btn btn-primary shrink-0" (click)="panel.hide()">Ver los pasos</button>
            }
          </div>
          @if (feederNotice()) {
            <p class="mt-2 text-sm text-slate-700">{{ feederNotice() }}</p>
          }
        </section>
      }
    </div>
  `,
  styles: `
    .map-btn {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border: 2px solid rgb(0 0 0 / 0.2);
      background-clip: padding-box;
      border-radius: 6px;
      background-color: #fff;
      color: #0f172a;
    }
    .map-btn:hover {
      background-color: #f4f4f4;
    }
  `,
})
export class MapPanelComponent {
  protected readonly planner = inject(PlannerFacade);
  protected readonly panel = inject(MapPanelFacade);
  protected readonly transit = inject(TransitNetworkFacade);
  protected readonly noTiles = signal(false);

  protected readonly feederNotice = computed(() =>
    this.planner.selectedJourney()?.usesFeeder ? 'El tramo en alimentador no aparece en el mapa. Sigue los pasos de la lista.' : '',
  );
}
