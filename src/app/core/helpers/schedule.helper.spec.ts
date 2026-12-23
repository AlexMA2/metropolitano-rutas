import { describe, expect, it } from 'vitest';
import { DayContext, DayOfWeek, ServiceWindow } from '../models/transit.model';
import { createDayContext, easterSunday, holidayName } from './calendar.helper';
import { describeDays, formatClock, formatDuration, isRunningAt, nextDeparture, parseClock } from './schedule.helper';

/** Day context whose day 0 is the given weekday. */
const ctxFor = (dow: DayOfWeek): DayContext => ({ dayOfWeek: (offset) => ((((dow + offset) % 7) + 7) % 7) as DayOfWeek });
const at = (clock: string, dayOffset = 0): number => dayOffset * 1440 + parseClock(clock);

describe('schedule.helper', () => {
  it('parses and formats clock times', () => {
    expect(parseClock('05:30')).toBe(330);
    expect(parseClock('24:00')).toBe(1440);
    expect(formatClock(330)).toBe('5:30 a. m.');
    expect(formatClock(0)).toBe('12:00 a. m.');
    expect(formatClock(13 * 60 + 5)).toBe('1:05 p. m.');
    expect(formatClock(1440 + 75)).toBe('1:15 a. m.');
  });

  it('formats durations', () => {
    expect(formatDuration(42)).toBe('42 min');
    expect(formatDuration(60)).toBe('1 h');
    expect(formatDuration(95.4)).toBe('1 h 35 min');
  });

  const weekdayMorning: ServiceWindow[] = [{ days: [1, 2, 3, 4, 5], start: '05:00', end: '10:00' }];

  it('finds a running service and the next start when not running', () => {
    const monday = ctxFor(1);
    expect(nextDeparture(weekdayMorning, at('07:00'), monday, 600)).toEqual({ departure: at('07:00'), inService: true });
    expect(nextDeparture(weekdayMorning, at('04:30'), monday, 600)).toEqual({ departure: at('05:00'), inService: false });
    // After the window on Monday, next start is Tuesday 05:00 (within 10 h of 21:00).
    expect(nextDeparture(weekdayMorning, at('21:00'), monday, 600)).toEqual({ departure: at('05:00', 1), inService: false });
    expect(nextDeparture(weekdayMorning, at('12:00'), monday, 600)).toBeNull();
  });

  it('does not run weekday-only services on weekends', () => {
    expect(isRunningAt(weekdayMorning, at('07:00'), ctxFor(6))).toBe(false);
    expect(isRunningAt(weekdayMorning, at('07:00'), ctxFor(0))).toBe(false);
  });

  it('handles overnight windows (Lechucero: Fri and Sat 23:30 → 04:00)', () => {
    const lechucero: ServiceWindow[] = [{ days: [5, 6], start: '23:30', end: '04:00' }];
    expect(isRunningAt(lechucero, at('23:45'), ctxFor(5))).toBe(true); // Friday night
    expect(isRunningAt(lechucero, at('01:00'), ctxFor(6))).toBe(true); // Saturday early morning (Friday's window)
    expect(isRunningAt(lechucero, at('01:00'), ctxFor(0))).toBe(true); // Sunday early morning (Saturday's window)
    expect(isRunningAt(lechucero, at('01:00'), ctxFor(1))).toBe(false); // Monday early morning
    expect(isRunningAt(lechucero, at('23:45'), ctxFor(4))).toBe(false); // Thursday night
  });

  it('treats 24:00 as midnight at the end of the day', () => {
    const feeder: ServiceWindow[] = [{ days: [1, 2, 3, 4, 5, 6], start: '05:30', end: '24:00' }];
    expect(isRunningAt(feeder, at('23:59'), ctxFor(1))).toBe(true);
    expect(isRunningAt(feeder, at('00:30', 1), ctxFor(1))).toBe(false);
  });

  it('describes day sets', () => {
    expect(describeDays([1, 2, 3, 4, 5])).toBe('Lun–Vie');
    expect(describeDays([5, 6])).toBe('Vie y Sáb');
    expect(describeDays([1, 3])).toBe('Lun, Mié');
  });
});

describe('calendar.helper', () => {
  it('computes Easter Sunday', () => {
    expect(easterSunday(2026).toDateString()).toBe(new Date(2026, 3, 5).toDateString());
    expect(easterSunday(2027).toDateString()).toBe(new Date(2027, 2, 28).toDateString());
  });

  it('detects fixed and movable Peruvian holidays', () => {
    expect(holidayName(new Date(2026, 6, 28))).toBe('Fiestas Patrias');
    expect(holidayName(new Date(2026, 3, 3))).toBe('Viernes Santo');
    expect(holidayName(new Date(2026, 3, 6))).toBeNull();
  });

  it('maps holidays to the Sunday schedule only when asked', () => {
    const christmas2026 = new Date(2026, 11, 25); // Friday
    expect(createDayContext(christmas2026, true).dayOfWeek(0)).toBe(0);
    expect(createDayContext(christmas2026, false).dayOfWeek(0)).toBe(5);
    expect(createDayContext(christmas2026, true).dayOfWeek(1)).toBe(6);
  });
});
