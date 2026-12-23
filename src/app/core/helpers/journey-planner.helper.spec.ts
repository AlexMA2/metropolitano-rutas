import { describe, expect, it } from 'vitest';
import { FEEDERS } from '../data/feeders.constant';
import { STATIONS, TRUNK_SEGMENTS } from '../data/stations.constant';
import { TRUNK_SERVICES } from '../data/trunk-services.constant';
import { DayContext, DayOfWeek, Journey } from '../models/transit.model';
import { journeyFare, journeyHighlights, planAlternatives, planRounds, sortJourneys } from './journey-planner.helper';
import { buildNetwork, feederStopId } from './network.helper';
import { parseClock } from './schedule.helper';

const network = buildNetwork(STATIONS, TRUNK_SEGMENTS, TRUNK_SERVICES, FEEDERS);
const ctxFor = (dow: DayOfWeek): DayContext => ({ dayOfWeek: (offset) => ((((dow + offset) % 7) + 7) % 7) as DayOfWeek });
const options = { maxLegs: 4, transferMin: 2, maxWaitMin: 600 };
const codes = (j: Journey): string => j.legs.map((l) => l.code).join(' > ');

describe('network data', () => {
  it('builds every pattern with increasing riding times', () => {
    expect(network.patterns.length).toBe(
      TRUNK_SERVICES.reduce((n, s) => n + s.directions.length, 0) + FEEDERS.length * 2,
    );
    for (const pattern of network.patterns) {
      expect(pattern.stops.length).toBeGreaterThan(1);
      for (let i = 1; i < pattern.cumulativeMin.length; i++) {
        expect(pattern.cumulativeMin[i]).toBeGreaterThan(pattern.cumulativeMin[i - 1]);
      }
    }
  });

  it('serves every station with at least one trunk service', () => {
    for (const station of STATIONS) {
      const trunk = (network.patternsByStop.get(station.id) ?? []).filter((p) => network.patterns[p].kind !== 'alimentador');
      expect(trunk.length, station.id).toBeGreaterThan(0);
    }
  });

  it('estimates a plausible Regular A ride Naranjal → Central (30–50 min)', () => {
    const a = network.patterns.find((p) => p.id === 'regular-a:ns');
    const minutes = a?.cumulativeMin[a.cumulativeMin.length - 1] ?? 0;
    expect(minutes).toBeGreaterThan(30);
    expect(minutes).toBeLessThan(50);
  });
});

describe('planRounds', () => {
  it('returns nothing for identical or unknown stops', () => {
    expect(planRounds(network, 'naranjal', 'naranjal', 600, ctxFor(1), options)).toEqual([]);
    expect(planRounds(network, 'naranjal', 'nowhere', 600, ctxFor(1), options)).toEqual([]);
  });

  it('uses a single direct bus when one exists (Sunday noon Naranjal → Central)', () => {
    const [best] = planRounds(network, 'naranjal', 'central', parseClock('12:00'), ctxFor(0), options);
    expect(best.legs.length).toBe(1);
    expect(['A', 'B']).toContain(best.legs[0].code);
  });

  it('prefers the express in the Monday morning peak (Naranjal → 28 de Julio)', () => {
    const journeys = planRounds(network, 'naranjal', '28-julio', parseClock('07:00'), ctxFor(1), options);
    const fastest = sortJourneys(journeys, 'fastest', 0)[0];
    expect(fastest.legs.length).toBe(1);
    expect(['EX2', 'EX3', 'SX']).toContain(fastest.legs[0].code);
  });

  it('does not use weekday expresses on Sunday', () => {
    const journeys = planRounds(network, 'naranjal', 'matellini', parseClock('10:00'), ctxFor(0), options);
    expect(journeys.length).toBeGreaterThan(0);
    for (const j of journeys) {
      for (const leg of j.legs) expect(['A', 'B', 'C', 'EX1']).toContain(leg.code);
    }
  });

  it('uses the Lechucero overnight (Saturday 1:00 a. m., Naranjal → Matellini)', () => {
    const [best] = planRounds(network, 'naranjal', 'matellini', parseClock('01:00'), ctxFor(6), options);
    expect(codes(best)).toBe('L');
    expect(best.legs[0].waitsForServiceStart).toBe(false);
  });

  it('waits for the first bus when nothing runs yet (Tuesday 3:00 a. m.)', () => {
    const [best] = planRounds(network, 'naranjal', 'central', parseClock('03:00'), ctxFor(2), options);
    expect(best.legs[0].waitsForServiceStart).toBe(true);
    expect(best.legs[0].boardAt).toBeGreaterThanOrEqual(parseClock('05:00'));
  });

  it('combines feeder and trunk services', () => {
    const origin = feederStopId('america', 'Panamericana');
    const journeys = planRounds(network, origin, 'javier-prado', parseClock('11:00'), ctxFor(3), options);
    expect(journeys.length).toBeGreaterThan(0);
    expect(journeys[0].legs[0].kind).toBe('alimentador');
    expect(journeys[0].legs[0].toStopId).toBe('matellini');
    expect(journeyFare(journeys[0], 'general')).toBe(3.5);
  });

  it('respects banned patterns', () => {
    const banned = new Set(
      network.patterns.flatMap((p, i) => (p.code === 'A' || p.code === 'B' ? [i] : [])),
    );
    const journeys = planRounds(network, 'naranjal', 'central', parseClock('12:00'), ctxFor(0), { ...options, bannedPatterns: banned });
    for (const j of journeys) for (const leg of j.legs) expect(['A', 'B']).not.toContain(leg.code);
  });
});

describe('planAlternatives', () => {
  it('returns several distinct journeys, best first', () => {
    const journeys = planAlternatives(network, 'izaguirre', 'benavides', parseClock('07:00'), ctxFor(2), {
      ...options,
      limit: 5,
      slackMin: 60,
    });
    expect(journeys.length).toBeGreaterThan(1);
    expect(new Set(journeys.map((j) => j.signature)).size).toBe(journeys.length);
    // EX6 / EX8-style direct expresses exist: the best option should need one bus.
    expect(journeys[0].legs.length).toBe(1);
    const highlights = journeyHighlights(journeys);
    expect(highlights.fastest).toBeDefined();
  });

  it('sorts by estimated crowding and tags the clearly least crowded option', () => {
    const journeys = planAlternatives(network, 'izaguirre', 'benavides', parseClock('07:00'), ctxFor(2), { ...options, limit: 5, slackMin: 60 });
    const discomfort = new Map(journeys.map((j, i) => [j.signature, i === journeys.length - 1 ? 0 : 50 + i]));
    const discomfortOf = (j: Journey): number => discomfort.get(j.signature) ?? 0;
    const calmest = journeys[journeys.length - 1];
    expect(sortJourneys(journeys, 'least-crowded', 0, discomfortOf)[0].signature).toBe(calmest.signature);
    expect(journeyHighlights(journeys, discomfortOf).leastCrowded).toBe(calmest.signature);
    // No clear winner → no tag.
    expect(journeyHighlights(journeys, () => 1).leastCrowded).toBeUndefined();
  });

  it('charges the trunk fare when no feeder is used', () => {
    const [best] = planAlternatives(network, 'uni', 'angamos', parseClock('15:00'), ctxFor(3), { ...options, limit: 3, slackMin: 45 });
    expect(journeyFare(best, 'general')).toBe(3.2);
    expect(journeyFare(best, 'student')).toBe(1.6);
  });
});
