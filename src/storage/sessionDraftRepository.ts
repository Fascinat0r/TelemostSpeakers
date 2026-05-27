import { TimelineSession } from '../timeline/TimelineSession';

export class SessionDraftRepository {
  async saveDraft(session: TimelineSession): Promise<void> {}
  async loadDraft(sessionId: string): Promise<TimelineSession | null> { return null; }
  async deleteDraft(sessionId: string): Promise<void> {}
  async listDrafts(): Promise<string[]> { return []; }
}
