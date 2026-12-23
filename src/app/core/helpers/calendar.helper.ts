import { DayContext, DayOfWeek } from '../models/transit.model';

/** Fixed national holidays in Peru (MM-DD). */
const FIXED_HOLIDAYS: readonly { readonly md: string; readonly name: string }[] = [
  { md: '01-01', name: 'Año Nuevo' },
  { md: '05-01', name: 'Día del Trabajo' },
  { md: '06-07', name: 'Batalla de Arica y Día de la Bandera' },
  { md: '06-29', name: 'San Pedro y San Pablo' },
  { md: '07-23', name: 'Día de la Fuerza Aérea del Perú' },
  { md: '07-28', name: 'Fiestas Patrias' },
  { md: '07-29', name: 'Fiestas Patrias' },
  { md: '08-06', name: 'Batalla de Junín' },
  { md: '08-30', name: 'Santa Rosa de Lima' },
  { md: '10-08', name: 'Combate de Angamos' },
  { md: '11-01', name: 'Día de Todos los Santos' },
  { md: '12-08', name: 'Inmaculada Concepción' },
  { md: '12-09', name: 'Batalla de Ayacucho' },
  { md: '12-25', name: 'Navidad' },
];

const pad = (n: number): string => String(n).padStart(2, '0');

export const toIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Easter Sunday (Gregorian, anonymous algorithm). */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** Name of the Peruvian national holiday on that date, or null. */
export function holidayName(date: Date): string | null {
  const md = `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const fixed = FIXED_HOLIDAYS.find((h) => h.md === md);
  if (fixed) return fixed.name;
  const easter = easterSunday(date.getFullYear());
  const iso = toIsoDate(date);
  const offset = (days: number): string =>
    toIsoDate(new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + days));
  if (iso === offset(-3)) return 'Jueves Santo';
  if (iso === offset(-2)) return 'Viernes Santo';
  return null;
}

/**
 * Builds the day context for schedules. When `holidaysAsSunday` is true, national holidays use
 * the Sunday schedule (the usual Metropolitano practice; expresses do not run).
 */
export function createDayContext(departureDate: Date, holidaysAsSunday: boolean): DayContext {
  return {
    dayOfWeek: (dayOffset: number): DayOfWeek => {
      const day = new Date(departureDate.getFullYear(), departureDate.getMonth(), departureDate.getDate() + dayOffset);
      if (holidaysAsSunday && holidayName(day)) return 0;
      return day.getDay() as DayOfWeek;
    },
  };
}
