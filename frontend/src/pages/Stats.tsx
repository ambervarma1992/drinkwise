import { LAST_WEEK, THIS_WEEK, WeekCompareChart, WeeklyLineChart } from '../components/Charts';
import { useWeeks } from '../lib/useWeeks';
import { addDays, DAY_NAMES, formatUnits, WEEKLY_LIMIT } from '../lib/weekly';

export function Stats() {
  const { weeks, error } = useWeeks(12);

  if (error) return <p role="alert" className="text-center py-12 text-red-300">Couldn't load your stats. Refresh to try again.</p>;
  if (!weeks) return <p className="text-center py-12 text-gray-400">Loading your stats…</p>;

  const current = weeks[weeks.length - 1];
  const previous = weeks[weeks.length - 2];
  const today = (new Date().getDay() + 6) % 7;
  // Compare like with like: last week up to the same weekday.
  const previousSoFar = previous.days.slice(0, today + 1).reduce((a, b) => a + b, 0);
  const change = current.total - previousSoFar;
  const drinkFree = current.days.slice(0, today + 1).filter(d => d === 0).length;
  const past = weeks.slice(0, -1);
  const within = past.filter(w => w.total <= WEEKLY_LIMIT).length;
  const average = past.slice(-4).reduce((sum, w) => sum + w.total, 0) / 4;

  const facts = [
    {
      label: `Compared with last ${DAY_NAMES[today]}`,
      value: change === 0 ? 'Same' : `${change > 0 ? '▲' : '▼'} ${formatUnits(Math.abs(change))}`,
      note: change === 0 ? 'as last week so far' : `units ${change > 0 ? 'more' : 'fewer'} than last week so far`,
    },
    { label: 'Drink-free days', value: drinkFree, note: `of ${today + 1} so far this week` },
    { label: 'Weeks within limit', value: `${within} of ${past.length}`, note: 'before this week' },
    { label: '4-week average', value: formatUnits(average), note: 'units a week' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="page-title">Stats</h1>
        <p className="mt-1 text-gray-400">
          The NHS advises not regularly drinking more than {WEEKLY_LIMIT} units a week, spread over 3 or more days.
        </p>
      </header>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5">
        {facts.map(f => (
          <div key={f.label}>
            <dt className="text-sm text-gray-400">{f.label}</dt>
            <dd className="font-display text-3xl font-bold">{f.value}</dd>
            <dd className="text-xs text-gray-400">{f.note}</dd>
          </div>
        ))}
      </dl>

      <section className="panel">
        <h2 className="section-title mb-3">Weekly units, last 12 weeks</h2>
        <WeeklyLineChart weeks={weeks} />
        <p className="mt-2 text-xs text-gray-400">The last point is this week so far. Weeks with nothing logged show as 0.</p>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-gray-300">Show as a table</summary>
          <table className="w-full mt-2 tabular-nums">
            <thead><tr className="text-left text-gray-400"><th>Week starting</th><th>Units</th></tr></thead>
            <tbody>
              {[...weeks].reverse().map(w => (
                <tr key={w.start.getTime()} className="border-t border-gray-700">
                  <td className="py-1">{w.start.toLocaleDateString()}</td>
                  <td>{formatUnits(w.total)}{w.total > WEEKLY_LIMIT && ' (over limit)'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="panel">
        <h2 className="section-title">This week vs last week</h2>
        <div className="flex gap-4 my-2 text-sm text-gray-300">
          {[
            { color: LAST_WEEK, label: `Last week (${formatUnits(previous.total)})`, from: previous.start },
            { color: THIS_WEEK, label: `This week (${formatUnits(current.total)})`, from: current.start },
          ].map(s => (
            <span key={s.label} className="flex items-center gap-2" title={`${s.from.toLocaleDateString()} to ${addDays(s.from, 6).toLocaleDateString()}`}>
              <span className="w-3 h-3 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
        <WeekCompareChart current={current} previous={previous} />
      </section>
    </div>
  );
}
