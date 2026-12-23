/** Which end of the trip a stop is being chosen for. */
export type StopTarget = 'origin' | 'destination';

export type DepartureMode = 'now' | 'custom';

export interface DepartureSnapshot {
  /** Midnight of the departure date. */
  readonly date: Date;
  /** Minutes after midnight. */
  readonly minute: number;
  readonly dayName: string;
  readonly holiday: string | null;
  /** Day whose schedule applies (Sunday on holidays when enabled). */
  readonly scheduleDayName: string;
}

export interface RecentSearch {
  readonly from: string;
  readonly to: string;
}

export type LocateStatus =
  | { readonly state: 'idle' }
  | { readonly state: 'locating' }
  | { readonly state: 'done'; readonly message: string }
  | { readonly state: 'error'; readonly message: string };

export const MAX_EXTRA_LEVEL = 3;

/** Each "Calcular más" allows one more bus, more alternatives and a wider time margin. */
export function searchOptionsForLevel(level: number): { readonly maxLegs: number; readonly limit: number; readonly slackMin: number } {
  return {
    maxLegs: Math.min(4 + level, 6),
    limit: 4 + level * 3,
    slackMin: 40 + level * 30,
  };
}
