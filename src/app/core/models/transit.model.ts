/** 0 = Sunday … 6 = Saturday (same as Date#getDay). */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * A window in which buses leave the first stop of a direction.
 * `end` may be lower than `start` (overnight service such as Lechucero): the window then
 * continues into the next calendar day. `24:00` means midnight at the end of the day.
 */
export interface ServiceWindow {
  readonly days: readonly DayOfWeek[];
  readonly start: string;
  readonly end: string;
}

export type ServiceKind = 'regular' | 'expreso' | 'superexpreso' | 'nocturno' | 'alimentador';

export type CorridorConnection = 'Corredor Azul' | 'Corredor Rojo' | 'Corredor Morado';

export interface Station {
  readonly id: string;
  readonly name: string;
  readonly district: string;
  /** Approximate coordinates (used for distance estimates and "nearest station"). */
  readonly lat: number;
  readonly lng: number;
  readonly terminal?: boolean;
  readonly bikeParking?: boolean;
  readonly connections?: readonly CorridorConnection[];
}

export interface ServiceDirection {
  readonly id: string;
  readonly stops: readonly string[];
  readonly windows: readonly ServiceWindow[];
}

export interface TrunkService {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly kind: Exclude<ServiceKind, 'alimentador'>;
  readonly color: string;
  /** Estimated minutes between buses (ATU does not publish frequencies). */
  readonly headwayMin: number;
  readonly directions: readonly ServiceDirection[];
  /** Set when this service is an extension ("escalonado") of another one past its usual terminal. */
  readonly extendsServiceId?: string;
  readonly notes?: readonly string[];
  readonly sourceUrl: string;
}

export type FeederZone = 'Norte (Naranjal)' | 'Sur (Matellini)' | 'Chimpu Ocllo' | 'Los Incas' | 'Universidad';

export interface FeederRoute {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly zone: FeederZone;
  /** Trunk station where the feeder starts and ends. */
  readonly terminalId: string;
  /** Street stops from the terminal to the last stop. */
  readonly outbound: readonly string[];
  /** Street stops from the last stop back to the terminal. */
  readonly inbound: readonly string[];
  readonly outboundWindows: readonly ServiceWindow[];
  readonly inboundWindows: readonly ServiceWindow[];
  readonly scheduleEstimated?: boolean;
  readonly notes?: readonly string[];
  readonly sourceUrl: string;
}

/* ---------- Routing network ---------- */

export type StopKind = 'station' | 'feeder-stop';

export interface NetworkStop {
  readonly id: string;
  readonly name: string;
  /** Unique, human-readable label for pickers (feeder stops include their route). */
  readonly label: string;
  readonly kind: StopKind;
  readonly feederId?: string;
  readonly district?: string;
  readonly lat?: number;
  readonly lng?: number;
}

/** One direction of one service, with precomputed riding minutes from its first stop. */
export interface Pattern {
  readonly id: string;
  readonly serviceId: string;
  readonly code: string;
  readonly name: string;
  readonly kind: ServiceKind;
  readonly color: string;
  readonly headwayMin: number;
  readonly stops: readonly string[];
  readonly cumulativeMin: readonly number[];
  readonly windows: readonly ServiceWindow[];
}

export interface TransitNetwork {
  readonly stops: ReadonlyMap<string, NetworkStop>;
  readonly patterns: readonly Pattern[];
  readonly patternsByStop: ReadonlyMap<string, readonly number[]>;
}

/* ---------- Journeys ---------- */

/** Minutes counted from midnight of the departure date (may exceed 1440). */
export type AbsMinute = number;

export interface JourneyLeg {
  readonly patternId: string;
  readonly code: string;
  readonly name: string;
  readonly kind: ServiceKind;
  readonly color: string;
  readonly fromStopId: string;
  readonly toStopId: string;
  readonly headsignStopId: string;
  /** Stops where the bus stops between boarding and alighting (exclusive). */
  readonly intermediateStopIds: readonly string[];
  readonly readyAt: AbsMinute;
  readonly boardAt: AbsMinute;
  readonly alightAt: AbsMinute;
  /** True when the service is not running yet and the rider waits for the first bus. */
  readonly waitsForServiceStart: boolean;
}

export interface Journey {
  readonly signature: string;
  readonly legs: readonly JourneyLeg[];
  readonly departAt: AbsMinute;
  readonly arriveAt: AbsMinute;
  readonly durationMin: number;
  readonly transfers: number;
  readonly stopsRidden: number;
  readonly usesFeeder: boolean;
}

export type JourneySort = 'recommended' | 'fastest' | 'fewest-buses' | 'fewest-stops' | 'least-crowded';

export interface DayContext {
  /** Day of week used for schedules for a day offset from the departure date (holidays may map to Sunday). */
  readonly dayOfWeek: (dayOffset: number) => DayOfWeek;
}
