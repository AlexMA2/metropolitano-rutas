import {
  BUS_CAPACITY,
  BUS_LEVEL_DISCOMFORT,
  BUS_LEVEL_LIMITS,
  BUS_LEVEL_ORDER,
  BUS_SEATS,
  DAY_TYPE_FACTOR,
  HOURLY_SHARE,
  MAX_BUSES_TO_BOARD,
  MIN_BOARDING_ON_FULL_BUS,
  NORTHBOUND_SOUTH_SHARE,
  PEAK_HOURS,
  QUEUE_LEVEL_ORDER,
  QUIET_QUEUE_MAX,
  SERVICE_APPEAL,
  STATION_DEMAND,
  ZONE_ATTRACTION,
  ZONE_PERIOD_FACTOR,
} from '../data/crowding.constant';
import {
  BusCrowdLevel,
  DayType,
  DemandPeriod,
  JourneyCrowding,
  LegCrowding,
  StationHourCrowding,
  StationQueueLevel,
  StopLoad,
  TravelDirection,
} from '../models/crowding.model';
import { DayContext, DayOfWeek, Journey, JourneyLeg, Pattern, TransitNetwork } from '../models/transit.model';
import { MINUTES_PER_DAY, isRunningAt } from './schedule.helper';

/* ---------- Small pure helpers ---------- */

export const dayTypeOf = (dow: DayOfWeek): DayType => (dow === 0 ? 'sunday' : dow === 6 ? 'saturday' : 'weekday');

/** A representative calendar day for each day type (used to check which services run). */
const REPRESENTATIVE_DAY: Readonly<Record<DayType, DayOfWeek>> = { weekday: 3, saturday: 6, sunday: 0 };

export function demandPeriod(dayType: DayType, hour: number): DemandPeriod {
  if (dayType !== 'weekday') return 'off-peak';
  if (PEAK_HOURS['am-peak'].includes(hour)) return 'am-peak';
  if (PEAK_HOURS['pm-peak'].includes(hour)) return 'pm-peak';
  return 'off-peak';
}

export function busLevelFor(onBoard: number): BusCrowdLevel {
  return BUS_LEVEL_LIMITS.find((l) => onBoard <= l.maxOnBoard)?.level ?? 'crowded';
}

export function queueLevelFor(waiting: number, busesToBoard: number): StationQueueLevel {
  if (busesToBoard > 1) return 'slow';
  return waiting < QUIET_QUEUE_MAX ? 'almost-empty' : 'quick';
}

/** How many buses go by before you board: 1 when everybody waiting fits in the arriving bus. */
export function busesToBoardFor(waiting: number, space: number): number {
  if (waiting <= space) return 1;
  return Math.min(MAX_BUSES_TO_BOARD, Math.ceil(waiting / Math.max(space, MIN_BOARDING_ON_FULL_BUS)));
}

export function worstBusLevel(levels: readonly BusCrowdLevel[]): BusCrowdLevel | null {
  return levels.reduce<BusCrowdLevel | null>(
    (worst, l) => (worst === null || BUS_LEVEL_ORDER.indexOf(l) > BUS_LEVEL_ORDER.indexOf(worst) ? l : worst),
    null,
  );
}

export function worstQueueLevel(levels: readonly StationQueueLevel[]): StationQueueLevel | null {
  return levels.reduce<StationQueueLevel | null>(
    (worst, l) => (worst === null || QUEUE_LEVEL_ORDER.indexOf(l) > QUEUE_LEVEL_ORDER.indexOf(worst) ? l : worst),
    null,
  );
}

/** Trunk direction of a pattern (`regular-a:ns` → `ns`); null for feeders. */
export function directionOf(pattern: Pattern): TravelDirection | null {
  if (pattern.kind === 'alimentador') return null;
  const dir = pattern.id.slice(pattern.id.lastIndexOf(':') + 1);
  return dir === 'ns' || dir === 'sn' ? dir : null;
}

/** Estimated people entering a station in one hour to travel in one direction. */
export function hourlyBoardings(stationId: string, direction: TravelDirection, dayType: DayType, hour: number): number {
  const demand = STATION_DEMAND[stationId];
  if (!demand) return 0;
  const period = demandPeriod(dayType, hour);
  const southShare = NORTHBOUND_SOUTH_SHARE[demand.zone][period];
  return (
    demand.dailyBoardings *
    DAY_TYPE_FACTOR[dayType] *
    HOURLY_SHARE[dayType][((hour % 24) + 24) % 24] *
    ZONE_PERIOD_FACTOR[demand.zone][period] *
    (direction === 'ns' ? southShare : 1 - southShare)
  );
}

/** How strongly a station attracts riders getting off (bigger and better-placed stations attract more). */
export function attraction(stationId: string, period: DemandPeriod): number {
  const demand = STATION_DEMAND[stationId];
  if (!demand) return 0.1;
  return ZONE_ATTRACTION[demand.zone][period] * Math.sqrt(demand.dailyBoardings / 10_000);
}

/* ---------- Model ---------- */

export interface CrowdingModel {
  /** One average bus of a trunk pattern, stop by stop, at a given hour. Empty for feeders. */
  patternLoads(patternIndex: number, dayType: DayType, hour: number): readonly StopLoad[];
  legCrowding(leg: JourneyLeg, ctx: DayContext): LegCrowding | null;
  journeyCrowding(journey: Journey, ctx: DayContext): JourneyCrowding;
  /** Crowding of a station hour by hour, per direction (hours with no trunk service are left out). */
  stationProfile(stationId: string, dayType: DayType): StationHourCrowding[];
}

/**
 * Builds the crowding model for a network. Each bus is simulated from its first stop: at every stop
 * riders get off (towards the stations that attract trips at that hour) and new riders board, up to
 * the bus capacity. Waiting riders are shared among the buses that stop there, weighted by service
 * appeal. Results are cached per pattern, day type and hour.
 */
export function createCrowdingModel(network: TransitNetwork): CrowdingModel {
  const cache = new Map<string, readonly StopLoad[]>();
  const patternIndexById = new Map(network.patterns.map((p, i) => [p.id, i]));

  const runsAt = (pattern: Pattern, dayType: DayType, hour: number): boolean => {
    const dow = REPRESENTATIVE_DAY[dayType];
    return isRunningAt(pattern.windows, hour * 60 + 30, { dayOfWeek: () => dow });
  };

  /** Appeal-weighted buses per hour of every trunk service boarding at a stop in one direction. */
  const competingWeight = (stopId: string, direction: TravelDirection, dayType: DayType, hour: number, own: number): number => {
    let weight = 0;
    for (const index of network.patternsByStop.get(stopId) ?? []) {
      const pattern = network.patterns[index];
      if (directionOf(pattern) !== direction) continue;
      if (pattern.stops[pattern.stops.length - 1] === stopId) continue;
      if (index !== own && !runsAt(pattern, dayType, hour)) continue;
      weight += (60 / pattern.headwayMin) * SERVICE_APPEAL[pattern.kind];
    }
    return weight;
  };

  const simulate = (patternIndex: number, dayType: DayType, hour: number): readonly StopLoad[] => {
    const pattern = network.patterns[patternIndex];
    const direction = directionOf(pattern);
    if (!direction) return [];
    const period = demandPeriod(dayType, hour);
    const n = pattern.stops.length;
    const pull = pattern.stops.map((id) => attraction(id, period));
    const onBoardTo = new Array<number>(n).fill(0);
    const loads: StopLoad[] = [];

    for (let i = 0; i < n; i++) {
      const stopId = pattern.stops[i];
      onBoardTo[i] = 0; // riders for this stop get off
      const onBoard = onBoardTo.reduce((a, b) => a + b, 0);
      const space = Math.max(0, BUS_CAPACITY - onBoard);

      let waiting = 0;
      if (i < n - 1) {
        const share = SERVICE_APPEAL[pattern.kind] / Math.max(competingWeight(stopId, direction, dayType, hour, patternIndex), 1e-9);
        waiting = hourlyBoardings(stopId, direction, dayType, hour) * share;
      }
      // A full bus still takes a few people, but never past capacity plus that squeeze.
      const room = Math.min(Math.max(space, MIN_BOARDING_ON_FULL_BUS), BUS_CAPACITY + MIN_BOARDING_ON_FULL_BUS - onBoard);
      const boarded = Math.max(0, Math.min(waiting, room));
      const downstream = pull.slice(i + 1).reduce((a, b) => a + b, 0);
      for (let j = i + 1; j < n && downstream > 0; j++) onBoardTo[j] += (boarded * pull[j]) / downstream;
      const after = onBoard + boarded;
      const busesToBoard = busesToBoardFor(waiting, space);
      const seatsFree = Math.max(0, BUS_SEATS - onBoard);

      loads.push({
        stopId,
        waiting,
        onBoardOnArrival: onBoard,
        spaceOnArrival: space,
        boarded,
        leftBehind: Math.max(0, waiting - boarded),
        onBoardOnDeparture: after,
        busLevel: busLevelFor(after),
        queueLevel: queueLevelFor(waiting, busesToBoard),
        busesToBoard,
        seatChance: waiting <= 0 ? (seatsFree > 0 ? 1 : 0) : Math.min(1, seatsFree / waiting),
      });
    }
    return loads;
  };

  const patternLoads = (patternIndex: number, dayType: DayType, hour: number): readonly StopLoad[] => {
    const key = `${patternIndex}|${dayType}|${hour}`;
    let loads = cache.get(key);
    if (!loads) {
      loads = simulate(patternIndex, dayType, hour);
      cache.set(key, loads);
    }
    return loads;
  };

  const legCrowding = (leg: JourneyLeg, ctx: DayContext): LegCrowding | null => {
    const index = patternIndexById.get(leg.patternId);
    if (index === undefined) return null;
    const pattern = network.patterns[index];
    const dayOffset = Math.floor(leg.boardAt / MINUTES_PER_DAY);
    const dayType = dayTypeOf(ctx.dayOfWeek(dayOffset));
    const hour = Math.floor((leg.boardAt - dayOffset * MINUTES_PER_DAY) / 60) % 24;
    const loads = patternLoads(index, dayType, hour);
    const from = pattern.stops.indexOf(leg.fromStopId);
    const to = pattern.stops.indexOf(leg.toStopId, from + 1);
    if (loads.length === 0 || from < 0 || to < 0) return null;
    const ride = loads.slice(from, to);
    const peak = ride.reduce((a, b) => (b.onBoardOnDeparture > a.onBoardOnDeparture ? b : a));
    const boarding = loads[from];
    return {
      patternId: leg.patternId,
      dayType,
      hour,
      boarding,
      peak,
      busLevel: peak.busLevel,
      queueLevel: boarding.queueLevel,
      extraWaitMin: (boarding.busesToBoard - 1) * pattern.headwayMin,
    };
  };

  const journeyCrowding = (journey: Journey, ctx: DayContext): JourneyCrowding => {
    const legs = journey.legs.map((leg) => legCrowding(leg, ctx));
    let discomfort = 0;
    journey.legs.forEach((leg, i) => {
      const crowding = legs[i];
      const index = patternIndexById.get(leg.patternId);
      if (!crowding || index === undefined) return;
      const pattern = network.patterns[index];
      const loads = patternLoads(index, crowding.dayType, crowding.hour);
      const from = pattern.stops.indexOf(leg.fromStopId);
      const to = pattern.stops.indexOf(leg.toStopId, from + 1);
      for (let k = from; k < to; k++) {
        discomfort += BUS_LEVEL_DISCOMFORT[loads[k].busLevel] * (pattern.cumulativeMin[k + 1] - pattern.cumulativeMin[k]);
      }
      discomfort += crowding.extraWaitMin;
    });
    const known = legs.filter((l): l is LegCrowding => l !== null);
    return {
      legs,
      worstBus: worstBusLevel(known.map((l) => l.busLevel)),
      worstQueue: worstQueueLevel(known.map((l) => l.queueLevel)),
      extraWaitMin: known.reduce((sum, l) => sum + l.extraWaitMin, 0),
      discomfort,
    };
  };

  const stationProfile = (stationId: string, dayType: DayType): StationHourCrowding[] => {
    const profile: StationHourCrowding[] = [];
    for (let hour = 0; hour < 24; hour++) {
      for (const direction of ['ns', 'sn'] as const) {
        const serving = (network.patternsByStop.get(stationId) ?? []).filter((index) => {
          const p = network.patterns[index];
          return directionOf(p) === direction && p.stops[p.stops.length - 1] !== stationId && runsAt(p, dayType, hour);
        });
        if (serving.length === 0) continue;
        const atStation = serving.map((index) => patternLoads(index, dayType, hour).find((l) => l.stopId === stationId) as StopLoad);
        profile.push({
          hour,
          direction,
          waitingPerHour: hourlyBoardings(stationId, direction, dayType, hour),
          busesPerHour: serving.reduce((sum, index) => sum + 60 / network.patterns[index].headwayMin, 0),
          queueLevel: worstQueueLevel(atStation.map((l) => l.queueLevel)) as StationQueueLevel,
          arrivingBusLevel: worstBusLevel(atStation.map((l) => busLevelFor(l.onBoardOnArrival))) as BusCrowdLevel,
        });
      }
    }
    return profile;
  };

  return { patternLoads, legCrowding, journeyCrowding, stationProfile };
}
