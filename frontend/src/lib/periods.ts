import { addDays, startOfWeek, UnitEntry, WEEKLY_LIMIT } from './weekly';

export type Period = 'week' | 'month' | 'year';
export type DayTotals = Map<string, number>;

export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function dayTotals(entries: UnitEntry[]): DayTotals {
  const totals: DayTotals = new Map();
  for (const entry of entries) {
    const key = dayKey(new Date(entry.timestamp));
    totals.set(key, (totals.get(key) ?? 0) + entry.units);
  }
  return totals;
}

export function periodStart(period: Period, date: Date): Date {
  if (period === 'week') return startOfWeek(date);
  return new Date(date.getFullYear(), period === 'month' ? date.getMonth() : 0, 1);
}

// Moves a period start backwards or forwards by whole periods.
export function shift(period: Period, start: Date, by: number): Date {
  if (period === 'week') return addDays(start, 7 * by);
  if (period === 'month') return new Date(start.getFullYear(), start.getMonth() + by, 1);
  return new Date(start.getFullYear() + by, 0, 1);
}

export function daysIn(period: Period, start: Date): Date[] {
  const end = shift(period, start, 1);
  const days: Date[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) days.push(d);
  return days;
}

export const unitsOn = (totals: DayTotals, day: Date) => totals.get(dayKey(day)) ?? 0;

export const sumDays = (totals: DayTotals, days: Date[]) =>
  days.reduce((sum, d) => sum + unitsOn(totals, d), 0);

// The weekly NHS limit pro-rated to the length of the period.
export const limitFor = (period: Period, start: Date) =>
  (WEEKLY_LIMIT / 7) * daysIn(period, start).length;

// Days in the period that can be judged: not in the future, and not before
// the first drink ever logged (there is no data about those).
export function trackedDays(days: Date[], first: Date | null, today: Date) {
  if (!first) return [];
  return days.filter(d => d >= first && d <= today);
}

export function periodLabel(period: Period, start: Date, short = false): string {
  if (period === 'year') return String(start.getFullYear());
  if (period === 'month') {
    return start.toLocaleDateString(undefined, short ? { month: 'short' } : { month: 'long', year: 'numeric' });
  }
  const day = start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return short ? day : `Week of ${day} ${start.getFullYear()}`;
}
