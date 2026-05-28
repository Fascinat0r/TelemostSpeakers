/**
 * Generates store-ready 1280×800 PNG screenshots of the extension popup in 3 states.
 *
 * States:
 *   1. Empty — no active meetings
 *   2. Meeting open, not recording
 *   3. Recording active (1:32 elapsed)
 *
 * Output: docs/product/screenshots/screenshot-{1,2,3}.png
 *
 * Usage:
 *   node scripts/generate-store-screenshots.mjs
 */

import { chromium } from '@playwright/test';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT      = resolve(__dirname, '..');
const EXT_PATH  = resolve(ROOT, '.output/chrome-mv3');
const OUT       = resolve(ROOT, 'docs/product/screenshots');

mkdirSync(OUT, { recursive: true });

// ── Mock session data ────────────────────────────────────────────────────────

const empty = [];

const meetingActive = [{
  tabId: 1,
  sessionId: 'demo-session-1',
  meetingUrl: 'https://telemost.yandex.ru/j/12345678901234',
  isRecording: false,
  eventsCount: 0,
  startedAt: null,
  lastHeartbeatAt: Date.now(),
}];

const recording = [{
  tabId: 1,
  sessionId: 'demo-session-2',
  meetingUrl: 'https://telemost.yandex.ru/j/12345678901234',
  isRecording: true,
  eventsCount: 14,
  startedAt: Date.now() - 92000,   // ~1:32 elapsed
  lastHeartbeatAt: Date.now(),
}];

// ── Launch Chrome with the production extension ──────────────────────────────

console.log('Launching Chrome with extension:', EXT_PATH);

const context = await chromium.launchPersistentContext('', {
  headless: false,
  args: [
    `--disable-extensions-except=${EXT_PATH}`,
    `--load-extension=${EXT_PATH}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
});

const extId = await new Promise((resolve, reject) => {
  const workers = context.serviceWorkers();
  if (workers.length > 0) {
    resolve(workers[0].url().split('/')[2]);
    return;
  }
  const timer = setTimeout(
    () => reject(new Error('Extension service worker not found within 10s')),
    10000,
  );
  context.once('serviceworker', (w) => {
    clearTimeout(timer);
    resolve(w.url().split('/')[2]);
  });
});

console.log('Extension ID:', extId);

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Opens popup.html with mocked GET_ALL_SESSIONS and TAB_ID_REQUEST responses,
 * then waits for the UI to be fully rendered.
 */
async function openPopup(sessions) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 310, height: 500 });

  // Inject mock BEFORE any extension JS runs
  await page.addInitScript((mockSessions) => {
    const orig = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = function (msg, callback) {
      if (msg && msg.type === 'GET_ALL_SESSIONS') {
        const response = { sessions: mockSessions };
        if (typeof callback === 'function') { callback(response); return; }
        return Promise.resolve(response);
      }
      if (msg && msg.type === 'TAB_ID_REQUEST') {
        const response = { tabId: 99999 };
        if (typeof callback === 'function') { callback(response); return; }
        return Promise.resolve(response);
      }
      return orig(msg, callback);
    };
  }, sessions);

  await page.goto(`chrome-extension://${extId}/popup.html`);

  // Wait for the header text — confirms React has mounted
  await page.locator('text=Telemost Speakers').waitFor({ timeout: 5000 });

  // Extra wait for CSS animations to settle
  await page.waitForTimeout(500);

  return page;
}

/**
 * Renders an HTML composition page that places the popup screenshot centred on
 * a purple-blue gradient background (1280×800) with a label below, then
 * screenshots that and saves it to `outFile`.
 */
async function compose(popupPngBase64, labelText, outFile) {
  const composePage = await context.newPage();
  await composePage.setViewportSize({ width: 1280, height: 800 });

  const html = /* html */ `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1280px; height: 800px; overflow: hidden;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 24px;
    font-family: "Segoe UI", "Helvetica Neue", system-ui, sans-serif;
  }
  .popup-wrap {
    filter: drop-shadow(0 20px 60px rgba(0,0,0,0.4));
    border-radius: 14px;
    overflow: hidden;
    /* popup is 310px wide, render at 1.5× for clarity */
    transform: scale(1.5);
    transform-origin: center center;
    /* compensate for scale so the label still fits */
    margin-bottom: 60px;
  }
  .popup-wrap img {
    display: block;
    width: 310px;
    height: auto;
    border-radius: 14px;
  }
  .label {
    font-size: 22px;
    font-weight: 600;
    color: rgba(255,255,255,0.92);
    letter-spacing: 0.03em;
    text-shadow: 0 2px 8px rgba(0,0,0,0.25);
    /* pull label back up to account for the scale+margin above */
    margin-top: -40px;
  }
</style>
</head>
<body>
  <div class="popup-wrap">
    <img src="data:image/png;base64,${popupPngBase64}" alt="popup" />
  </div>
  <div class="label">${labelText}</div>
</body>
</html>`;

  await composePage.setContent(html, { waitUntil: 'load' });
  await composePage.waitForTimeout(200);
  await composePage.screenshot({ path: outFile, fullPage: false });
  await composePage.close();
  console.log('Saved:', outFile);
}

// ── State 1 — Empty ──────────────────────────────────────────────────────────

console.log('\n[1/3] Capturing empty state...');
{
  const page = await openPopup(empty);
  const pngBuffer = await page.screenshot({ fullPage: true });
  await page.close();
  const b64 = pngBuffer.toString('base64');
  await compose(b64, 'Нет активных встреч', `${OUT}/screenshot-1.png`);
}

// ── State 2 — Meeting open, not recording ────────────────────────────────────

console.log('\n[2/3] Capturing meeting-active state...');
{
  const page = await openPopup(meetingActive);
  const pngBuffer = await page.screenshot({ fullPage: true });
  await page.close();
  const b64 = pngBuffer.toString('base64');
  await compose(b64, 'Встреча открыта', `${OUT}/screenshot-2.png`);
}

// ── State 3 — Recording active ───────────────────────────────────────────────

console.log('\n[3/3] Capturing recording state...');
{
  const page = await openPopup(recording);
  const pngBuffer = await page.screenshot({ fullPage: true });
  await page.close();
  const b64 = pngBuffer.toString('base64');
  await compose(b64, 'Идёт запись', `${OUT}/screenshot-3.png`);
}

// ── Done ─────────────────────────────────────────────────────────────────────

await context.close();

import { statSync } from 'fs';
const sizes = [1, 2, 3].map((n) => {
  const p = `${OUT}/screenshot-${n}.png`;
  const bytes = statSync(p).size;
  return `  screenshot-${n}.png  ${(bytes / 1024).toFixed(1)} KB`;
});
console.log('\nDone — files in docs/product/screenshots/:');
sizes.forEach((s) => console.log(s));

process.exit(0);
