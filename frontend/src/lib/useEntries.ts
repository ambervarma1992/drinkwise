import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { UnitEntry } from './weekly';

const PAGE = 1000;

// Every drink the user has logged, oldest first.
export function useEntries() {
  const [entries, setEntries] = useState<UnitEntry[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    async function load() {
      const all: UnitEntry[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('drinks')
          .select('units, timestamp')
          .order('timestamp', { ascending: true })
          .range(from, from + PAGE - 1);

        if (error) {
          console.error('Error loading drinks:', error);
          setError(true);
          return;
        }
        all.push(...data);
        if (data.length < PAGE) break;
      }
      setEntries(all);
    }
    load();
  }, []);

  return { entries, error };
}
