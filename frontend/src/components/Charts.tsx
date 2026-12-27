import { useEffect, useRef, useState } from 'react';
import { DAY_NAMES, formatUnits, Week, WEEKLY_LIMIT } from '../lib/weekly';

const HEIGHT = 240;
const TOP = 16;
const BOTTOM = 28;
const LEFT = 32;
const RIGHT = 20;
export const THIS_WEEK = '#c98500';
export const LAST_WEEK = '#3987e5';

const shortDate = (date: Date) =>
  date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

function scale(max: number) {
  const step = [2, 5, 10, 20, 50, 100, 200].find(s => max / s <= 4) ?? 500;
  const top = Math.ceil(max / step) * step;
  const y = (v: number) => TOP + (HEIGHT - TOP - BOTTOM) * (1 - v / top);
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  return { y, ticks };
}

function Grid({ ticks, y, width }: { ticks: number[]; y: (v: number) => number; width: number }) {
  return (
    <>
      {ticks.map(t => (
        <g key={t}>
          <line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} className="stroke-gray-700" />
          <text x={LEFT - 6} y={y(t) + 4} textAnchor="end" className="fill-gray-400 text-xs">{t}</text>
        </g>
      ))}
    </>
  );
}

function Tooltip({ x, width, children }: { x: number; width: number; children: React.ReactNode }) {
  return (
    <div
      className="absolute top-0 pointer-events-none rounded-lg bg-gray-900 border border-gray-600 px-3 py-2 text-xs whitespace-nowrap"
      style={x > width / 2 ? { right: width - x + 8 } : { left: x + 8 }}
    >
      {children}
    </div>
  );
}

export function WeeklyLineChart({ weeks }: { weeks: Week[] }) {
  const { ref, width } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const { y, ticks } = scale(Math.max(WEEKLY_LIMIT * 1.25, ...weeks.map(w => w.total)));
  const step = (width - LEFT - RIGHT - 12) / (weeks.length - 1);
  const x = (i: number) => LEFT + 6 + i * step;
  const labelEvery = Math.ceil(56 / step);

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setActive(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Units per week compared with the 14 unit NHS limit">
        <Grid ticks={ticks} y={y} width={width} />
        <line x1={LEFT} x2={width - RIGHT} y1={y(WEEKLY_LIMIT)} y2={y(WEEKLY_LIMIT)} className="stroke-red-300" strokeWidth={2} strokeDasharray="6 4" />
        <polyline points={weeks.map((w, i) => `${x(i)},${y(w.total)}`).join(' ')} fill="none" stroke={THIS_WEEK} strokeWidth={2} strokeLinejoin="round" />
        <text x={width - RIGHT} y={y(WEEKLY_LIMIT) - 6} textAnchor="end" className="fill-red-300 stroke-gray-800 text-xs" strokeWidth={4} paintOrder="stroke">NHS limit: 14</text>
        {weeks.map((w, i) => (
          <g key={w.start.getTime()}>
            <circle cx={x(i)} cy={y(w.total)} r={active === i ? 6 : 4} fill={THIS_WEEK} className="stroke-gray-800" strokeWidth={2} />
            {(weeks.length - 1 - i) % labelEvery === 0 && (
              <text x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-gray-400 text-xs">{shortDate(w.start)}</text>
            )}
            <rect
              x={x(i) - step / 2} y={0} width={step} height={HEIGHT} fill="transparent" tabIndex={0}
              aria-label={`Week of ${shortDate(w.start)}: ${formatUnits(w.total)} units`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}
            />
          </g>
        ))}
      </svg>
      {active !== null && (
        <Tooltip x={x(active)} width={width}>
          <p className="text-gray-400">Week of {shortDate(weeks[active].start)}</p>
          <p className="font-semibold text-base">{formatUnits(weeks[active].total)} units</p>
          <p className="text-gray-400">{weeks[active].total > WEEKLY_LIMIT ? '▲ Over the limit' : 'Within the limit'}</p>
        </Tooltip>
      )}
    </div>
  );
}

export function WeekCompareChart({ current, previous }: { current: Week; previous: Week }) {
  const { ref, width } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const { y, ticks } = scale(Math.max(4, ...current.days, ...previous.days));
  const slot = (width - LEFT - RIGHT) / 7;
  const bar = Math.min(20, (slot - 10) / 2);
  const center = (i: number) => LEFT + slot * (i + 0.5);

  const column = (value: number, left: number, color: string) => {
    if (value <= 0) return null;
    const top = y(value);
    const h = y(0) - top;
    const r = Math.min(4, h, bar / 2);
    return (
      <path fill={color} d={`M${left},${y(0)}v${-(h - r)}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${h - r}z`} />
    );
  };

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setActive(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Units per day, this week compared with last week">
        <Grid ticks={ticks} y={y} width={width} />
        {DAY_NAMES.map((day, i) => (
          <g key={day}>
            {column(previous.days[i], center(i) - bar - 1, LAST_WEEK)}
            {column(current.days[i], center(i) + 1, THIS_WEEK)}
            <text x={center(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-gray-400 text-xs">{day}</text>
            <rect
              x={center(i) - slot / 2} y={0} width={slot} height={HEIGHT} fill="transparent" tabIndex={0}
              aria-label={`${day}: ${formatUnits(current.days[i])} units this week, ${formatUnits(previous.days[i])} last week`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}
            />
          </g>
        ))}
      </svg>
      {active !== null && (
        <Tooltip x={center(active)} width={width}>
          <p className="text-gray-400">{DAY_NAMES[active]}</p>
          <p>This week: <b>{formatUnits(current.days[active])}</b></p>
          <p>Last week: <b>{formatUnits(previous.days[active])}</b></p>
        </Tooltip>
      )}
    </div>
  );
}
