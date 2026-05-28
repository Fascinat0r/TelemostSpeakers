import { listAllCrashDraftEntries, clearCrashDraft } from './crashDraft';
import { sessionToExport } from '../timeline/timelineSchema';
import { exportToJson } from '../timeline/exportTimelineJson';
import { downloadJsonFile } from '../browser/downloadFile';
import { TIMELINE_FILE_PREFIX } from '../app/constants';

const MAX_DRAFT_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

export class RecoveryManager {
  async checkForOrphanedDrafts(currentSessionId: string): Promise<void> {
    const entries = listAllCrashDraftEntries();
    for (const { sessionId, raw } of entries) {
      if (sessionId === currentSessionId) continue;
      try {
        const session = JSON.parse(raw);
        if (session.status !== 'recording' && session.status !== 'partial') continue;
        const age = Date.now() - (session.stoppedAt ?? session.startedAt ?? 0);
        if (age > MAX_DRAFT_AGE_MS) {
          clearCrashDraft(sessionId);
          continue;
        }
        // Export as partial
        const exported = sessionToExport(session);
        const json = exportToJson(exported);
        const now = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        downloadJsonFile(`${TIMELINE_FILE_PREFIX}-partial-${now}-${sessionId}.json`, json);
        clearCrashDraft(sessionId);
      } catch {
        clearCrashDraft(sessionId);
      }
    }
  }
}
