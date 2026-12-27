import { useState } from 'react';
import { dayKey, DayTotals, daysIn, Period, unitsOn } from '../lib/periods';
import { DAY_NAMES, formatUnits } from '../lib/weekly';

interface Props {
  period: Period;
  start: Date;
  totals: DayTotals;
  first: Date | null;
  today: Date;
  onSelectMonth: (month: Date) => void;
}

// More units, stronger amber.
const shade = (units: number) =>
  units > 6 ? 'bg-amber-400 text-gray-900'
  : units > 3 ? 'bg-amber-600 text-gray-900'
  : 'bg-amber-800 text-white';

const blanksBefore = (date: Date) => (date.getDay() + 6) % 7;

export function DrinkCalendar({ period, start, totals, first, today, onSelectMonth }: Props) {
  const [picked, setPicked] = useState<string | null>(null);

  const cell = (day: Date, compact: boolean) => {
    const units = unitsOn(totals, day);
    const tracked = first !== null && day >= first && day <= today;
    const status = units > 0 ? `${formatUnits(units)} units` : tracked ? 'no drinks' : 'no data';
    const description = `${day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}: ${status}`;
    const style = units > 0 ? shade(units) : tracked ? 'bg-gray-700 text-gray-300' : 'text-gray-500';
    const ring = dayKey(day) === dayKey(today) ? 'ring-2 ring-gray-100' : '';

    return (
      <button
        key={dayKey(day)}
        type="button"
        title={description}
        aria-label={description}
        onClick={() => setPicked(description)}
        className={`${style} ${ring} ${compact ? 'aspect-square rounded-sm' : 'h-14 rounded-lg flex flex-col items-center justify-center'}`}
      >
        {!compact && (
          <>
            <span className="text-xs">{day.getDate()}</span>
            {units > 0 && <span className="text-sm font-bold">{formatUnits(units)}</span>}
          </>
        )}
      </button>
    );
  };

  const grid = (days: Date[], compact: boolean) => (
    <div className={`grid grid-cols-7 ${compact ? 'gap-0.5' : 'gap-1'}`}>
      {!compact && DAY_NAMES.map(d => <span key={d} className="text-center text-xs text-gray-400">{d}</span>)}
      {Array.from({ length: blanksBefore(days[0]) }, (_, i) => <span key={i} />)}
      {days.map(d => cell(d, compact))}
    </div>
  );

  return (
    <div>
      {period === 'year' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {Array.from({ length: 12 }, (_, m) => {
            const month = new Date(start.getFullYear(), m, 1);
            const days = daysIn('month', month);
            const drank = days.filter(d => unitsOn(totals, d) > 0).length;
            return (
              <div key={m}>
                <button type="button" onClick={() => onSelectMonth(month)} className="mb-1 text-sm font-semibold hover:text-amber-300">
                  {month.toLocaleDateString(undefined, { month: 'short' })}
                  <span className="font-normal text-gray-400"> {drank} {drank === 1 ? 'day' : 'days'}</span>
                </button>
                {grid(days, true)}
              </div>
            );
          })}
        </div>
      ) : (
        grid(daysIn(period, start), false)
      )}

      {period === 'year' && <p className="mt-3 text-sm text-gray-300" aria-live="polite">{picked ?? 'Tap a day to see its units.'}</p>}

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-400">
        {[['bg-amber-800', 'Up to 3 units'], ['bg-amber-600', '3 to 6'], ['bg-amber-400', 'Over 6'], ['bg-gray-700', 'No drinks']].map(([color, label]) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className={`w-3 h-3 rounded-sm ${color}`} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
