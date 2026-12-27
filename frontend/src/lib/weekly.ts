// NHS low-risk guidance: not regularly more than 14 units a week,
// spread over 3 or more days.
export const WEEKLY_LIMIT = 14;
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface UnitEntry {
  units: number;
  timestamp: string;
}

export interface Week {
  start: Date;
  total: number;
  days: number[]; // units per day, Monday first
}

export function startOfWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

// Oldest week first; the last one is the current week.
export function buildWeeks(entries: UnitEntry[], count: number, now = new Date()): Week[] {
  const first = addDays(startOfWeek(now), -7 * (count - 1));
  const weeks: Week[] = Array.from({ length: count }, (_, i) => ({
    start: addDays(first, i * 7),
    total: 0,
    days: [0, 0, 0, 0, 0, 0, 0],
  }));

  for (const entry of entries) {
    const time = new Date(entry.timestamp);
    const monday = startOfWeek(time).getTime();
    const week = weeks.find(w => w.start.getTime() === monday);
    if (!week) continue;
    week.total += entry.units;
    week.days[(time.getDay() + 6) % 7] += entry.units;
  }
  return weeks;
}

export const formatUnits = (units: number) => units.toFixed(1).replace(/\.0$/, '');
