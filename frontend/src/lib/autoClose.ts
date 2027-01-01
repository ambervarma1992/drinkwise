import { supabase } from './supabase';

const IDLE_LIMIT = 3 * 60 * 60 * 1000;
const resumedKey = (id: string) => `resumed:${id}`;

// Resuming an old session counts as activity, or it would be ended again at once.
export function markResumed(id: string) {
  localStorage.setItem(resumedKey(id), String(Date.now()));
}

// Ends every session with no drink for 3 hours, as of its last drink, so the
// idle time isn't counted. Returns how many were ended.
export async function closeIdleSessions(): Promise<number> {
  const { data, error } = await supabase
    .from('sessions')
    .select('id, start_time, drinks (timestamp)')
    .eq('is_active', true);

  if (error) {
    console.error('Error checking for idle sessions:', error);
    return 0;
  }

  let closed = 0;
  for (const session of data) {
    const start = new Date(session.start_time).getTime();
    const lastDrink = Math.max(start, ...session.drinks.map(d => new Date(d.timestamp).getTime()));
    const lastActivity = Math.max(lastDrink, Number(localStorage.getItem(resumedKey(session.id))) || 0);
    if (Date.now() - lastActivity < IDLE_LIMIT) continue;

    const { error: updateError } = await supabase
      .from('sessions')
      .update({ is_active: false, end_time: new Date(lastDrink).toISOString() })
      .eq('id', session.id);

    if (updateError) console.error('Error ending idle session:', updateError);
    else closed += 1;
  }
  return closed;
}
