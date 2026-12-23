/** Metropolitano fares (source: https://portal.atu.gob.pe/QR/Tarifarios/Metropolitano.php). */
export const FARES = {
  general: { trunkOnly: 3.2, feederOnly: 3.5, integrated: 3.5 },
  student: { trunkOnly: 1.6, feederOnly: 1.75, integrated: 1.75 },
} as const;

export type FareProfile = keyof typeof FARES;

/** Minutes spent changing buses inside a station (transfers are free inside the paid area). */
export const TRANSFER_MIN = 2;

/** Assumed running speed between stations and dwell time per stop. */
export const TRUNK_SPEED_KMH = 26;
export const TRUNK_DWELL_MIN = 0.7;
export const SKIPPED_STATION_PENALTY_MIN = 0.15;
/** Busway distance is longer than a straight line between stations. */
export const ROAD_FACTOR = 1.15;
export const FEEDER_MIN_PER_STOP = 1.6;
export const FEEDER_HEADWAY_MIN = 10;

/** How far ahead to look for the first bus of a service that has not started yet. */
export const MAX_WAIT_FOR_SERVICE_MIN = 10 * 60;
