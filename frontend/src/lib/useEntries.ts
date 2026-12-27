import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { UnitEntry } from './weekly';

const PAGE = 1000;

export interface DrinkRow extends UnitEntry {
  session_id: string;
  buzz_level: number;
}

export interface SessionRow {
  id: string;
  name: string;
  start_time: string;
  end_time: string | null;
}

// Reads a whole table a page at a time, oldest first.
async function fetchAll<T>(table: string, columns: string, orderBy: string): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order(orderBy, { ascending: true })
      .range(from, from + PAGE - 1);

    if (error) throw error;
    all.push(...(data as T[]));
    if (data.length < PAGE) return all;
  }
}

// Every drink and session the user has logged.
export function useEntries() {
  const [data, setData] = useState<{ entries: DrinkRow[]; sessions: SessionRow[] } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([
      fetchAll<DrinkRow>('drinks', 'session_id, units, buzz_level, timestamp', 'timestamp'),
      fetchAll<SessionRow>('sessions', 'id, name, start_time, end_time', 'start_time'),
    ])
      .then(([entries, sessions]) => setData({ entries, sessions }))
      .catch(err => {
        console.error('Error loading drinks:', err);
        setError(true);
      });
  }, []);

  return { entries: data?.entries ?? null, sessions: data?.sessions ?? [], error };
}
