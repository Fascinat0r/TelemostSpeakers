import { RecordingWatcher } from '../src/telemost/RecordingWatcher';
import { SpeakerWatcher } from '../src/telemost/SpeakerWatcher';
import { TimelineRecorder } from '../src/timeline/TimelineRecorder';
import { createTimelineSession } from '../src/timeline/TimelineSession';
import { sessionToExport } from '../src/timeline/timelineSchema';
import { exportToJson } from '../src/timeline/exportTimelineJson';
import { downloadJsonFile } from '../src/browser/downloadFile';
import { HEARTBEAT_INTERVAL_MS, SPEAKER_DEBOUNCE_MS, TIMELINE_FILE_PREFIX } from '../src/app/constants';
import { debugLog } from '../src/diagnostics/debugLog';

export default defineContentScript({
  matches: ['https://telemost.yandex.ru/j/*'],
  main() {
    const tabId = Date.now(); // approximation — real tabId from background in Phase 5
    const session = createTimelineSession(tabId, location.href);
    const recorder = new TimelineRecorder(session);
    const recordingWatcher = new RecordingWatcher();
    const speakerWatcher = new SpeakerWatcher();
    let heartbeatId: ReturnType<typeof setInterval> | null = null;

    function startSessionRecording(): void {
      debugLog('content', 'Recording started');
      recorder.startRecording();
      speakerWatcher.start(
        SPEAKER_DEBOUNCE_MS,
        (name) => recorder.onSpeakerStart(name),
        (name) => recorder.onSpeakerStop(name)
      );
      heartbeatId = setInterval(() => {
        saveDraft(recorder);
      }, HEARTBEAT_INTERVAL_MS);
    }

    function stopSessionRecording(): void {
      debugLog('content', 'Recording stopped');
      speakerWatcher.stop();
      if (heartbeatId !== null) {
        clearInterval(heartbeatId);
        heartbeatId = null;
      }
      recorder.stopRecording();
      exportSession(recorder);
    }

    function exportSession(rec: TimelineRecorder): void {
      const exported = sessionToExport(rec.getSession());
      const json = exportToJson(exported);
      const filename = buildFilename(rec.getSession().sessionId);
      downloadJsonFile(filename, json);
      debugLog('content', 'Timeline exported', { filename, events: exported.intervals.length });
    }

    function saveDraft(rec: TimelineRecorder): void {
      const exported = sessionToExport(rec.getSession());
      const key = `telemost_draft_${rec.getSession().sessionId}`;
      try {
        localStorage.setItem(key, exportToJson(exported));
      } catch {
        // Storage full or unavailable — ignore
      }
    }

    function buildFilename(sessionId: string): string {
      const now = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      return `${TIMELINE_FILE_PREFIX}-${now}-${sessionId}.json`;
    }

    // Watch for recording state changes
    recordingWatcher.start(1000, (state) => {
      if (state === 'active') {
        startSessionRecording();
      } else {
        stopSessionRecording();
      }
    });

    // Handle page unload during recording
    window.addEventListener('beforeunload', () => {
      if (recorder.getSession().status === 'recording') {
        recorder.markPartial('page_unloaded');
        saveDraft(recorder);
      }
    });

    debugLog('content', 'TelemostSpeakers loaded', { url: location.href });
  },
});
