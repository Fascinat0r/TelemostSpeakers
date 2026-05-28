import { useState, useEffect } from 'react';
import type { ActiveTabSession, AllSessionsResponse } from '../browser/runtimeMessages';

export function useTabSessions(): ActiveTabSession[] {
  const [sessions, setSessions] = useState<ActiveTabSession[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function fetch() {
      try {
        const resp = await browser.runtime.sendMessage({ type: 'GET_ALL_SESSIONS' }) as AllSessionsResponse;
        if (!cancelled) setSessions(resp?.sessions ?? []);
      } catch {
        // Background not ready yet
      }
    }

    fetch();
    const id = setInterval(fetch, 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return sessions;
}
