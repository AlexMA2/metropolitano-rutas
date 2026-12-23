import {
  FEEDER_HEADWAY_MIN,
  FEEDER_MIN_PER_STOP,
  ROAD_FACTOR,
  SKIPPED_STATION_PENALTY_MIN,
  TRUNK_DWELL_MIN,
  TRUNK_SPEED_KMH,
} from '../data/fares.constant';
import { FeederRoute, NetworkStop, Pattern, Station, TransitNetwork, TrunkService } from '../models/transit.model';
import { haversineKm, slugify } from './geo.helper';

export const feederStopId = (feederId: string, name: string): string => `f:${feederId}:${slugify(name)}`;

interface TrunkPath {
  readonly km: number;
  readonly hops: number;
}

/** Shortest busway distance (and number of station-to-station hops) between every pair of stations. */
export function buildTrunkDistances(
  stations: readonly Station[],
  segments: readonly (readonly [string, string])[],
): ReadonlyMap<string, ReadonlyMap<string, TrunkPath>> {
  const byId = new Map(stations.map((s) => [s.id, s]));
  const adjacency = new Map<string, { to: string; km: number }[]>();
  for (const [a, b] of segments) {
    const sa = byId.get(a);
    const sb = byId.get(b);
    if (!sa || !sb) throw new Error(`Unknown station in segment ${a}–${b}`);
    const km = haversineKm(sa, sb) * ROAD_FACTOR;
    adjacency.set(a, [...(adjacency.get(a) ?? []), { to: b, km }]);
    adjacency.set(b, [...(adjacency.get(b) ?? []), { to: a, km }]);
  }

  const result = new Map<string, Map<string, TrunkPath>>();
  for (const source of stations) {
    const best = new Map<string, TrunkPath>([[source.id, { km: 0, hops: 0 }]]);
    const queue: string[] = [source.id];
    // Small graph: a simple label-correcting search is enough.
    while (queue.length > 0) {
      const current = queue.shift() as string;
      const here = best.get(current) as TrunkPath;
      for (const edge of adjacency.get(current) ?? []) {
        const candidate = { km: here.km + edge.km, hops: here.hops + 1 };
        const known = best.get(edge.to);
        if (!known || candidate.km < known.km - 1e-9) {
          best.set(edge.to, candidate);
          queue.push(edge.to);
        }
      }
    }
    result.set(source.id, best);
  }
  return result;
}

/** Riding minutes from the first stop to each stop of a trunk direction. */
export function trunkCumulativeMinutes(
  stops: readonly string[],
  distances: ReadonlyMap<string, ReadonlyMap<string, TrunkPath>>,
): number[] {
  const cumulative = [0];
  for (let i = 1; i < stops.length; i++) {
    const path = distances.get(stops[i - 1])?.get(stops[i]);
    if (!path) throw new Error(`No busway path between ${stops[i - 1]} and ${stops[i]}`);
    const running = (path.km / TRUNK_SPEED_KMH) * 60;
    const skipped = Math.max(0, path.hops - 1) * SKIPPED_STATION_PENALTY_MIN;
    cumulative.push(cumulative[i - 1] + running + skipped + TRUNK_DWELL_MIN);
  }
  return cumulative;
}

/** Builds the routing network (stops + one pattern per service direction). */
export function buildNetwork(
  stations: readonly Station[],
  segments: readonly (readonly [string, string])[],
  services: readonly TrunkService[],
  feeders: readonly FeederRoute[],
): TransitNetwork {
  const stops = new Map<string, NetworkStop>();
  for (const s of stations) {
    stops.set(s.id, { id: s.id, name: s.name, label: s.name, kind: 'station', district: s.district, lat: s.lat, lng: s.lng });
  }

  const distances = buildTrunkDistances(stations, segments);
  const patterns: Pattern[] = [];

  for (const service of services) {
    for (const direction of service.directions) {
      for (const stopId of direction.stops) {
        if (!stops.has(stopId)) throw new Error(`Service ${service.id} uses unknown station ${stopId}`);
      }
      patterns.push({
        id: `${service.id}:${direction.id}`,
        serviceId: service.id,
        code: service.code,
        name: service.name,
        kind: service.kind,
        color: service.color,
        headwayMin: service.headwayMin,
        stops: direction.stops,
        cumulativeMin: trunkCumulativeMinutes(direction.stops, distances),
        windows: direction.windows,
      });
    }
  }

  for (const feeder of feeders) {
    if (!stops.has(feeder.terminalId)) throw new Error(`Feeder ${feeder.id} uses unknown terminal ${feeder.terminalId}`);
    const toIds = (names: readonly string[]): string[] =>
      names.map((name) => {
        const id = feederStopId(feeder.id, name);
        if (!stops.has(id)) {
          stops.set(id, { id, name, label: `${name} · Alim. ${feeder.name}`, kind: 'feeder-stop', feederId: feeder.id });
        }
        return id;
      });
    const outbound = [feeder.terminalId, ...toIds(feeder.outbound)];
    // Feeders run as loops: the return trip starts where the outbound trip turns around.
    const turnaround = feeder.outbound[feeder.outbound.length - 1];
    const inboundNames = feeder.inbound[0] === turnaround ? feeder.inbound : [turnaround, ...feeder.inbound];
    const inbound = [...toIds(inboundNames), feeder.terminalId];
    const base = {
      serviceId: `feeder-${feeder.id}`,
      code: feeder.code,
      name: `Alimentador ${feeder.name}`,
      kind: 'alimentador' as const,
      color: '#f5a800',
      headwayMin: FEEDER_HEADWAY_MIN,
    };
    patterns.push({ ...base, id: `feeder-${feeder.id}:out`, stops: outbound, cumulativeMin: outbound.map((_, i) => i * FEEDER_MIN_PER_STOP), windows: feeder.outboundWindows });
    patterns.push({ ...base, id: `feeder-${feeder.id}:in`, stops: inbound, cumulativeMin: inbound.map((_, i) => i * FEEDER_MIN_PER_STOP), windows: feeder.inboundWindows });
  }

  const patternsByStop = new Map<string, number[]>();
  patterns.forEach((pattern, index) => {
    for (const stopId of new Set(pattern.stops)) {
      patternsByStop.set(stopId, [...(patternsByStop.get(stopId) ?? []), index]);
    }
  });

  return { stops, patterns, patternsByStop };
}
