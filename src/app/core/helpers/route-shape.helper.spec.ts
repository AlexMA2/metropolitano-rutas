import { describe, expect, it } from 'vitest';
import { STATIONS, TRUNK_SEGMENTS } from '../data/stations.constant';
import { JourneyLeg } from '../models/transit.model';
import { haversineKm } from './geo.helper';
import { NETWORK_SHAPES, ShapePoint, legShape, shapeBetween } from './route-shape.helper';

const at = (id: string) => STATIONS.find((s) => s.id === id)!;
const kmTo = (id: string, [lat, lng]: ShapePoint): number => haversineKm(at(id), { lat, lng });
const leg = (over: Partial<JourneyLeg>): JourneyLeg => ({
  patternId: 'x', code: 'X', name: 'X', kind: 'expreso', color: '#000000', fromStopId: 'uni', toStopId: 'central', headsignStopId: 'central',
  intermediateStopIds: [], readyAt: 0, boardAt: 0, alightAt: 1, waitsForServiceStart: false, ...over,
});

describe('route shapes', () => {
  it('has one shape per segment, ending at its two stations', () => {
    expect(NETWORK_SHAPES).toHaveLength(TRUNK_SEGMENTS.length);
    for (const [a, b] of TRUNK_SEGMENTS) {
      const shape = shapeBetween(a, b);
      expect(kmTo(a, shape[0]), `${a}|${b}`).toBeLessThan(0.1);
      expect(kmTo(b, shape[shape.length - 1]), `${a}|${b}`).toBeLessThan(0.1);
    }
  });

  it('joins segments without jumps, in both directions', () => {
    const south = shapeBetween('naranjal', 'matellini');
    south.slice(1).forEach((p, i) => expect(haversineKm({ lat: south[i][0], lng: south[i][1] }, { lat: p[0], lng: p[1] })).toBeLessThan(2.5));
    expect(kmTo('matellini', shapeBetween('matellini', 'naranjal')[0])).toBeLessThan(0.1);
  });

  it('follows the branch the bus actually takes through the center', () => {
    const east = legShape(leg({ intermediateStopIds: ['ramon-castilla', 'tacna', 'jiron-union', 'colmena'] }));
    const west = legShape(leg({ intermediateStopIds: ['dos-de-mayo', 'quilca', 'espana'] }));
    const passes = (shape: readonly ShapePoint[], id: string): boolean => shape.some((p) => kmTo(id, p) < 0.15);
    expect([passes(east, 'jiron-union'), passes(east, 'quilca')]).toEqual([true, false]);
    expect([passes(west, 'jiron-union'), passes(west, 'quilca')]).toEqual([false, true]);
  });

  it('draws nothing for feeders or unknown stops', () => {
    expect(legShape(leg({ kind: 'alimentador' }))).toEqual([]);
    expect(shapeBetween('uni', 'nope')).toEqual([]);
  });
});
