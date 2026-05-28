# Manual Test Plan — Telemost Speakers

## Environment
- **Browser:** Chrome Stable (latest)
- **Extension:** Loaded as unpacked from `.output/chrome-mv3/`
- **Test Account:** Yandex account with Telemost access
- **Test URLs:** https://telemost.yandex.ru/j/* (only valid URL pattern for extension)

---

## Test Scenarios

### S1: Extension Installation

**Preconditions:**
- Chrome browser open
- Extension not yet loaded

**Steps:**
1. Open Chrome DevTools → Extensions (chrome://extensions/)
2. Enable Developer Mode (toggle in top right)
3. Click "Load unpacked"
4. Navigate to `.output/chrome-mv3/` directory in this project
5. Select the folder and confirm
6. Verify extension appears in the extensions list with icon

**Expected Result:**
- Extension loads without errors
- Extension icon visible in Chrome toolbar
- Popup can be opened by clicking icon

**Pass/Fail:** - [ ] Pass

---

### S2: Single Participant Meeting (No Timeline)

**Preconditions:**
- Extension installed and enabled
- User logged into Yandex account
- A Telemost meeting scheduled with only the user (no other participants)

**Steps:**
1. Navigate to the Telemost meeting URL (https://telemost.yandex.ru/j/*)
2. Grant any requested permissions (camera/microphone if prompted)
3. Wait for meeting to load fully
4. Observe the participant list (should show only your avatar)
5. Do not start recording
6. Click extension icon and observe popup state

**Expected Result:**
- Meeting loads without extension interfering
- Popup shows "Not recording" state
- No errors in browser console
- Extension does not trigger unwanted recording

**Pass/Fail:** - [ ] Pass

---

### S3: Two Participant Meeting — Basic Recording

**Preconditions:**
- Extension installed and enabled
- Two test accounts available (you + one other participant)
- Both accounts in the same Telemost meeting
- Both have camera/microphone enabled

**Steps:**
1. Both participants join the meeting
2. Verify both avatars appear in participant list
3. Start the official Telemost recording (button in meeting controls)
4. Observe the "Start Recording" button appears in UI (data-testid="local-recording-start-button")
5. Click the Telemost recording stop button
6. Wait 2–3 seconds for export to complete
7. Check browser downloads folder

**Expected Result:**
- Recording detected by extension when Telemost recording started
- File exported with name: `telemost-speaker-timeline-<timestamp>-<sessionId>.json`
- File is valid JSON (can be parsed)
- No errors in browser console

**Pass/Fail:** - [ ] Pass

---

### S4: Speaker Detection

**Preconditions:**
- Extension installed and enabled
- Two participants in a Telemost meeting (see S3)
- Telemost recording started

**Steps:**
1. Both participants in meeting with cameras on
2. Start Telemost recording
3. Participant A speaks for 5 seconds (observe their avatar border/highlight in UI)
4. Participant A stops speaking
5. Participant B speaks for 5 seconds
6. Participant B stops speaking
7. Stop Telemost recording and export JSON
8. Open exported JSON file in a text editor or JSON viewer

**Expected Result:**
- JSON contains `intervals` array with speaker timeline entries
- Each interval has `speaker` (participant identifier), `startTime`, `endTime`, `durationSec`
- Speaker changes correspond to actual speaker changes (within ~0.5s tolerance)
- Timestamps are in ISO 8601 format (e.g., "2025-05-28T14:30:00.000Z")
- `durationSec` calculated as (endTime - startTime) in seconds

**Pass/Fail:** - [ ] Pass

---

### S5: Recording Stop → JSON Export

**Preconditions:**
- Extension installed and enabled
- Telemost meeting with at least one participant
- Recording has been running for at least 10 seconds

**Steps:**
1. Start Telemost recording
2. Wait 10+ seconds
3. Click the Telemost recording stop button (data-testid="local-recording-stop-button")
4. Observe browser console and UI
5. Check downloads folder within 5 seconds
6. Verify downloaded file exists

**Expected Result:**
- File downloads automatically to default download folder
- File name follows pattern: `telemost-speaker-timeline-YYYY-MM-DDTHH-MM-SS-<sessionId>.json`
- File size > 200 bytes (indicates content)
- File can be opened as valid JSON
- Browser console shows no errors

**Pass/Fail:** - [ ] Pass

---

### S6: Second Recording in Same Tab

**Preconditions:**
- Extension installed and enabled
- First recording from S5 completed and exported
- Still in same Telemost meeting tab

**Steps:**
1. Start Telemost recording a second time
2. Wait 5+ seconds while speaking
3. Stop Telemost recording
4. Check downloads folder
5. Verify a second JSON file is created with a different timestamp

**Expected Result:**
- Second file exported successfully
- Two separate files in downloads (different timestamps)
- Both files are valid JSON
- No corruption or data loss
- Extension state properly reset between recordings

**Pass/Fail:** - [ ] Pass

---

### S7: Multi-Tab — Two Meetings Simultaneously

**Preconditions:**
- Extension installed and enabled
- Two Telemost meeting tabs open in Chrome (both on telemost.yandex.ru/j/*)
- Each meeting has at least 2 participants
- Both accounts capable of initiating recording

**Steps:**
1. In Tab A: Start Telemost recording
2. In Tab B: Start Telemost recording
3. In Tab A: Stop Telemost recording and note exported file name
4. In Tab B: Stop Telemost recording and note exported file name
5. Verify both files in downloads folder
6. Verify files contain different sessionId values

**Expected Result:**
- Both tabs record independently
- Each tab exports a separate JSON file
- Files have different sessionId values (extracted from meeting URLs)
- No cross-tab interference or data mixing
- Both JSON files are valid and non-empty

**Pass/Fail:** - [ ] Pass

---

### S8: Crash Recovery — Tab Closed During Recording

**Preconditions:**
- Extension installed and enabled
- Telemost meeting with 2+ participants
- Recording has been running for 30+ seconds

**Steps:**
1. Start Telemost recording
2. Wait 30+ seconds
3. Verify heartbeat is saving drafts to localStorage (check browser DevTools → Application → Local Storage)
4. Close the entire browser tab (Ctrl+W or close button) during recording
5. Wait 2 seconds
6. Reopen the Telemost meeting URL in a new tab
7. Check browser downloads folder and localStorage

**Expected Result:**
- A draft JSON file is recovered and exported on tab restoration
- File name includes `-recovery` suffix: `telemost-speaker-timeline-<timestamp>-<sessionId>-recovery.json`
- Draft contains all speaker intervals up to the crash point
- Recovery JSON is valid and can be parsed
- localStorage is cleared after recovery export (no orphaned data)

**Pass/Fail:** - [ ] Pass

---

### S9: Crash Recovery — Page Reload During Recording

**Preconditions:**
- Extension installed and enabled
- Telemost meeting with 2+ participants
- Recording has been running for 30+ seconds

**Steps:**
1. Start Telemost recording
2. Wait 30+ seconds
3. Press F5 or Ctrl+R to reload the page during active recording
4. Wait for page to reload fully
5. Check browser downloads folder

**Expected Result:**
- Page reloads without error
- Draft JSON file is exported with `-recovery` suffix
- Popup state after reload shows "Not recording" (recovery export triggered)
- LocalStorage draft is cleared after recovery
- No duplicate files or incomplete JSON

**Pass/Fail:** - [ ] Pass

---

### S10: Popup UI — All States

**Preconditions:**
- Extension installed and enabled
- Telemost meeting open (URL: telemost.yandex.ru/j/*)

**Steps:**

#### Part A: Before Recording
1. Click extension icon
2. Observe popup appearance
3. Verify "Not recording" text is visible
4. Verify no export-related buttons are shown
5. Close popup (click X or click elsewhere)

#### Part B: During Recording
1. Start Telemost recording
2. Click extension icon
3. Verify popup shows "Recording..." state or similar indicator
4. Verify popup displays elapsed time or "recording in progress"
5. Wait 5+ seconds; verify display updates
6. Close popup

#### Part C: After Recording Completed
1. Stop Telemost recording
2. Wait 2 seconds for file export
3. Click extension icon
4. Verify popup shows completion state or returns to "Not recording"
5. No errors in popup console (DevTools → open popup, check console)

**Expected Result:**
- Popup renders without errors in all three states
- UI text is clear and readable
- No console errors in popup context
- State transitions are smooth (not stuck)
- Popup can be opened/closed reliably at any time

**Pass/Fail:** - [ ] Pass

---

## Test Summary

| Scenario | Status | Notes |
|----------|--------|-------|
| S1: Extension installation | - [ ] | |
| S2: Single participant (no timeline) | - [ ] | |
| S3: Two participant meeting — basic recording | - [ ] | |
| S4: Speaker detection | - [ ] | |
| S5: Recording stop → JSON export | - [ ] | |
| S6: Second recording in same tab | - [ ] | |
| S7: Multi-tab — two meetings | - [ ] | |
| S8: Crash recovery — tab closed | - [ ] | |
| S9: Crash recovery — page reload | - [ ] | |
| S10: Popup UI — all states | - [ ] | |

**Overall Test Result:** - [ ] PASS (all scenarios passed)

---

## Known Limitations & Notes

- **Audio Recording:** Extension does NOT record audio; it only tracks speaker timeline. Audio must be captured separately via Telemost's native recording feature.
- **Timestamps:** All times are recorded in browser local time and converted to ISO 8601 UTC equivalents. Timezone offset is the browser's local timezone at recording start.
- **Session ID:** Extracted from Telemost meeting URL (e.g., `/j/12345abcde` → sessionId = `12345abcde`).
- **Participant ID:** Identified by DOM participant tile index; IDs are stable within a single recording but not across sessions.
- **File Size:** Typical 10-minute meeting with 3 speakers produces a file ~2–5 KB.
