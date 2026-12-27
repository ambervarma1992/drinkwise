import { formatUnits, WEEKLY_LIMIT } from '../lib/weekly';

// One block per unit of the weekly limit.
export function WeekMeter({ total }: { total: number }) {
  const over = total - WEEKLY_LIMIT;

  return (
    <div>
      <p className="font-display">
        <span className="text-6xl font-bold tabular-nums">{formatUnits(total)}</span>
        <span className="text-xl text-gray-400"> of {WEEKLY_LIMIT} units this week</span>
      </p>
      <div
        className="mt-4 grid gap-1"
        style={{ gridTemplateColumns: `repeat(${WEEKLY_LIMIT}, 1fr)` }}
        aria-hidden="true"
      >
        {Array.from({ length: WEEKLY_LIMIT }, (_, i) => (
          <div key={i} className="h-8 rounded bg-gray-700 overflow-hidden">
            <div
              className={`h-full ${over > 0 ? 'bg-red-400' : 'bg-amber-500'}`}
              style={{ width: `${Math.max(0, Math.min(1, total - i)) * 100}%` }}
            />
          </div>
        ))}
      </div>
      <p className={`mt-3 text-sm ${over > 0 ? 'text-red-300' : 'text-gray-400'}`}>
        {over > 0
          ? `▲ ${formatUnits(over)} units over the NHS weekly limit`
          : `${formatUnits(-over)} units left within the NHS weekly limit`}
      </p>
    </div>
  );
}
