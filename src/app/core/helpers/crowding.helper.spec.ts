import { describe, expect, it } from 'vitest';
import { BUS_CAPACITY, MIN_BOARDING_ON_FULL_BUS, STATION_DEMAND } from '../data/crowding.constant';
import { FEEDERS } from '../data/feeders.constant';
import { STATIONS, TRUNK_SEGMENTS } from '../data/stations.constant';
import { TRUNK_SERVICES } from '../data/trunk-services.constant';
import { DayType } from '../models/crowding.model';
import { DayContext, DayOfWeek, Journey, JourneyLeg } from '../models/transit.model';
import {
  busLevelFor,
  busesToBoardFor,
  createCrowdingModel,
  dayTypeOf,
  demandPeriod,
  hourlyBoardings,
  queueLevelFor,
  worstBusLevel,
} from './crowding.helper';
import { planRounds } from './journey-planner.helper';
import { buildNetwork } from './network.helper';
import { parseClock } from './schedule.helper';

const network = buildNetwork(STATIONS, TRUNK_SEGMENTS, TRUNK_SERVICES, FEEDERS);
const model = createCrowdingModel(network);
const ctxFor = (dow: DayOfWeek): DayContext => ({ dayOfWeek: (offset) => ((((dow + offset) % 7) + 7) % 7) as DayOfWeek });
const indexOf = (id: string): number => network.patterns.findIndex((p) => p.id === id);
const loadsOf = (id: string, day: DayType, hour: number) => model.patternLoads(indexOf(id), day, hour);
const at = (id: string, day: DayType, hour: number, stopId: string) => {
  const load = loadsOf(id, day, hour).find((l) => l.stopId === stopId);
  if (!load) throw new Error(`${stopId} not in ${id}`);
  return load;
};

describe('crowding levels', () => {
  it('maps days and hours to demand periods', () => {
    expect(dayTypeOf(0)).toBe('sunday');
    expect(dayTypeOf(6)).toBe('saturday');
    expect(dayTypeOf(3)).toBe('weekday');
    expect(demandPeriod('weekday', 7)).toBe('am-peak');
    expect(demandPeriod('weekday', 18)).toBe('pm-peak');
    expect(demandPeriod('weekday', 12)).toBe('off-peak');
    expect(demandPeriod('saturday', 7)).toBe('off-peak');
  });

  it('classifies a bus from almost empty to crowded', () => {
    expect(busLevelFor(10)).toBe('almost-empty');
    expect(busLevelFor(50)).toBe('seated');
    expect(busLevelFor(100)).toBe('standing');
    expect(busLevelFor(160)).toBe('crowded');
    expect(worstBusLevel(['seated', 'crowded', 'standing'])).toBe('crowded');
    expect(worstBusLevel([])).toBeNull();
  });

  it('classifies a queue by how many buses you let pass', () => {
    expect(busesToBoardFor(20, 100)).toBe(1);
    expect(busesToBoardFor(30, 10)).toBe(3);
    expect(busesToBoardFor(60, 0)).toBe(6); // only a few squeeze into a full bus; capped
    expect(queueLevelFor(5, 1)).toBe('almost-empty');
    expect(queueLevelFor(40, 1)).toBe('quick');
    expect(queueLevelFor(40, 2)).toBe('slow');
  });
});

describe('demand data', () => {
  it('has demand for every station and a plausible system total', () => {
    for (const station of STATIONS) expect(STATION_DEMAND[station.id], station.id).toBeDefined();
    const total = Object.values(STATION_DEMAND).reduce((sum, d) => sum + d.dailyBoardings, 0);
    expect(total).toBeGreaterThan(400_000);
    expect(total).toBeLessThan(600_000); // ATU: over 500,000 a day including feeders
  });

  it('matches the ~3,300 peak-hour passengers ATU reports for Central', () => {
    const peak = hourlyBoardings('central', 'ns', 'weekday', 18) + hourlyBoardings('central', 'sn', 'weekday', 18);
    expect(peak).toBeGreaterThan(2500);
    expect(peak).toBeLessThan(4000);
  });

  it('sends Lima Norte south in the morning and the south north', () => {
    expect(hourlyBoardings('tomas-valle', 'ns', 'weekday', 7)).toBeGreaterThan(hourlyBoardings('tomas-valle', 'sn', 'weekday', 7) * 5);
    expect(hourlyBoardings('teran', 'sn', 'weekday', 7)).toBeGreaterThan(hourlyBoardings('teran', 'ns', 'weekday', 7) * 5);
  });
});

describe('bus simulation', () => {
  it('never loads a bus far past its capacity', () => {
    for (let p = 0; p < network.patterns.length; p++) {
      for (const day of ['weekday', 'saturday', 'sunday'] as const) {
        for (const hour of [7, 12, 18]) {
          for (const load of model.patternLoads(p, day, hour)) {
            expect(load.onBoardOnDeparture).toBeLessThanOrEqual(BUS_CAPACITY + MIN_BOARDING_ON_FULL_BUS + 1e-6);
          }
        }
      }
    }
  });

  it('weekday 7 a.m. Regular A: a seat at Naranjal, packed with a slow queue by Tomás Valle', () => {
    expect(at('regular-a:ns', 'weekday', 7, 'naranjal').seatChance).toBeGreaterThan(0.5);
    const tomasValle = at('regular-a:ns', 'weekday', 7, 'tomas-valle');
    expect(tomasValle.busLevel).toBe('crowded');
    expect(tomasValle.queueLevel).toBe('slow');
    expect(tomasValle.busesToBoard).toBeGreaterThan(2);
  });

  it('reproduces the long expreso queues ATU measured in Lima Norte (2026)', () => {
    expect(at('super-expreso-norte:ns', 'weekday', 7, 'naranjal').queueLevel).toBe('slow');
    expect(at('expreso-11:ns', 'weekday', 7, 'los-incas').queueLevel).toBe('slow');
  });

  it('keeps buses quiet on a Sunday morning and late at night', () => {
    for (const load of loadsOf('regular-c:ns', 'sunday', 11)) expect(load.queueLevel).not.toBe('slow');
    for (const load of loadsOf('regular-a:ns', 'weekday', 22)) expect(['almost-empty', 'seated']).toContain(load.busLevel);
  });

  it('flips the crowded direction between morning and evening', () => {
    const morning = at('regular-a:ns', 'weekday', 7, 'uni').onBoardOnDeparture;
    const evening = at('regular-a:ns', 'weekday', 18, 'uni').onBoardOnDeparture;
    expect(morning).toBeGreaterThan(evening);
  });
});

describe('journey crowding', () => {
  const firstJourney = (from: string, to: string, clock: string, dow: DayOfWeek): Journey => {
    const [journey] = planRounds(network, from, to, parseClock(clock), ctxFor(dow), { maxLegs: 3, transferMin: 2, maxWaitMin: 600 });
    return journey;
  };

  const legOn = (patternId: string, from: string, to: string, boardAt: number): JourneyLeg => {
    const p = network.patterns[indexOf(patternId)];
    const i = p.stops.indexOf(from);
    const j = p.stops.indexOf(to);
    return {
      patternId, code: p.code, name: p.name, kind: p.kind, color: p.color, fromStopId: from, toStopId: to,
      headsignStopId: p.stops[p.stops.length - 1], intermediateStopIds: p.stops.slice(i + 1, j), readyAt: boardAt, boardAt,
      alightAt: boardAt + p.cumulativeMin[j] - p.cumulativeMin[i], waitsForServiceStart: false,
    };
  };
  const journeyOf = (leg: JourneyLeg): Journey => ({
    signature: leg.patternId, legs: [leg], departAt: leg.readyAt, arriveAt: leg.alightAt, durationMin: leg.alightAt - leg.readyAt,
    transfers: 0, stopsRidden: leg.intermediateStopIds.length + 1, usesFeeder: false,
  });

  it('rates a weekday rush-hour trip as less comfortable than the same trip on Sunday', () => {
    const rush = model.journeyCrowding(journeyOf(legOn('regular-a:ns', 'tomas-valle', 'central', parseClock('07:30'))), ctxFor(3));
    const sunday = model.journeyCrowding(journeyOf(legOn('regular-a:ns', 'tomas-valle', 'central', parseClock('11:00'))), ctxFor(0));
    expect(rush.discomfort).toBeGreaterThan(sunday.discomfort);
    expect(rush.worstQueue).toBe('slow');
    expect(rush.extraWaitMin).toBeGreaterThan(0);
    expect(sunday.worstQueue).not.toBe('slow');
  });

  it('prefers a bus that starts at your station (Expreso 7 at Tomás Valle) over a full one passing by', () => {
    const ex7 = model.legCrowding(legOn('expreso-7:ns', 'tomas-valle', 'central', parseClock('07:30')), ctxFor(3));
    const a = model.legCrowding(legOn('regular-a:ns', 'tomas-valle', 'central', parseClock('07:30')), ctxFor(3));
    expect(ex7?.boarding.seatChance ?? 0).toBeGreaterThan(a?.boarding.seatChance ?? 1);
    expect(ex7?.extraWaitMin ?? 99).toBeLessThan(a?.extraWaitMin ?? 0);
  });

  it('uses the day of the boarding time, not of the search', () => {
    const leg = firstJourney('naranjal', 'central', '12:00', 3).legs[0];
    const nextDay: JourneyLeg = { ...leg, boardAt: leg.boardAt + 1440, alightAt: leg.alightAt + 1440 };
    expect(model.legCrowding(nextDay, ctxFor(6))?.dayType).toBe('sunday');
  });

  it('returns no estimate for feeder legs', () => {
    const feeder = network.patterns.find((p) => p.kind === 'alimentador');
    expect(feeder).toBeDefined();
    if (!feeder) return;
    const leg: JourneyLeg = {
      patternId: feeder.id, code: feeder.code, name: feeder.name, kind: feeder.kind, color: feeder.color,
      fromStopId: feeder.stops[0], toStopId: feeder.stops[1], headsignStopId: feeder.stops[feeder.stops.length - 1],
      intermediateStopIds: [], readyAt: 600, boardAt: 600, alightAt: 603, waitsForServiceStart: false,
    };
    expect(model.legCrowding(leg, ctxFor(3))).toBeNull();
  });
});

describe('station profile', () => {
  it('shows Tomás Valle southbound as slow at 7 a.m. but not at noon', () => {
    const profile = model.stationProfile('tomas-valle', 'weekday');
    expect(profile.find((h) => h.hour === 7 && h.direction === 'ns')?.queueLevel).toBe('slow');
    expect(profile.find((h) => h.hour === 12 && h.direction === 'ns')?.queueLevel).not.toBe('slow');
    expect(profile.some((h) => h.hour === 3)).toBe(false); // no weekday service at 3 a.m.
  });
});
