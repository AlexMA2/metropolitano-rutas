import { FARES, FareProfile } from '../data/fares.constant';
import { AbsMinute, DayContext, Journey, JourneyLeg, JourneySort, TransitNetwork } from '../models/transit.model';
import { nextDeparture } from './schedule.helper';

export interface PlanOptions {
  /** Maximum number of buses in one journey. */
  readonly maxLegs: number;
  readonly transferMin: number;
  readonly maxWaitMin: number;
  readonly bannedPatterns?: ReadonlySet<number>;
}

export interface AlternativesOptions extends PlanOptions {
  /** How many distinct journeys to return. */
  readonly limit: number;
  /** Journeys arriving later than the fastest one by more than this are dropped. */
  readonly slackMin: number;
}

interface LegRef {
  readonly patternIndex: number;
  readonly boardIdx: number;
  readonly alightIdx: number;
  readonly readyAt: AbsMinute;
  readonly boardAt: AbsMinute;
  readonly waits: boolean;
  readonly prevStop: string;
}

interface Label {
  readonly arrival: AbsMinute;
  readonly stops: number;
  /** Round (number of buses) in which this label was created. */
  readonly round: number;
  readonly leg?: LegRef;
}

interface Boarded {
  readonly departOrigin: AbsMinute;
  readonly boardIdx: number;
  readonly readyAt: AbsMinute;
  readonly boardAt: AbsMinute;
  readonly waits: boolean;
  readonly prevStops: number;
  readonly prevStop: string;
}

const EPS = 0.01;

const improves = (known: Label | undefined, arrival: number, stops: number): boolean =>
  !known || arrival < known.arrival - EPS || (Math.abs(arrival - known.arrival) <= EPS && stops < known.stops);

/**
 * Round-based search (one round per bus taken, RAPTOR style) on a frequency-based network.
 * Returns the Pareto set "fewer buses vs. earlier arrival": at most one journey per number of buses.
 */
export function planRounds(
  network: TransitNetwork,
  originId: string,
  destId: string,
  departAt: AbsMinute,
  ctx: DayContext,
  options: PlanOptions,
): Journey[] {
  if (originId === destId || !network.stops.has(originId) || !network.stops.has(destId)) return [];

  const rounds: Map<string, Label>[] = [new Map([[originId, { arrival: departAt, stops: 0, round: 0 }]])];
  const best = new Map<string, Label>(rounds[0]);
  let marked = new Set<string>([originId]);

  for (let k = 1; k <= options.maxLegs && marked.size > 0; k++) {
    const previous = rounds[k - 1];
    // Labels carry over between rounds (standard RAPTOR); new ones overwrite them.
    const current = new Map<string, Label>(previous);
    const nextMarked = new Set<string>();

    const queue = new Map<number, number>();
    for (const stopId of marked) {
      for (const p of network.patternsByStop.get(stopId) ?? []) {
        if (options.bannedPatterns?.has(p)) continue;
        const idx = network.patterns[p].stops.indexOf(stopId);
        const known = queue.get(p);
        if (known === undefined || idx < known) queue.set(p, idx);
      }
    }

    for (const [p, startIdx] of queue) {
      const pattern = network.patterns[p];
      let boarded: Boarded | null = null;

      for (let i = startIdx; i < pattern.stops.length; i++) {
        const stopId = pattern.stops[i];

        if (boarded && i > boarded.boardIdx) {
          const arrival = boarded.departOrigin + pattern.cumulativeMin[i];
          const stops = boarded.prevStops + (i - boarded.boardIdx);
          if (improves(best.get(stopId), arrival, stops) && improves(best.get(destId), arrival, stops)) {
            const label: Label = {
              arrival,
              stops,
              round: k,
              leg: {
                patternIndex: p,
                boardIdx: boarded.boardIdx,
                alightIdx: i,
                readyAt: boarded.readyAt,
                boardAt: boarded.boardAt,
                waits: boarded.waits,
                prevStop: boarded.prevStop,
              },
            };
            current.set(stopId, label);
            best.set(stopId, label);
            nextMarked.add(stopId);
          }
        }

        const prevLabel = previous.get(stopId);
        if (!prevLabel || stopId === destId || i === pattern.stops.length - 1) continue;
        const readyAt = prevLabel.arrival + (prevLabel.leg ? options.transferMin : 0);
        const lookup = nextDeparture(pattern.windows, readyAt - pattern.cumulativeMin[i], ctx, options.maxWaitMin);
        if (!lookup) continue;
        const boardAt = lookup.inService ? readyAt + pattern.headwayMin / 2 : lookup.departure + pattern.cumulativeMin[i];
        const departOrigin = boardAt - pattern.cumulativeMin[i];
        const better =
          !boarded ||
          departOrigin < boarded.departOrigin - EPS ||
          (Math.abs(departOrigin - boarded.departOrigin) <= EPS && prevLabel.stops - i < boarded.prevStops - boarded.boardIdx);
        if (better) {
          boarded = { departOrigin, boardIdx: i, readyAt, boardAt, waits: !lookup.inService, prevStops: prevLabel.stops, prevStop: stopId };
        }
      }
    }

    rounds.push(current);
    marked = nextMarked;
  }

  const journeys: Journey[] = [];
  for (let k = 1; k < rounds.length; k++) {
    if (rounds[k].get(destId)?.round === k) journeys.push(reconstruct(network, rounds, k, destId));
  }
  return journeys;
}

function reconstruct(network: TransitNetwork, rounds: readonly Map<string, Label>[], k: number, destId: string): Journey {
  const refs: LegRef[] = [];
  let label = rounds[k].get(destId);
  while (label?.leg) {
    refs.unshift(label.leg);
    label = rounds[label.round - 1].get(label.leg.prevStop);
  }
  if (!label || label.round !== 0) throw new Error('Broken journey chain');
  return toJourney(network, refs);
}

function toJourney(network: TransitNetwork, refs: readonly LegRef[]): Journey {
  const legs: JourneyLeg[] = refs.map((ref) => {
    const pattern = network.patterns[ref.patternIndex];
    return {
      patternId: pattern.id,
      code: pattern.code,
      name: pattern.name,
      kind: pattern.kind,
      color: pattern.color,
      fromStopId: pattern.stops[ref.boardIdx],
      toStopId: pattern.stops[ref.alightIdx],
      headsignStopId: pattern.stops[pattern.stops.length - 1],
      intermediateStopIds: pattern.stops.slice(ref.boardIdx + 1, ref.alightIdx),
      readyAt: ref.readyAt,
      boardAt: ref.boardAt,
      alightAt: ref.boardAt + pattern.cumulativeMin[ref.alightIdx] - pattern.cumulativeMin[ref.boardIdx],
      waitsForServiceStart: ref.waits,
    };
  });
  const first = legs[0];
  const departAt = first.waitsForServiceStart ? first.boardAt : first.readyAt;
  const arriveAt = legs[legs.length - 1].alightAt;
  return {
    signature: legs.map((l) => `${l.patternId}@${l.fromStopId}>${l.toStopId}`).join('|'),
    legs,
    departAt,
    arriveAt,
    durationMin: arriveAt - departAt,
    transfers: legs.length - 1,
    stopsRidden: refs.reduce((sum, r) => sum + (r.alightIdx - r.boardIdx), 0),
    usesFeeder: legs.some((l) => l.kind === 'alimentador'),
  };
}

/** Same sequence of services (transfer station may differ). */
const serviceSequence = (journey: Journey): string => journey.legs.map((l) => l.patternId).join('>');

/**
 * Best journey plus alternatives: repeatedly re-plans while banning, one at a time, the services
 * used by journeys already found. Keeps one journey per sequence of services.
 */
export function planAlternatives(
  network: TransitNetwork,
  originId: string,
  destId: string,
  departAt: AbsMinute,
  ctx: DayContext,
  options: AlternativesOptions,
): Journey[] {
  const patternIndex = new Map(network.patterns.map((p, i) => [p.id, i]));
  const bySequence = new Map<string, Journey>();
  const queue: ReadonlySet<number>[] = [new Set()];
  const seenBans = new Set<string>(['']);
  const maxRuns = 25 + options.limit * 6;

  for (let run = 0; run < maxRuns && queue.length > 0; run++) {
    const banned = queue.shift() as ReadonlySet<number>;
    for (const journey of planRounds(network, originId, destId, departAt, ctx, { ...options, bannedPatterns: banned })) {
      const key = serviceSequence(journey);
      const known = bySequence.get(key);
      if (known && known.arriveAt <= journey.arriveAt) continue;
      bySequence.set(key, journey);
      for (const leg of journey.legs) {
        const index = patternIndex.get(leg.patternId) as number;
        const next = new Set(banned).add(index);
        const banKey = [...next].sort((a, b) => a - b).join(',');
        if (!seenBans.has(banKey)) {
          seenBans.add(banKey);
          queue.push(next);
        }
      }
    }
    if (bySequence.size >= options.limit * 3) break;
  }

  const all = [...bySequence.values()];
  if (all.length === 0) return [];
  const fastest = Math.min(...all.map((j) => j.arriveAt));
  return sortJourneys(
    all.filter((j) => j.arriveAt <= fastest + options.slackMin),
    'recommended',
    departAt,
  ).slice(0, options.limit);
}

/** Estimated crowding discomfort of a journey (see crowding.helper); 0 when unknown. */
export type DiscomfortOf = (journey: Journey) => number;

const noDiscomfort: DiscomfortOf = () => 0;

/** Weight of crowding discomfort in the "recommended" score (1 = one minute per point). */
export const DISCOMFORT_WEIGHT = 0.5;

/** Lower is better. Balances time, number of buses, number of stops and, when known, crowding. */
export function recommendationScore(journey: Journey, requestedAt: AbsMinute, discomfort = 0): number {
  return journey.arriveAt - requestedAt + journey.transfers * 10 + journey.stopsRidden * 0.25 + discomfort * DISCOMFORT_WEIGHT;
}

export function sortJourneys(
  journeys: readonly Journey[],
  sort: JourneySort,
  requestedAt: AbsMinute,
  discomfortOf: DiscomfortOf = noDiscomfort,
): Journey[] {
  const byArrival = (a: Journey, b: Journey): number => a.arriveAt - b.arriveAt;
  const score = (j: Journey): number => recommendationScore(j, requestedAt, discomfortOf(j));
  const comparators: Record<JourneySort, (a: Journey, b: Journey) => number> = {
    recommended: (a, b) => score(a) - score(b),
    fastest: (a, b) => byArrival(a, b) || a.transfers - b.transfers,
    'fewest-buses': (a, b) => a.legs.length - b.legs.length || byArrival(a, b),
    'fewest-stops': (a, b) => a.stopsRidden - b.stopsRidden || byArrival(a, b),
    'least-crowded': (a, b) => discomfortOf(a) - discomfortOf(b) || byArrival(a, b),
  };
  return [...journeys].sort(comparators[sort]);
}

export interface JourneyHighlights {
  readonly fastest?: string;
  readonly fewestBuses?: string;
  readonly fewestStops?: string;
  readonly leastCrowded?: string;
}

/** A journey only earns "Menos llena" when it beats every other option by at least this much. */
const LEAST_CROWDED_MARGIN = 2;

/** Signatures of the journeys that win each criterion. */
export function journeyHighlights(journeys: readonly Journey[], discomfortOf?: DiscomfortOf): JourneyHighlights {
  if (journeys.length === 0) return {};
  const highlights: JourneyHighlights = {
    fastest: sortJourneys(journeys, 'fastest', 0)[0].signature,
    fewestBuses: sortJourneys(journeys, 'fewest-buses', 0)[0].signature,
    fewestStops: sortJourneys(journeys, 'fewest-stops', 0)[0].signature,
  };
  if (!discomfortOf || journeys.length < 2) return highlights;
  const [best, second] = sortJourneys(journeys, 'least-crowded', 0, discomfortOf);
  return discomfortOf(second) - discomfortOf(best) >= LEAST_CROWDED_MARGIN ? { ...highlights, leastCrowded: best.signature } : highlights;
}

/** Badges ("Más rápida", …) earned by a journey. */
export function journeyTags(signature: string, highlights: JourneyHighlights): string[] {
  const tags: string[] = [];
  if (highlights.fastest === signature) tags.push('Más rápida');
  if (highlights.fewestBuses === signature) tags.push('Menos buses');
  if (highlights.fewestStops === signature) tags.push('Menos paradas');
  if (highlights.leastCrowded === signature) tags.push('Menos llena');
  return tags;
}

/** One fare per journey: transfers inside the system are free; feeders use the integrated fare. */
export function journeyFare(journey: Journey, profile: FareProfile): number {
  const fares = FARES[profile];
  const usesTrunk = journey.legs.some((l) => l.kind !== 'alimentador');
  if (journey.usesFeeder && usesTrunk) return fares.integrated;
  return journey.usesFeeder ? fares.feederOnly : fares.trunkOnly;
}
