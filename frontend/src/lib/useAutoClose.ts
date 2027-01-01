import { useEffect, useState } from 'react';
import { closeIdleSessions } from './autoClose';

export const SESSIONS_CLOSED = 'sessions-closed';

// Checks on opening the app, on returning to it and every minute while it is open.
// Returns false until the first check is done, so pages don't show a stale session.
export function useAutoClose(userId: string | undefined) {
  const [checkedFor, setCheckedFor] = useState<string>();

  useEffect(() => {
    if (!userId) return;

    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        if (await closeIdleSessions()) window.dispatchEvent(new Event(SESSIONS_CLOSED));
      } catch (error) {
        console.error('Error checking for idle sessions:', error);
      }
    };

    closeIdleSessions()
      .catch(error => console.error('Error checking for idle sessions:', error))
      .finally(() => setCheckedFor(userId));

    const interval = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
    };
  }, [userId]);

  return !userId || checkedFor === userId;
}
