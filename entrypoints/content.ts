import { RecordingWatcher } from '../src/telemost/RecordingWatcher';
import { SpeakerWatcher } from '../src/telemost/SpeakerWatcher';
import { TimelineRecorder } from '../src/timeline/TimelineRecorder';
import { createTimelineSession } from '../src/timeline/TimelineSession';
import { sessionToExport } from '../src/timeline/timelineSchema';
import { exportToJson } from '../src/timeline/exportTimelineJson';
import { downloadJsonFile } from '../src/browser/downloadFile';
import { getCurrentTabId } from '../src/browser/tabIdentity';
import { sendToBackground } from '../src/browser/runtimeMessages';
import type { SessionHeartbeatPayload } from '../src/browser/runtimeMessages';
import { RecoveryManager } from '../src/resilience/recoveryManager';
import { saveCrashDraft } from '../src/resilience/crashDraft';
import { HEARTBEAT_INTERVAL_MS, SPEAKER_DEBOUNCE_MS, TIMELINE_FILE_PREFIX } from '../src/app/constants';
import { debugLog } from '../src/diagnostics/debugLog';

export default defineContentScript({
  matches: [
    'https://telemost.yandex.ru/j/*',
    ...(import.meta.env.VITE_E2E_TEST === 'true' ? ['http://localhost:*/j/*'] : []),
  ],
  async main() {
    // Get real tabId from background; fall back to timestamp approximation
    const realTabId = (await getCurrentTabId()) ?? Date.now();
    const session = createTimelineSession(realTabId, location.href);
    const recorder = new TimelineRecorder(session);

    // Export any drafts left by previous crashed/closed sessions
    const recoveryManager = new RecoveryManager();
    await recoveryManager.checkForOrphanedDrafts(session.sessionId);

    const recordingWatcher = new RecordingWatcher();
    const speakerWatcher = new SpeakerWatcher();
    let heartbeatId: ReturnType<typeof setInterval> | null = null;

    function buildHeartbeatPayload(): SessionHeartbeatPayload {
      const s = recorder.getSession();
      return {
        sessionId: s.sessionId,
        meetingUrl: location.href,
        isRecording: s.status === 'recording',
        eventsCount: s.intervals.length,
        startedAt: s.startedAt,
      };
    }

    function sendHeartbeat(): void {
      saveCrashDraft(recorder.getSession());
      sendToBackground({ type: 'SESSION_HEARTBEAT', payload: buildHeartbeatPayload() })
        .catch(() => {});
    }

    function startSessionRecording(): void {
      debugLog('content', 'Recording started');
      recorder.startRecording();
      speakerWatcher.start(
        SPEAKER_DEBOUNCE_MS,
        (name) => recorder.onSpeakerStart(name),
        (name) => recorder.onSpeakerStop(name)
      );
      heartbeatId = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);
      sendToBackground({ type: 'RECORDING_STARTED', payload: buildHeartbeatPayload() })
        .catch(() => {});
    }

    function stopSessionRecording(): void {
      debugLog('content', 'Recording stopped');
      speakerWatcher.stop();
      if (heartbeatId !== null) {
        clearInterval(heartbeatId);
        heartbeatId = null;
      }
      recorder.stopRecording();
      sendToBackground({ type: 'RECORDING_STOPPED' }).catch(() => {});
      exportSession(recorder);
    }

    function exportSession(rec: TimelineRecorder): void {
      const exported = sessionToExport(rec.getSession());
      const json = exportToJson(exported);
      const filename = buildFilename(rec.getSession().startedAt ?? Date.now());
      downloadJsonFile(filename, json);
      debugLog('content', 'Timeline exported', { filename, events: exported.intervals.length });
      // Reset so a second recording on the same page can start fresh
      rec.resetSession(createTimelineSession(realTabId, location.href));
    }

    // Mirrors Telemost's own filename convention:
    // "Запись встречи DD.MM.YYYY HH-MM-SS - запись.webm"
    // → "Запись встречи DD.MM.YYYY HH-MM-SS - спикеры.json"
    function buildFilename(startedAt: number): string {
      const d = new Date(startedAt);
      const dd  = String(d.getDate()).padStart(2, '0');
      const mm  = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      const hh  = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      const ss  = String(d.getSeconds()).padStart(2, '0');
      return `Запись встречи ${dd}.${mm}.${yyyy} ${hh}-${min}-${ss} - спикеры.json`;
    }

    recordingWatcher.start(1000, (state) => {
      if (state === 'active') {
        startSessionRecording();
      } else {
        stopSessionRecording();
      }
    });

    window.addEventListener('beforeunload', () => {
      if (recorder.getSession().status === 'recording') {
        recorder.markPartial('page_unloaded');
        saveCrashDraft(recorder.getSession());
      }
    });

    debugLog('content', 'TelemostSpeakers loaded', { url: location.href, tabId: realTabId });
  },
});
