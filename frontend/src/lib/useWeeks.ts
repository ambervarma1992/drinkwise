import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { addDays, buildWeeks, startOfWeek, UnitEntry, Week } from './weekly';

const PAGE = 1000;

export function useWeeks(count: number) {
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    async function load() {
      const since = addDays(startOfWeek(new Date()), -7 * (count - 1)).toISOString();
      const entries: UnitEntry[] = [];

      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('drinks')
          .select('units, timestamp')
          .gte('timestamp', since)
          .order('timestamp', { ascending: true })
          .range(from, from + PAGE - 1);

        if (error) {
          console.error('Error loading weekly stats:', error);
          setError(true);
          return;
        }
        entries.push(...data);
        if (data.length < PAGE) break;
      }
      setWeeks(buildWeeks(entries, count));
    }
    load();
  }, [count]);

  return { weeks, error };
}
