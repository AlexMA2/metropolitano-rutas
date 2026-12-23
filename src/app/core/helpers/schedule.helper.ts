import { AbsMinute, DayContext, DayOfWeek, ServiceWindow } from '../models/transit.model';

export const MINUTES_PER_DAY = 1440;

export const DAY_NAMES: readonly string[] = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DAY_SHORT: readonly string[] = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** "05:30" → 330. "24:00" → 1440. */
export function parseClock(clock: string): number {
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + m;
}

/** 330 → "5:30 a. m."; values past midnight wrap around. */
export function formatClock(abs: AbsMinute): string {
  const minutes = ((Math.round(abs) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h24 < 12 ? 'a. m.' : 'p. m.';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Absolute interval of a window on a given day offset, or null if it does not run that day. */
function windowInterval(window: ServiceWindow, dayOffset: number, dow: DayOfWeek): readonly [number, number] | null {
  if (!window.days.includes(dow)) return null;
  const start = parseClock(window.start);
  let end = parseClock(window.end);
  if (end <= start) end += MINUTES_PER_DAY; // overnight
  const base = dayOffset * MINUTES_PER_DAY;
  return [base + start, base + end];
}

export interface DepartureLookup {
  /** Time the bus leaves the first stop of its direction. */
  readonly departure: AbsMinute;
  /** True when `at` was already inside a service window. */
  readonly inService: boolean;
}

/**
 * Earliest departure from the first stop at or after `at` (absolute minutes).
 * Returns null when nothing runs within `maxWaitMin`.
 */
export function nextDeparture(
  windows: readonly ServiceWindow[],
  at: AbsMinute,
  ctx: DayContext,
  maxWaitMin: number,
): DepartureLookup | null {
  const today = Math.floor(at / MINUTES_PER_DAY);
  const lastDay = Math.floor((at + maxWaitMin) / MINUTES_PER_DAY);
  let best: number | null = null;
  for (let day = today - 1; day <= lastDay; day++) {
    const dow = ctx.dayOfWeek(day);
    for (const window of windows) {
      const interval = windowInterval(window, day, dow);
      if (!interval) continue;
      const [start, end] = interval;
      if (at >= start && at <= end) return { departure: at, inService: true };
      if (start > at && start - at <= maxWaitMin && (best === null || start < best)) best = start;
    }
  }
  return best === null ? null : { departure: best, inService: false };
}

export function isRunningAt(windows: readonly ServiceWindow[], at: AbsMinute, ctx: DayContext): boolean {
  return nextDeparture(windows, at, ctx, 0)?.inService ?? false;
}

/** "Lun–Vie 5:00 a. m. – 10:00 a. m." style description of one window. */
export function describeWindow(window: ServiceWindow): string {
  return `${describeDays(window.days)} · ${formatClock(parseClock(window.start))} – ${formatClock(parseClock(window.end))}`;
}

export function describeDays(days: readonly DayOfWeek[]): string {
  const key = [...days].sort((a, b) => a - b).join('');
  const named: Record<string, string> = {
    '12345': 'Lun–Vie',
    '123456': 'Lun–Sáb',
    '0123456': 'Todos los días',
    '06': 'Sáb y Dom',
    '56': 'Vie y Sáb',
    '0': 'Domingo',
    '6': 'Sábado',
  };
  return named[key] ?? days.map((d) => DAY_SHORT[d]).join(', ');
}
