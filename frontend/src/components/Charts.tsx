import { useEffect, useRef, useState } from 'react';
import { formatUnits } from '../lib/weekly';

const HEIGHT = 240;
const TOP = 16;
const BOTTOM = 28;
const LEFT = 36;
const RIGHT = 20;
export const THIS_PERIOD = '#c98500';
export const PREVIOUS_PERIOD = '#3987e5';

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([e]) => e.contentRect.width > 0 && setWidth(e.contentRect.width));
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

export interface TrendPoint {
  label: string;
  title: string;
  value: number;
  limit: number;
}

export function TrendChart({ points }: { points: TrendPoint[] }) {
  const { ref, width } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const { y, ticks } = scale(Math.max(...points.map(p => Math.max(p.value, p.limit * 1.25))));
  const single = points.length === 1;
  const step = (width - LEFT - RIGHT - 12) / Math.max(1, points.length - 1);
  const x = (i: number) => (single ? (LEFT + width - RIGHT) / 2 : LEFT + 6 + i * step);
  const labelEvery = Math.ceil(56 / step);
  const last = points[points.length - 1];
  const current = active !== null ? points[active] : null;

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setActive(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Units per period compared with the NHS limit">
        <Grid ticks={ticks} y={y} width={width} />
        <polyline
          points={[`${LEFT},${y(points[0].limit)}`, ...points.map((p, i) => `${x(i)},${y(p.limit)}`), `${width - RIGHT},${y(last.limit)}`].join(' ')}
          fill="none" className="stroke-red-300" strokeWidth={2} strokeDasharray="6 4"
        />
        <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} fill="none" stroke={THIS_PERIOD} strokeWidth={2} strokeLinejoin="round" />
        <text x={width - RIGHT} y={y(last.limit) - 6} textAnchor="end" className="fill-red-300 stroke-gray-800 text-xs" strokeWidth={4} paintOrder="stroke">
          NHS limit: {formatUnits(Math.round(last.limit))}
        </text>
        {points.map((p, i) => (
          <g key={p.title}>
            <circle cx={x(i)} cy={y(p.value)} r={active === i ? 6 : 4} fill={THIS_PERIOD} className="stroke-gray-800" strokeWidth={2} />
            {(points.length - 1 - i) % labelEvery === 0 && (
              <text x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-gray-400 text-xs">{p.label}</text>
            )}
            <rect
              x={x(i) - step / 2} y={0} width={step} height={HEIGHT} fill="transparent" tabIndex={0}
              aria-label={`${p.title}: ${formatUnits(p.value)} units`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}
            />
          </g>
        ))}
      </svg>
      {current && active !== null && (
        <Tooltip x={x(active)} width={width}>
          <p className="text-gray-400">{current.title}</p>
          <p className="font-semibold text-base">{formatUnits(current.value)} units</p>
          <p className="text-gray-400">{current.value > current.limit ? '▲ Over the limit' : 'Within the limit'}</p>
        </Tooltip>
      )}
    </div>
  );
}

interface CompareProps {
  labels: string[];
  current: number[];
  previous: number[];
  names: [string, string]; // current, previous
}

export function CompareChart({ labels, current, previous, names }: CompareProps) {
  const { ref, width } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const { y, ticks } = scale(Math.max(4, ...current, ...previous));
  const slot = (width - LEFT - RIGHT) / labels.length;
  const bar = Math.max(3, Math.min(20, (slot - 6) / 2));
  const center = (i: number) => LEFT + slot * (i + 0.5);

  const column = (value: number, left: number, color: string) => {
    if (value <= 0) return null;
    const h = y(0) - y(value);
    const r = Math.min(4, h, bar / 2);
    return (
      <path fill={color} d={`M${left},${y(0)}v${-(h - r)}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${h - r}z`} />
    );
  };

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setActive(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label={`Units, ${names[0]} compared with ${names[1]}`}>
        <Grid ticks={ticks} y={y} width={width} />
        {labels.map((label, i) => (
          <g key={label}>
            {column(previous[i], center(i) - bar - 1, PREVIOUS_PERIOD)}
            {column(current[i], center(i) + 1, THIS_PERIOD)}
            <text x={center(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-gray-400 text-xs">
              {slot < 30 ? label.slice(0, 1) : label}
            </text>
            <rect
              x={center(i) - slot / 2} y={0} width={slot} height={HEIGHT} fill="transparent" tabIndex={0}
              aria-label={`${label}: ${formatUnits(current[i])} units in ${names[0]}, ${formatUnits(previous[i])} in ${names[1]}`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}
            />
          </g>
        ))}
      </svg>
      {active !== null && active < labels.length && (
        <Tooltip x={center(active)} width={width}>
          <p className="text-gray-400">{labels[active]}</p>
          <p>{names[0]}: <b>{formatUnits(current[active])}</b></p>
          <p>{names[1]}: <b>{formatUnits(previous[active])}</b></p>
        </Tooltip>
      )}
    </div>
  );
}
