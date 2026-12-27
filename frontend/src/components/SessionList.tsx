import { Link } from 'react-router-dom';
import { formatUnits } from '../lib/weekly';

export interface SessionSummaryRow {
  id: string;
  name: string;
  start: Date;
  live: boolean;
  drinks: number;
  units: number;
  drinksPerHour: number;
  peakBuzz: number;
}

export function SessionList({ rows }: { rows: SessionSummaryRow[] }) {
  if (!rows.length) return <p className="text-sm text-gray-400">No sessions in this period.</p>;

  return (
    <ul className="divide-y divide-gray-700">
      {rows.map(row => (
        <li key={row.id}>
          <Link to={row.live ? `/session/${row.id}` : `/session/${row.id}/summary`} className="block py-3 hover:bg-gray-700/40">
            <p className="font-medium">
              {row.name}
              <span className="text-sm font-normal text-gray-400">
                {' '}{row.start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                {row.live && ', in progress'}
              </span>
            </p>
            <dl className="mt-1 grid grid-cols-4 gap-2 text-sm">
              {[
                ['Drinks', row.drinks],
                ['Units', formatUnits(row.units)],
                ['Drinks/hr', row.drinksPerHour.toFixed(1)],
                ['Peak buzz', `${row.peakBuzz}/10`],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-gray-400">{label}</dt>
                  <dd className="tabular-nums font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
