# Release Checklist — v0.1.0

## Automated Checks

All build and test commands must pass before release.

- [ ] `pnpm typecheck` passes (TypeScript strict mode, no errors)
- [ ] `pnpm lint` passes (ESLint checks all src/ and entrypoints/)
- [ ] `pnpm test:unit` (unit tests in tests/unit/) passes
- [ ] `pnpm test:dom` (DOM tests in tests/dom/) passes
- [ ] `pnpm test` (all 6 unit + DOM tests) passes
- [ ] `pnpm test:e2e` (12 E2E tests via Playwright) passes
- [ ] `pnpm build:chrome` succeeds without errors
- [ ] `pnpm build:firefox` succeeds without errors (if applicable)
- [ ] `.output/chrome-mv3/manifest.json` exists and version matches `package.json` ("0.1.0")

---

## Manual QA (from manual-test-plan.md)

Complete all scenarios from the manual test plan on Chrome Stable.

- [ ] **S1:** Extension installation succeeds
- [ ] **S2:** Single participant meeting (no timeline) works without errors
- [ ] **S3:** Two participant meeting — basic recording detects recording state
- [ ] **S4:** Speaker detection correctly tracks active speaker changes
- [ ] **S5:** Recording stop triggers JSON export to downloads folder
- [ ] **S6:** Second recording in same tab exports separately
- [ ] **S7:** Multi-tab recording (two meetings simultaneously) works independently
- [ ] **S8:** Crash recovery — tab closed during recording exports recovery file
- [ ] **S9:** Crash recovery — page reload during recording exports recovery file
- [ ] **S10:** Popup UI shows correct state in all scenarios

**Manual QA Sign-Off:** - [ ] All scenarios PASS

---

## JSON Output Validation

After completing manual QA tests, validate the exported JSON files.

- [ ] **Schema:** Exported JSON matches TimelineSchema interface
  - `recordingStart`: ISO 8601 timestamp
  - `recordingEnd`: ISO 8601 timestamp (null if incomplete/recovery)
  - `sessionId`: valid alphanumeric string
  - `intervals`: array of speaker intervals
  - Each interval has: `speaker`, `startTime`, `endTime`, `durationSec`
- [ ] **Timestamps:** All ISO 8601 format, in UTC or consistent timezone
- [ ] **Intervals:** Speaker transitions correspond to actual speaker changes (within ~0.5s)
- [ ] **Duration Calculation:** `durationSec` values are correct (endTime - startTime in seconds)
- [ ] **File Integrity:** Files are valid JSON (parseable without errors)
- [ ] **Recovery Files:** Recovery files have `-recovery` suffix and contain partial timeline

**JSON Validation Sign-Off:** - [ ] All files validated

---

## Privacy & Compliance

Confirm extension meets privacy and security requirements.

- [ ] **No Audio Recording:** Extension records speaker timeline only, not audio content
- [ ] **No External Data Transmission:** No requests to servers outside Yandex domain
- [ ] **No Telemetry:** No usage data or analytics sent anywhere
- [ ] **Minimal Permissions:** Only requested: `storage`, `tabs`, `downloads`, `host: https://telemost.yandex.ru/*`
- [ ] **No Sensitive Data Stored:** LocalStorage contains only session drafts (temp, cleared on recovery)
- [ ] **User Control:** Extension only exports when user explicitly stops recording or recovers from crash
- [ ] **Privacy Policy Text:** Reviewed and accurate (see docs/VISION.md for policy)

**Privacy Sign-Off:** - [ ] All requirements confirmed

---

## Chrome Store Preparation

Prepare assets for Chrome Web Store submission.

- [ ] **Zip Created:** Run `pnpm zip:chrome` and verify `.output/chrome-mv3.zip` exists
- [ ] **Manifest Version:** `manifest.json` version field matches `package.json` ("0.1.0")
- [ ] **Extension Name:** Manifest name is "Telemost Speakers"
- [ ] **Extension Description:** Matches package.json description: "Local speaker timeline companion for Yandex Telemost recordings"
- [ ] **Icons:** Extension icons present and valid (if applicable for MV3)
- [ ] **Store Description:** (160 characters max) — e.g., "Records local speaker timeline JSON during Yandex Telemost meetings. No audio recording."
- [ ] **Detailed Description:** (4000 characters max) prepared with feature overview and privacy statement
- [ ] **Screenshots:** Prepared (1280x800 PNG or 640x400 minimum)
  - Screenshot 1: Extension icon in toolbar + popup showing "Not recording" state
  - Screenshot 2: Popup during recording with elapsed time
  - Screenshot 3: Downloaded JSON file example
  - Screenshot 4: (optional) Participant list with active speaker highlighted
- [ ] **Support Email:** Listed (can be private Yandex email or support alias)
- [ ] **Privacy Policy URL:** Prepared or confirmed (can link to GitHub repo docs/VISION.md)

**Store Preparation Sign-Off:** - [ ] Ready for submission

---

## Release Notes & Documentation

Finalize communication and documentation.

- [ ] **Release Notes Drafted:** Version 0.1.0 release notes include:
  - Feature: Speaker timeline recording for Telemost meetings
  - Feature: Automatic JSON export on recording stop
  - Feature: Crash recovery with partial timeline export
  - Known limitations: Works only on telemost.yandex.ru
  - Known limitations: Requires manual Telemost recording start (extension detects and tracks)
- [ ] **README.md Updated:** Reflects version 0.1.0 and current features
- [ ] **VISION.md Updated:** Privacy statement and long-term vision finalized
- [ ] **Installation Instructions:** Clear and tested (both manual and automated load methods)
- [ ] **CHANGELOG.md:** Entry added for v0.1.0 with date and summary

**Documentation Sign-Off:** - [ ] Complete and accurate

---

## Final Sign-Off

### Automated Checks
**Status:** - [ ] PASS (all 8 checks above passed)

### Manual QA
**Status:** - [ ] PASS (all 10 scenarios from manual-test-plan.md passed)

### JSON Validation
**Status:** - [ ] PASS (all JSON files validated)

### Privacy & Compliance
**Status:** - [ ] PASS (all privacy requirements confirmed)

### Store Preparation
**Status:** - [ ] PASS (all assets prepared)

### Documentation
**Status:** - [ ] PASS (all documentation finalized)

---

## Release Approval

- **Release Manager:** ___________________________
- **Date:** ___________________________
- **Version:** 0.1.0
- **Target Store:** Chrome Web Store
- **Status:** - [ ] APPROVED FOR RELEASE

---

## Post-Release Tasks (After Submission)

- [ ] Submit Chrome Web Store zip file
- [ ] Monitor Chrome Web Store approval process
- [ ] Once approved, create Git release tag: `git tag v0.1.0 && git push origin v0.1.0`
- [ ] Notify users (if applicable)
- [ ] Monitor for user feedback and crashes (check Chrome Web Store reviews)
