import { TimelineSession } from '../timeline/TimelineSession';

export class RecoveryManager {
  async checkForOrphanedDrafts(): Promise<TimelineSession[]> { return []; }
  async recoverSession(_sessionId: string): Promise<TimelineSession | null> { return null; }
  async discardDraft(_sessionId: string): Promise<void> {}
}
