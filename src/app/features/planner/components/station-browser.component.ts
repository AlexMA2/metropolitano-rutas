import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { STATION_GROUPS } from '../../../core/data/station-groups.constant';
import { feederStopId } from '../../../core/helpers/network.helper';
import { TransitNetworkFacade } from '../../../core/transit-network.facade';
import { IconComponent } from '../../../shared/components/icon.component';
import { StopTarget } from '../planner.model';

type BrowserTab = 'stations' | 'feeders';

/** Pick a stop from a list ordered like the line itself: the map's equivalent for people who prefer names. */
@Component({
  selector: 'app-station-browser',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog (close)="closed.emit()" aria-labelledby="browser-title"
            class="m-0 h-dvh max-h-none w-full max-w-none bg-white p-0 text-slate-900 backdrop:bg-slate-900/60 sm:m-auto sm:h-[min(46rem,90dvh)] sm:max-w-xl sm:rounded-2xl">
      <div class="flex h-full flex-col">
        <header class="border-b border-slate-200 px-4 pb-3 pt-2">
          <div class="flex items-center justify-between">
            <h2 id="browser-title" class="text-lg font-bold">{{ target() === 'origin' ? '¿De dónde sales?' : '¿A dónde vas?' }}</h2>
            <button type="button" (click)="dialog.close()" aria-label="Cerrar lista"
                    class="-mr-2 grid size-11 place-items-center rounded-full text-slate-600 hover:bg-slate-100"><app-icon name="close" /></button>
          </div>
          <div class="mt-1 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            @for (t of tabs; track t.id) {
              <button type="button" [attr.aria-pressed]="tab() === t.id" (click)="tab.set(t.id)"
                      class="min-h-11 rounded-lg px-2 text-sm font-semibold"
                      [class]="tab() === t.id ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-700'">{{ t.label }}</button>
            }
          </div>
        </header>

        <div class="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
          @if (tab() === 'stations') {
            <p class="pt-3 text-sm text-slate-600">De norte a sur, en el orden en que pasa el bus.</p>
            @for (group of groups; track group.id) {
              <section [attr.aria-labelledby]="'g-' + group.id">
                <h3 [id]="'g-' + group.id" class="sticky top-0 z-10 bg-white pb-1 pt-4 font-bold">{{ group.name }}</h3>
                <ul>
                  @for (s of group.stations; track s.id) {
                    <li class="relative pl-7 before:absolute before:bottom-0 before:left-2 before:top-0 before:w-1.5 before:bg-brand-700">
                      <span class="absolute left-[3px] top-1/2 size-4 -translate-y-1/2 rounded-full border-[3px] border-brand-700 bg-white" aria-hidden="true"></span>
                      <button type="button" [disabled]="s.id === otherId()" (click)="pick(s.id)"
                              class="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left enabled:hover:bg-brand-50 disabled:text-slate-500">
                        <span class="font-medium">{{ s.name }}</span>
                        <span class="shrink-0 text-sm text-slate-600">{{ s.id === otherId() ? otherLabel() : s.district }}</span>
                      </button>
                    </li>
                  }
                </ul>
              </section>
            }
          } @else {
            <p class="pt-3 text-sm text-slate-600">Buses que te llevan de tu barrio a una estación. Abre el tuyo para ver sus paraderos.</p>
            <ul class="mt-2 divide-y divide-slate-200">
              @for (f of feeders; track f.id) {
                <li>
                  <details class="group">
                    <summary class="flex min-h-14 items-center justify-between gap-3 py-2">
                      <span><span class="block font-semibold">{{ f.name }}</span><span class="block text-sm text-slate-600">Conecta con {{ f.terminal }}</span></span>
                      <app-icon name="chevron" class="text-slate-500 transition-transform group-open:rotate-180" />
                    </summary>
                    <ul class="mb-3 ml-2 border-l-[6px] border-feeder pl-2">
                      @for (stop of f.stops; track stop.id) {
                        <li>
                          <button type="button" [disabled]="stop.id === otherId()" (click)="pick(stop.id)"
                                  class="min-h-11 w-full rounded-lg px-3 text-left enabled:hover:bg-brand-50 disabled:text-slate-500">
                            {{ stop.name }}@if (stop.id === otherId()) { ({{ otherLabel() }}) }
                          </button>
                        </li>
                      }
                    </ul>
                  </details>
                </li>
              }
            </ul>
          }
        </div>
      </div>
    </dialog>
  `,
})
export class StationBrowserComponent {
  readonly target = input.required<StopTarget>();
  /** The other end of the trip, which can't be picked twice. */
  readonly otherId = input<string | null>(null);
  readonly picked = output<string>();
  readonly closed = output<void>();

  private readonly transit = inject(TransitNetworkFacade);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly tab = signal<BrowserTab>('stations');
  protected readonly tabs: readonly { readonly id: BrowserTab; readonly label: string }[] = [
    { id: 'stations', label: 'Estaciones' },
    { id: 'feeders', label: 'Alimentadores' },
  ];
  protected readonly otherLabel = computed(() => (this.target() === 'origin' ? 'Es tu destino' : 'Sales de aquí'));

  protected readonly groups = STATION_GROUPS.map((group) => ({
    ...group,
    stations: group.stationIds.flatMap((id) => this.transit.station(id) ?? []),
  }));

  protected readonly feeders = this.transit
    .feeders()
    .map((f) => {
      const names = new Map([...f.outbound, ...f.inbound].map((name) => [feederStopId(f.id, name), name]));
      return { id: f.id, name: f.name, terminal: this.transit.stopName(f.terminalId), stops: [...names].map(([id, name]) => ({ id, name })) };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  private readonly openOnRender = afterNextRender(() => this.dialog().nativeElement.showModal());

  protected pick(id: string): void {
    this.picked.emit(id);
    this.dialog().nativeElement.close();
  }
}
