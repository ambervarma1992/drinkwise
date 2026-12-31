// Saving changes to a session that has already ended.
import { insertDrinks } from './insertDrinks';
import { supabase } from './supabase';

export interface EditableDrink {
  id: string | null; // null until saved
  drink_name: string;
  units: string;
  buzz_level: number;
  timestamp: string | null;
}

export interface OriginalSession {
  id: string;
  user_id: string;
  start_time: string;
  end_time: string;
}

export interface SessionChanges {
  name: string;
  start: Date;
  end: Date;
  drinks: EditableDrink[];
  peakBuzz: number;
  removedIds: string[];
}

const peakOf = (drinks: EditableDrink[]) => Math.max(0, ...drinks.map(d => d.buzz_level));

// Applies a new peak buzz without flattening a recorded rise and fall.
export function applyPeak(drinks: EditableDrink[], peak: number): EditableDrink[] {
  const oldPeak = peakOf(drinks);
  if (peak === oldPeak) return drinks;
  const allSame = drinks.every(d => d.buzz_level === oldPeak);
  return drinks.map(d => ({
    ...d,
    buzz_level: allSame || d.buzz_level === oldPeak ? peak : Math.min(d.buzz_level, peak),
  }));
}

// Moves drink times with the session: same distance from the start, squeezed
// only if the session got too short to hold them. New drinks go at the end.
export function retime(drinks: EditableDrink[], original: OriginalSession, start: Date, end: Date) {
  const oldStart = new Date(original.start_time).getTime();
  const offsets = drinks.map(d => (d.timestamp ? new Date(d.timestamp).getTime() - oldStart : null));
  const latest = Math.max(0, ...offsets.map(o => o ?? 0));
  const length = end.getTime() - start.getTime();
  const squeeze = latest > length ? length / latest : 1;

  return drinks.map((d, i) => {
    const offset = offsets[i];
    const time = start.getTime() + (offset === null ? Math.min(latest * squeeze, length) : offset * squeeze);
    return { ...d, timestamp: new Date(time).toISOString() };
  });
}

// The database can refuse a change without raising an error, so check that a row came back.
function mustChange(result: { data: unknown[] | null; error: unknown }) {
  if (result.error) throw result.error;
  if (!result.data?.length) throw new Error('not allowed');
}

export async function saveSession(original: OriginalSession, changes: SessionChanges) {
  const drinks = retime(applyPeak(changes.drinks, changes.peakBuzz), original, changes.start, changes.end);
  const row = (d: (typeof drinks)[number]) => ({
    units: Number(Number(d.units).toFixed(2)),
    buzz_level: d.buzz_level,
    timestamp: d.timestamp,
  });

  mustChange(await supabase
    .from('sessions')
    .update({ name: changes.name, start_time: changes.start.toISOString(), end_time: changes.end.toISOString() })
    .eq('id', original.id)
    .select('id'));

  for (const d of drinks) {
    if (!d.id) continue;
    // drink_name is sent only if it has one, so older databases still work
    const values = d.drink_name ? { ...row(d), drink_name: d.drink_name } : row(d);
    mustChange(await supabase.from('drinks').update(values).eq('id', d.id).select('id'));
  }

  const added = drinks.filter(d => !d.id);
  if (added.length) {
    const { error } = await insertDrinks(added.map(d => ({
      ...row(d),
      session_id: original.id,
      user_id: original.user_id,
      drink_name: d.drink_name || 'Standard Drink',
    })));
    if (error) throw error;
  }

  // Removals go last, so a failure earlier never loses a drink
  for (const id of changes.removedIds) {
    mustChange(await supabase.from('drinks').delete().eq('id', id).select('id'));
  }
}
