import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { STATION_GROUPS } from '../../core/data/station-groups.constant';
import { createDayContext } from '../../core/helpers/calendar.helper';
import { normalizeText } from '../../core/helpers/geo.helper';
import { describeWindow, isRunningAt } from '../../core/helpers/schedule.helper';
import { FeederRoute, FeederZone, ServiceWindow } from '../../core/models/transit.model';
import { TransitNetworkFacade } from '../../core/transit-network.facade';

export type DirectoryTab = 'troncales' | 'alimentadores' | 'estaciones';

export interface DirectionRow {
  readonly label: string;
  readonly stopNames: readonly string[];
  readonly schedule: readonly string[];
  readonly runningNow: boolean;
}

export interface ServiceRow {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly color: string;
  readonly kind: string;
  readonly runningNow: boolean;
  readonly directions: readonly DirectionRow[];
  readonly notes: readonly string[];
  readonly sourceUrl: string;
  readonly extendsName?: string;
}

export interface FeederGroup {
  readonly zone: FeederZone;
  readonly terminalName: string;
  readonly rows: readonly ServiceRow[];
}

export interface StationRow {
  readonly id: string;
  readonly name: string;
  readonly district: string;
  readonly services: readonly string[];
  readonly feeders: readonly string[];
  readonly connections: readonly string[];
  readonly bikeParking: boolean;
}

/** State for the network directory ("diccionario" of every route, stop and schedule). */
@Injectable()
export class NetworkDirectoryFacade {
  private readonly transit = inject(TransitNetworkFacade);

  readonly tab = signal<DirectoryTab>('troncales');
  readonly query = signal('');
  readonly onlyRunning = signal(false);
  private readonly now = signal(new Date());

  private readonly clock = (() => {
    const timer = setInterval(() => this.now.set(new Date()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    return timer;
  })();

  private readonly running = computed(() => {
    const now = this.now();
    const ctx = createDayContext(now, true);
    const minute = now.getHours() * 60 + now.getMinutes();
    return (windows: readonly ServiceWindow[]): boolean => isRunningAt(windows, minute, ctx);
  });

  readonly serviceRows = computed<readonly ServiceRow[]>(() => {
    const running = this.running();
    const names = (ids: readonly string[]): string[] => ids.map((id) => this.transit.stopName(id));
    return this.transit.services().map((s) => {
      const directions = s.directions.map<DirectionRow>((d) => ({
        label: `${this.transit.stopName(d.stops[0])} → ${this.transit.stopName(d.stops[d.stops.length - 1])}`,
        stopNames: names(d.stops),
        schedule: d.windows.map(describeWindow),
        runningNow: running(d.windows),
      }));
      return {
        id: s.id,
        code: s.code,
        name: s.name,
        color: s.color,
        kind: s.kind,
        runningNow: directions.some((d) => d.runningNow),
        directions,
        notes: s.notes ?? [],
        sourceUrl: s.sourceUrl,
        extendsName: s.extendsServiceId ? this.transit.services().find((x) => x.id === s.extendsServiceId)?.name : undefined,
      };
    });
  });

  readonly filteredServices = computed(() => this.applyFilters(this.serviceRows()));

  readonly feederGroups = computed<readonly FeederGroup[]>(() => {
    const running = this.running();
    const rows = this.applyFilters(this.transit.feeders().map((f) => this.feederRow(f, running)));
    const zones = new Map<FeederZone, ServiceRow[]>();
    for (const feeder of this.transit.feeders()) {
      const row = rows.find((r) => r.id === feeder.id);
      if (row) zones.set(feeder.zone, [...(zones.get(feeder.zone) ?? []), row]);
    }
    return [...zones.entries()].map(([zone, list]) => ({
      zone,
      terminalName: this.transit.stopName(this.transit.feeders().find((f) => f.zone === zone)?.terminalId ?? ''),
      rows: list,
    }));
  });

  readonly stationRows = computed<readonly StationRow[]>(() => {
    const q = normalizeText(this.query());
    return this.transit
      .stations()
      .map((s) => ({
        id: s.id,
        name: s.name,
        district: s.district,
        services: this.transit.servicesAtStation(s.id),
        feeders: this.transit.feedersAtStation(s.id),
        connections: s.connections ?? [],
        bikeParking: !!s.bikeParking,
      }))
      .filter((row) => !q || normalizeText(`${row.name} ${row.district} ${row.services.join(' ')} ${row.feeders.join(' ')}`).includes(q));
  });

  /** Matching stations by area, in line order. */
  readonly stationGroups = computed(() => {
    const rows = new Map(this.stationRows().map((row) => [row.id, row]));
    return STATION_GROUPS.map((group) => ({ ...group, rows: group.stationIds.flatMap((id) => rows.get(id) ?? []) })).filter((g) => g.rows.length);
  });

  readonly counts = computed(() => ({
    troncales: this.filteredServices().length,
    alimentadores: this.feederGroups().reduce((n, g) => n + g.rows.length, 0),
    estaciones: this.stationRows().length,
  }));

  readonly unavailable = computed(() => [
    ...this.transit.unavailableServices().map((u) => `${u.code}: ${u.reason}`),
    ...this.transit.unavailableFeeders().map((u) => `${u.name}: ${u.reason}`),
  ]);

  private feederRow(f: FeederRoute, running: (w: readonly ServiceWindow[]) => boolean): ServiceRow {
    const terminal = this.transit.stopName(f.terminalId);
    const last = f.outbound[f.outbound.length - 1];
    const first = f.inbound[0];
    const directions: DirectionRow[] = [
      { label: `${terminal} → ${last}`, stopNames: [terminal, ...f.outbound], schedule: f.outboundWindows.map(describeWindow), runningNow: running(f.outboundWindows) },
      { label: `${first} → ${terminal}`, stopNames: [...f.inbound, terminal], schedule: f.inboundWindows.map(describeWindow), runningNow: running(f.inboundWindows) },
    ];
    return {
      id: f.id,
      code: f.code,
      name: f.name,
      color: '#f5a800',
      kind: 'alimentador',
      runningNow: directions.some((d) => d.runningNow),
      directions,
      notes: [...(f.notes ?? []), ...(f.scheduleEstimated ? ['Horario estimado.'] : [])],
      sourceUrl: f.sourceUrl,
    };
  }

  private applyFilters(rows: readonly ServiceRow[]): ServiceRow[] {
    const q = normalizeText(this.query());
    const onlyRunning = this.onlyRunning();
    return rows.filter((row) => {
      if (onlyRunning && !row.runningNow) return false;
      if (!q) return true;
      const haystack = normalizeText(`${row.code} ${row.name} ${row.directions.flatMap((d) => d.stopNames).join(' ')}`);
      return q.split(/\s+/).every((t) => haystack.includes(t));
    });
  }
}
