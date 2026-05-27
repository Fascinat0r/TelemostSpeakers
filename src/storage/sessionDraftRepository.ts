import { TimelineSession } from '../timeline/TimelineSession';

const DRAFT_KEY_PREFIX = 'telemost_draft_';

export class SessionDraftRepository {
  async saveDraft(session: TimelineSession): Promise<void> {
    try {
      localStorage.setItem(
        `${DRAFT_KEY_PREFIX}${session.sessionId}`,
        JSON.stringify(session)
      );
    } catch {
      // Storage full — ignore
    }
  }

  async loadDraft(sessionId: string): Promise<TimelineSession | null> {
    try {
      const raw = localStorage.getItem(`${DRAFT_KEY_PREFIX}${sessionId}`);
      if (!raw) return null;
      return JSON.parse(raw) as TimelineSession;
    } catch {
      return null;
    }
  }

  async deleteDraft(sessionId: string): Promise<void> {
    localStorage.removeItem(`${DRAFT_KEY_PREFIX}${sessionId}`);
  }

  async listDrafts(): Promise<string[]> {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(DRAFT_KEY_PREFIX)) {
        keys.push(key.slice(DRAFT_KEY_PREFIX.length));
      }
    }
    return keys;
  }
}
