import { useMemo, useState } from 'react';
import { CompareChart, PREVIOUS_PERIOD, THIS_PERIOD, TrendChart } from '../components/Charts';
import { DrinkCalendar } from '../components/DrinkCalendar';
import { SessionList } from '../components/SessionList';
import { sessionStats } from '../lib/sessions';
import {
  dayTotals, daysIn, limitFor, Period, periodLabel, periodStart, shift, sumDays, trackedDays, unitsOn,
} from '../lib/periods';
import { useEntries } from '../lib/useEntries';
import { DAY_NAMES, formatUnits, WEEKLY_LIMIT } from '../lib/weekly';

const PERIODS: Period[] = ['week', 'month', 'year'];
const TREND_LENGTH = { week: 12, month: 12, year: 5 };

export function Stats() {
  const { entries, sessions, error } = useEntries();
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(new Date());
  const totals = useMemo(() => dayTotals(entries ?? []), [entries]);

  if (error) return <p role="alert" className="text-center py-12 text-red-300">Couldn't load your stats. Refresh to try again.</p>;
  if (!entries) return <p className="text-center py-12 text-gray-400">Loading your stats…</p>;

  const today = startOfDay(new Date());
  const first = entries.length ? startOfDay(new Date(entries[0].timestamp)) : null;
  const start = periodStart(period, anchor);
  const previousStart = shift(period, start, -1);
  const isCurrent = start.getTime() === periodStart(period, today).getTime();

  const days = daysIn(period, start);
  const tracked = trackedDays(days, first, today);
  const drank = tracked.filter(d => unitsOn(totals, d) > 0).length;
  const total = sumDays(totals, days);

  // While a period is still running, compare it with the same stretch of the one before.
  const previousDays = daysIn(period, previousStart);
  const comparable = isCurrent ? previousDays.slice(0, days.filter(d => d <= today).length) : previousDays;
  const previousTracked = trackedDays(comparable, first, today);
  const change = total - sumDays(totals, comparable);
  const previousDrank = previousTracked.filter(d => unitsOn(totals, d) > 0).length;
  const limit = limitFor(period, start);

  const trend = Array.from({ length: TREND_LENGTH[period] }, (_, i) => shift(period, start, i - TREND_LENGTH[period] + 1))
    // Leave out periods from before the first entry
    .filter(s => s.getTime() === start.getTime() || (first !== null && s >= periodStart(period, first)))
    .map(s => ({
      label: periodLabel(period, s, true),
      title: periodLabel(period, s),
      value: sumDays(totals, daysIn(period, s)),
      limit: limitFor(period, s),
    }));

  // Bars compare days of a week, seven-day blocks of a month, or months of a year.
  const buckets = (from: Date): number[] => {
    const all = daysIn(period, from);
    if (period === 'week') return all.map(d => unitsOn(totals, d));
    if (period === 'month') return [0, 7, 14, 21, 28].map(i => sumDays(totals, all.slice(i, i + 7)));
    return Array.from({ length: 12 }, (_, m) => sumDays(totals, daysIn('month', new Date(from.getFullYear(), m, 1))));
  };
  const bucketLabels =
    period === 'week' ? DAY_NAMES
    : period === 'month' ? ['1–7', '8–14', '15–21', '22–28', '29+']
    : Array.from({ length: 12 }, (_, m) => new Date(2000, m, 1).toLocaleDateString(undefined, { month: 'short' }));

  // Sessions that started in this period, newest first; empty ones are ignored.
  const end = shift(period, start, 1);
  const rows = sessions
    .filter(s => new Date(s.start_time) >= start && new Date(s.start_time) < end)
    .map(s => ({
      id: s.id,
      name: s.name,
      start: new Date(s.start_time),
      live: !s.end_time,
      ...sessionStats(s, entries.filter(e => e.session_id === s.id)),
    }))
    .filter(r => r.drinks > 0)
    .reverse();
  const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  // A period shorter than a week counts as one week, so a few days aren't scaled up.
  const weeklyAverage = total / (Math.max(7, tracked.length) / 7);

  const names: [string, string] = [periodLabel(period, start, true), periodLabel(period, previousStart, true)];
  const drankPercent = Math.round((drank / tracked.length) * 100);
  const share = (percent: number) => (tracked.length ? `${percent}% of ${tracked.length} days` : 'no data');

  const facts = [
    { label: 'Days you drank', value: tracked.length ? drank : '–', note: share(drankPercent) },
    { label: 'Sober days', value: tracked.length ? tracked.length - drank : '–', note: share(100 - drankPercent) },
    { label: 'Units', value: formatUnits(total), note: total > limit ? `▲ over the ${Math.round(limit)} limit` : `limit is ${Math.round(limit)}` },
    {
      label: `vs ${periodLabel(period, previousStart, true)}`,
      value: !previousTracked.length ? '–' : Math.abs(change) < 0.05 ? 'Same' : `${change > 0 ? '▲' : '▼'} ${formatUnits(Math.abs(change))}`,
      note: !previousTracked.length
        ? 'nothing to compare yet'
        : `units${isCurrent ? ' by this point' : ''}; drank ${previousDrank} ${previousDrank === 1 ? 'day' : 'days'}`,
    },
  ];
  if (period !== 'week') {
    facts.push({
      label: 'Average units a week',
      value: tracked.length ? formatUnits(weeklyAverage) : '–',
      note: `NHS limit is ${WEEKLY_LIMIT}`,
    });
  }
  facts.push(
    {
      label: 'Drinks an hour',
      value: rows.length ? average(rows.map(r => r.drinksPerHour)).toFixed(1) : '–',
      note: 'average per session',
    },
    {
      label: 'Peak buzz',
      value: rows.length ? `${Math.max(...rows.map(r => r.peakBuzz))}/10` : '–',
      note: rows.length ? `sessions peak at ${average(rows.map(r => r.peakBuzz)).toFixed(1)} on average` : 'no sessions',
    },
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="page-title">Stats</h1>
        <p className="mt-1 text-gray-400">
          The NHS advises not regularly drinking more than {WEEKLY_LIMIT} units a week, spread over 3 or more days.
        </p>
      </header>

      <div className="flex gap-1 p-1 bg-gray-800 rounded-xl" role="group" aria-label="Period">
        {PERIODS.map(p => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            aria-pressed={period === p}
            className={`flex-1 py-2 rounded-lg text-sm font-semibold capitalize ${period === p ? 'btn-primary' : 'text-gray-300 hover:text-white'}`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <button onClick={() => setAnchor(previousStart)} aria-label={`Previous ${period}`} className="w-11 h-11 rounded-lg bg-gray-800 hover:bg-gray-700">←</button>
        <h2 className="section-title">{periodLabel(period, start)}</h2>
        <button onClick={() => setAnchor(shift(period, start, 1))} disabled={isCurrent} aria-label={`Next ${period}`} className="w-11 h-11 rounded-lg bg-gray-800 hover:bg-gray-700 disabled:opacity-30">→</button>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5">
        {facts.map(f => (
          <div key={f.label}>
            <dt className="text-sm text-gray-400">{f.label}</dt>
            <dd className="font-display text-3xl font-bold">{f.value}</dd>
            <dd className="text-xs text-gray-400">{f.note}</dd>
          </div>
        ))}
      </dl>
      {first && first > start && (
        <p className="text-xs text-gray-400">Days before your first entry ({first.toLocaleDateString()}) aren't counted.</p>
      )}

      <section className="panel">
        <h3 className="section-title mb-3">Calendar</h3>
        <DrinkCalendar
          key={`${period}-${start.getTime()}`}
          period={period}
          start={start}
          totals={totals}
          first={first}
          today={today}
          onSelectMonth={month => { setAnchor(month); setPeriod('month'); }}
        />
      </section>

      <section className="panel">
        <h3 className="section-title mb-3">Units per {period}</h3>
        <TrendChart key={period} points={trend} />
        {period !== 'week' && (
          <p className="mt-2 text-xs text-gray-400">The {period}ly limit is the NHS weekly 14 units scaled to the number of days.</p>
        )}
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-gray-300">Show as a table</summary>
          <table className="w-full mt-2 tabular-nums">
            <thead><tr className="text-left text-gray-400"><th>Period</th><th>Units</th></tr></thead>
            <tbody>
              {[...trend].reverse().map(p => (
                <tr key={p.title} className="border-t border-gray-700">
                  <td className="py-1">{p.title}</td>
                  <td>{formatUnits(p.value)}{p.value > p.limit && ' (over limit)'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="panel">
        <h3 className="section-title">{names[0]} vs {names[1]}</h3>
        <div className="flex gap-4 my-2 text-sm text-gray-300">
          {[[PREVIOUS_PERIOD, names[1]], [THIS_PERIOD, names[0]]].map(([color, name]) => (
            <span key={name} className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm" style={{ background: color }} />
              {name}
            </span>
          ))}
        </div>
        <CompareChart key={period} labels={bucketLabels} current={buckets(start)} previous={buckets(previousStart)} names={names} />
      </section>

      <section className="panel">
        <h3 className="section-title mb-2">Sessions</h3>
        <SessionList key={`${period}-${start.getTime()}`} rows={rows} />
      </section>
    </div>
  );
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
