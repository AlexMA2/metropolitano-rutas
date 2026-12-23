import { STATIONS, TRUNK_SEGMENTS } from '../data/stations.constant';
import { TRUNK_SHAPES } from '../data/trunk-shapes.constant';
import { JourneyLeg } from '../models/transit.model';
import { haversineKm } from './geo.helper';

/** [lat, lng] */
export type ShapePoint = readonly [number, number];

interface Edge {
  readonly to: string;
  readonly km: number;
  readonly points: readonly ShapePoint[];
}

const lengthKm = (points: readonly ShapePoint[]): number =>
  points.slice(1).reduce((km, p, i) => km + haversineKm({ lat: points[i][0], lng: points[i][1] }, { lat: p[0], lng: p[1] }), 0);

const EDGES: ReadonlyMap<string, readonly Edge[]> = (() => {
  const edges = new Map<string, Edge[]>(STATIONS.map((s) => [s.id, []]));
  for (const [a, b] of TRUNK_SEGMENTS) {
    const points = TRUNK_SHAPES[`${a}|${b}`];
    if (!points) throw new Error(`Missing busway shape ${a}|${b}`);
    const km = lengthKm(points);
    edges.get(a)?.push({ to: b, km, points });
    edges.get(b)?.push({ to: a, km, points: [...points].reverse() });
  }
  return edges;
})();

/** Every busway segment, to draw the whole corridor. */
export const NETWORK_SHAPES: readonly (readonly ShapePoint[])[] = Object.values(TRUNK_SHAPES);

/** Busway line between two stations (they may not be neighbours: expresses skip stations). */
export function shapeBetween(fromId: string, toId: string): readonly ShapePoint[] {
  if (!EDGES.has(fromId) || !EDGES.has(toId) || fromId === toId) return [];
  const best = new Map<string, { readonly km: number; readonly from?: string; readonly points: readonly ShapePoint[] }>([
    [fromId, { km: 0, points: [] }],
  ]);
  const queue = [fromId];
  while (queue.length) {
    const current = queue.shift() as string;
    const here = best.get(current)?.km ?? 0;
    for (const edge of EDGES.get(current) ?? []) {
      const km = here + edge.km;
      if (km < (best.get(edge.to)?.km ?? Infinity) - 1e-9) {
        best.set(edge.to, { km, from: current, points: edge.points });
        queue.push(edge.to);
      }
    }
  }
  const parts: (readonly ShapePoint[])[] = [];
  for (let at: string | undefined = toId; at && at !== fromId; at = best.get(at)?.from) {
    parts.unshift(best.get(at)?.points ?? []);
  }
  return parts.flat();
}

/** Line followed by one bus ride. Empty for feeders: their stops have no published coordinates. */
export function legShape(leg: JourneyLeg): readonly ShapePoint[] {
  if (leg.kind === 'alimentador') return [];
  const stops = [leg.fromStopId, ...leg.intermediateStopIds, leg.toStopId];
  return stops.slice(1).flatMap((stop, i) => shapeBetween(stops[i], stop));
}
