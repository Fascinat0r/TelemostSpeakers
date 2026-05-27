# Finding 004: Edge Case Behaviors

**Status:** [x] Confirmed  
**Researched:** 2026-05-27  
**Method:** Playwright MCP — live reload test during active recording

---

## Summary

Two critical edge cases confirmed:

1. **Page reload during recording** — Telemost fires a `beforeunload` dialog to warn the user. If they proceed, the recording is lost and the page lands on the pre-meeting lobby (not the meeting itself).
2. **Reload clears DOM state completely** — after reload, `[data-testid="local-recording-stop-button"]` is absent, participant tiles are gone (0 elements), recording state = false.

---

## Scenario F1: Page reload during active recording

### What happens

| Step | Observation |
|------|-------------|
| Recording is active | `local-recording-stop-button` present in toolbar |
| User initiates navigation to same URL | Telemost fires `beforeunload` dialog |
| `beforeunload` dialog | Empty message (no text) — browser-native confirm to leave |
| User dismisses (accepts) dialog | Navigation proceeds |
| After reload | Page shows pre-meeting lobby: "Вы подключаетесь к видеовстрече" |
| Recording state | `recordingActive: false` — stop button absent |
| Participants in DOM | 0 — all tiles gone |
| Recording file | **NOT downloaded** — recording was in progress, no graceful stop |

### `beforeunload` dialog behavior

```
Dialog type: beforeunload (browser-native confirm)
Message: "" (empty)
Trigger: any navigation away while local recording is active
```

Telemost registers a `beforeunload` handler when local recording is running. The browser shows its native "Leave site?" confirm dialog. This is standard browser behavior — not a Telemost custom dialog.

### State after reload

```js
// Tab 0 after user dismissed dialog and page reloaded:
{
  url: "https://telemost.yandex.ru/j/18772634945549",
  recordingActive: false,      // stop button absent
  participantCount: 0,          // no tiles in DOM
}
// Page shows lobby: "Вы подключаетесь к видеовстрече"
```

---

## Extension architecture implications

### Critical: recording file is NOT saved on reload

If the page reloads during recording:
- No `.webm` file is downloaded
- Recording data is lost
- The extension's timeline session also becomes invalid

The extension must handle this by detecting when the stop button disappears WITHOUT a file download — that signals an abnormal session end (crash/reload) rather than a normal stop.

### Detection strategy for abnormal termination

```js
// MutationObserver watching for stop button removal
const recordingObserver = new MutationObserver(() => {
  const isRecording = !!document.querySelector('[data-testid="local-recording-stop-button"]');
  if (wasRecording && !isRecording) {
    // Button disappeared — could be:
    // (a) Normal stop → file download will follow
    // (b) Crash/reload → no file download, timeline is orphaned
    // Handle both: mark session end, wait briefly for download signal
    handleRecordingEnd({ abnormal: true }); // extension decides
  }
  wasRecording = isRecording;
});
```

### `beforeunload` means user gets a warning

The `beforeunload` dialog is Telemost's own protection — not the extension's. The extension does NOT need to add its own navigation guard. The native dialog gives the user a chance to cancel.

---

## Risk to extension

**LOW** — the reload scenario is a user action (they confirmed the dialog). The extension simply needs to gracefully end the timeline session when recording state disappears unexpectedly, rather than crashing or leaving an open timeline file.

---

## Pending

- [ ] Close tab during active recording — does `beforeunload` fire? Is a partial `.webm` downloaded?
- [ ] Network disconnect during recording — does the stop button disappear?
- [ ] Reconnect after network loss — does recording resume or is it a new session?
