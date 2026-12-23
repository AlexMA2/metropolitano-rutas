/**
 * Crowding estimates. ATU does not publish boardings per station and hour, so every value here
 * comes from a demand model (see crowding.constant.ts), not from measurements.
 */

export type DayType = 'weekday' | 'saturday' | 'sunday';

/** Weekday demand period: residential areas board in the morning, work areas in the evening. */
export type DemandPeriod = 'am-peak' | 'pm-peak' | 'off-peak';

/**
 * Role of a station in the city's trip pattern:
 * - north / south: residential ends (Lima Norte, Chorrillos/Barranco).
 * - center: Centro de Lima (work, commerce, transfers).
 * - core: San Isidro / Miraflores business strip.
 */
export type StationZone = 'north' | 'center' | 'core' | 'south';

/** Trunk direction ids used by every trunk service. */
export type TravelDirection = 'ns' | 'sn';

/** How full a bus is: almost empty → all seats taken → people standing → packed. */
export type BusCrowdLevel = 'almost-empty' | 'seated' | 'standing' | 'crowded';

/**
 * How the boarding queue behaves:
 * - almost-empty: few people waiting.
 * - quick: there is a queue, but buses arrive with room and everybody boards the first bus.
 * - slow: buses arrive (almost) full, only a few people board each one, so you let buses pass.
 */
export type StationQueueLevel = 'almost-empty' | 'quick' | 'slow';

export interface StationDemand {
  /** Estimated card validations (people entering) on an average weekday. */
  readonly dailyBoardings: number;
  readonly zone: StationZone;
  /** Set when the figure comes from a published source rather than an estimate. */
  readonly source?: string;
}

/** Estimate for one average bus of one service direction at one of its stops. */
export interface StopLoad {
  readonly stopId: string;
  /** People waiting to board this bus here. */
  readonly waiting: number;
  /** Passengers on board when the bus arrives, after people get off. */
  readonly onBoardOnArrival: number;
  /** Free places when the bus arrives, after people get off. */
  readonly spaceOnArrival: number;
  readonly boarded: number;
  readonly leftBehind: number;
  /** Passengers on board when the bus leaves. */
  readonly onBoardOnDeparture: number;
  readonly busLevel: BusCrowdLevel;
  readonly queueLevel: StationQueueLevel;
  /** 1 = you board the first bus that arrives; 3 = you let two buses pass. */
  readonly busesToBoard: number;
  /** Chance (0–1) of finding a free seat when you board. */
  readonly seatChance: number;
}

export interface LegCrowding {
  readonly patternId: string;
  readonly dayType: DayType;
  readonly hour: number;
  readonly boarding: StopLoad;
  /** Fullest point of the ride (as the bus leaves that stop). */
  readonly peak: StopLoad;
  readonly busLevel: BusCrowdLevel;
  readonly queueLevel: StationQueueLevel;
  /** Extra waiting caused by full buses (buses you let pass × headway). */
  readonly extraWaitMin: number;
}

export interface JourneyCrowding {
  /** One entry per leg; null for feeder legs (no data to estimate them). */
  readonly legs: readonly (LegCrowding | null)[];
  readonly worstBus: BusCrowdLevel | null;
  readonly worstQueue: StationQueueLevel | null;
  readonly extraWaitMin: number;
  /** Lower is more comfortable: ride minutes weighted by crowding plus queue minutes. */
  readonly discomfort: number;
}

/** Crowding of one station, one direction, one hour (worst service that stops there). */
export interface StationHourCrowding {
  readonly hour: number;
  readonly direction: TravelDirection;
  readonly waitingPerHour: number;
  readonly busesPerHour: number;
  readonly queueLevel: StationQueueLevel;
  /** How full buses are when they arrive. */
  readonly arrivingBusLevel: BusCrowdLevel;
}
