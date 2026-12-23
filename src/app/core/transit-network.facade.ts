import { Injectable, signal } from '@angular/core';
import { FEEDERS, UNAVAILABLE_FEEDERS } from './data/feeders.constant';
import { STATIONS, TRUNK_SEGMENTS } from './data/stations.constant';
import { TRUNK_SERVICES, UNAVAILABLE_SERVICES } from './data/trunk-services.constant';
import { nearest, normalizeText } from './helpers/geo.helper';
import { createCrowdingModel } from './helpers/crowding.helper';
import { buildNetwork } from './helpers/network.helper';
import { NetworkStop, Station, TransitNetwork } from './models/transit.model';

export interface StopMatch {
  readonly stop: NetworkStop;
  readonly score: number;
}

/** Owns the static Metropolitano network and stop lookups. */
@Injectable({ providedIn: 'root' })
export class TransitNetworkFacade {
  readonly stations = signal(STATIONS).asReadonly();
  readonly services = signal(TRUNK_SERVICES).asReadonly();
  readonly feeders = signal(FEEDERS).asReadonly();
  readonly unavailableServices = signal(UNAVAILABLE_SERVICES).asReadonly();
  readonly unavailableFeeders = signal(UNAVAILABLE_FEEDERS).asReadonly();

  readonly network: TransitNetwork = buildNetwork(STATIONS, TRUNK_SEGMENTS, TRUNK_SERVICES, FEEDERS);

  /** Estimated bus and queue crowding by service, station, hour and day type (a model, not ATU data). */
  readonly crowding = createCrowdingModel(this.network);

  /** Stations first, then feeder stops, alphabetically. */
  readonly allStops: readonly NetworkStop[] = [...this.network.stops.values()].sort(
    (a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label, 'es') : a.kind === 'station' ? -1 : 1),
  );

  private readonly searchIndex = this.allStops.map((stop) => ({
    stop,
    text: normalizeText(`${stop.label} ${stop.district ?? ''}`),
    name: normalizeText(stop.name),
  }));

  stop(id: string | null | undefined): NetworkStop | undefined {
    return id ? this.network.stops.get(id) : undefined;
  }

  stopName(id: string): string {
    return this.network.stops.get(id)?.name ?? id;
  }

  station(id: string): Station | undefined {
    return STATIONS.find((s) => s.id === id);
  }

  /** Ranked stop search; an empty query lists every trunk station (the picker list scrolls). */
  searchStops(query: string, limit = 60): NetworkStop[] {
    const q = normalizeText(query);
    if (!q) return this.allStops.filter((s) => s.kind === 'station');
    const terms = q.split(/\s+/);
    const matches: StopMatch[] = [];
    for (const entry of this.searchIndex) {
      if (!terms.every((t) => entry.text.includes(t))) continue;
      let score = entry.stop.kind === 'station' ? 0 : 10;
      if (entry.name.startsWith(q)) score -= 5;
      if (entry.name === q) score -= 5;
      matches.push({ stop: entry.stop, score });
    }
    return matches
      .sort((a, b) => a.score - b.score || a.stop.label.localeCompare(b.stop.label, 'es'))
      .slice(0, limit)
      .map((m) => m.stop);
  }

  nearestStation(lat: number, lng: number): { readonly station: Station; readonly km: number } | null {
    const found = nearest({ lat, lng }, STATIONS);
    return found ? { station: found.item, km: found.km } : null;
  }

  /** Where a service's data came from (trunk `serviceId` or `feeder-<id>`). */
  sourceOf(serviceId: string): { readonly url: string; readonly scheduleEstimated?: boolean } | undefined {
    const trunk = TRUNK_SERVICES.find((s) => s.id === serviceId);
    if (trunk) return { url: trunk.sourceUrl };
    const feeder = FEEDERS.find((f) => `feeder-${f.id}` === serviceId);
    return feeder ? { url: feeder.sourceUrl, scheduleEstimated: feeder.scheduleEstimated } : undefined;
  }

  /** Trunk service codes that stop at a station. */
  servicesAtStation(stationId: string): string[] {
    const codes = new Set<string>();
    for (const p of this.network.patternsByStop.get(stationId) ?? []) {
      const pattern = this.network.patterns[p];
      if (pattern.kind !== 'alimentador') codes.add(pattern.code);
    }
    return [...codes];
  }

  feedersAtStation(stationId: string): string[] {
    return FEEDERS.filter((f) => f.terminalId === stationId).map((f) => f.name);
  }
}
