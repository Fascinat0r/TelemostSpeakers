import { TimelineSession } from '../timeline/TimelineSession';
import { sessionToExport } from '../timeline/timelineSchema';
import { exportToJson } from '../timeline/exportTimelineJson';

const DRAFT_PREFIX = 'telemost_draft_';

export function saveCrashDraft(session: TimelineSession): void {
  try {
    const exported = sessionToExport(session);
    localStorage.setItem(`${DRAFT_PREFIX}${session.sessionId}`, exportToJson(exported));
  } catch {
    // Storage full — ignore
  }
}

export function loadCrashDraft(sessionId: string): TimelineSession | null {
  try {
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${sessionId}`);
    if (!raw) return null;
    return JSON.parse(raw) as TimelineSession;
  } catch {
    return null;
  }
}

export function clearCrashDraft(sessionId: string): void {
  localStorage.removeItem(`${DRAFT_PREFIX}${sessionId}`);
}

export function listAllCrashDraftEntries(): Array<{ sessionId: string; raw: string }> {
  const result: Array<{ sessionId: string; raw: string }> = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(DRAFT_PREFIX)) continue;
    const raw = localStorage.getItem(key);
    if (raw) result.push({ sessionId: key.slice(DRAFT_PREFIX.length), raw });
  }
  return result;
}
