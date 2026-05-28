import type {
  RuntimeMessage,
  SessionHeartbeatPayload,
  ActiveTabSession,
  AllSessionsResponse,
} from '../src/browser/runtimeMessages';

// In-memory store — survives within a service worker lifetime.
// Content scripts re-send SESSION_HEARTBEAT on any navigation, so after SW restart
// the map repopulates on the next heartbeat (within 3s).
const activeSessions = new Map<number, ActiveTabSession>();

function updateIcon(): void {
  const anyRecording = Array.from(activeSessions.values()).some((s) => s.isRecording);
  const iconSet = anyRecording
    ? { 16: '/icons/icon-recording-16.png', 32: '/icons/icon-recording-32.png', 48: '/icons/icon-recording-48.png', 128: '/icons/icon-recording-128.png' }
    : { 16: '/icons/icon-16.png', 32: '/icons/icon-32.png', 48: '/icons/icon-48.png', 128: '/icons/icon-128.png' };
  browser.action.setIcon({ path: iconSet }).catch(() => {});
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener(
    (message: unknown, sender, sendResponse) => {
      const msg = message as RuntimeMessage;

      switch (msg.type) {
        case 'TAB_ID_REQUEST': {
          sendResponse({ tabId: sender.tab?.id ?? null });
          return false;
        }

        case 'RECORDING_STARTED': {
          const payload = msg.payload as SessionHeartbeatPayload;
          const tabId = sender.tab?.id;
          if (tabId != null) {
            activeSessions.set(tabId, {
              tabId,
              meetingUrl: payload.meetingUrl,
              sessionId: payload.sessionId,
              isRecording: true,
              eventsCount: payload.eventsCount,
              startedAt: payload.startedAt,
              lastHeartbeatAt: Date.now(),
            });
          }
          updateIcon();
          sendResponse({ ok: true });
          return false;
        }

        case 'RECORDING_STOPPED': {
          const tabId = sender.tab?.id;
          if (tabId != null) {
            const existing = activeSessions.get(tabId);
            if (existing) {
              existing.isRecording = false;
              existing.lastHeartbeatAt = Date.now();
            }
          }
          updateIcon();
          sendResponse({ ok: true });
          return false;
        }

        case 'SESSION_HEARTBEAT': {
          const payload = msg.payload as SessionHeartbeatPayload;
          const tabId = sender.tab?.id;
          if (tabId != null) {
            const existing = activeSessions.get(tabId);
            activeSessions.set(tabId, {
              tabId,
              meetingUrl: payload.meetingUrl,
              sessionId: payload.sessionId,
              isRecording: payload.isRecording,
              eventsCount: payload.eventsCount,
              startedAt: payload.startedAt,
              lastHeartbeatAt: Date.now(),
              // Preserve startedAt from earlier RECORDING_STARTED if available
              ...(existing?.startedAt != null && payload.startedAt == null
                ? { startedAt: existing.startedAt }
                : {}),
            });
          }
          sendResponse({ ok: true });
          return false;
        }

        case 'GET_ALL_SESSIONS': {
          const sessions = Array.from(activeSessions.values());
          const response: AllSessionsResponse = { sessions };
          sendResponse(response);
          return false;
        }

        default:
          return false;
      }
    }
  );

  // Clean up session state when a tab is closed
  browser.tabs.onRemoved.addListener((tabId) => {
    activeSessions.delete(tabId);
    updateIcon();
  });
});
