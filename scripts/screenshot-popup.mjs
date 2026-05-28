/**
 * Screenshots the popup in different states:
 * 1. Empty state (no meeting)
 * 2. Meeting active (not recording)
 * 3. Recording active (simulated)
 */
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const EXT_PATH = resolve(ROOT, '.output/chrome-mv3');
const OUT = resolve(ROOT, 'docs/research/screenshots');

const YANDEX_COOKIES = [
  { name: 'L', value: 'BG15Amx9X050Aw9eekcGVX9VdGFne0kAIwUiUgMvEhkGPl9RVV8=.1779916481.1923942.347425.bfc29ea173fbfcf7eea2ccdab3f6f4dd', domain: '.yandex.ru', path: '/' },
  { name: 'yandex_login', value: 'Fascinator9240', domain: '.yandex.ru', path: '/' },
  { name: 'agreementShown', value: '1', domain: 'telemost.yandex.ru', path: '/' },
];

const context = await chromium.launchPersistentContext('', {
  headless: false,
  args: [
    `--disable-extensions-except=${EXT_PATH}`,
    `--load-extension=${EXT_PATH}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1200,800',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
  viewport: { width: 1200, height: 800 },
});

const extId = await new Promise((resolve) => {
  const workers = context.serviceWorkers();
  if (workers.length > 0) resolve(workers[0].url().split('/')[2]);
  else context.once('serviceworker', (w) => resolve(w.url().split('/')[2]));
  setTimeout(() => resolve(null), 6000);
});
console.log('Extension ID:', extId);

// ── 1. Popup in empty state ─────────────────────────────────────────────────
const popup1 = await context.newPage();
await popup1.setViewportSize({ width: 320, height: 500 });
await popup1.goto(`chrome-extension://${extId}/popup.html`);
await popup1.waitForTimeout(1500);
await popup1.screenshot({ path: `${OUT}/popup-01-empty.png` });
console.log('✅ popup-01-empty.png');

// Helper: open popup with mocked GET_ALL_SESSIONS response
async function popupWithMockSessions(sessions) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 320, height: 500 });
  // Intercept chrome.runtime.sendMessage before the page JS runs
  await page.addInitScript((mockSessions) => {
    const orig = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = function(msg, callback) {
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
  await page.waitForTimeout(1500);
  return page;
}

// ── 2. Popup with meeting page open (not recording) ─────────────────────────
const popup2 = await popupWithMockSessions([{
  tabId: 42,
  meetingUrl: 'https://telemost.yandex.ru/j/18772634945549',
  sessionId: '42-1779954741580',
  isRecording: false,
  eventsCount: 0,
  startedAt: null,
  lastHeartbeatAt: Date.now(),
}]);
await popup2.screenshot({ path: `${OUT}/popup-02-meeting.png` });
console.log('✅ popup-02-meeting.png');
await popup2.close();

// ── 3. Popup during active recording ────────────────────────────────────────
const popup3 = await popupWithMockSessions([{
  tabId: 42,
  meetingUrl: 'https://telemost.yandex.ru/j/18772634945549',
  sessionId: '42-1779954741580',
  isRecording: true,
  eventsCount: 7,
  startedAt: Date.now() - 63000,   // 1:03 elapsed
  lastHeartbeatAt: Date.now(),
}]);
await popup3.screenshot({ path: `${OUT}/popup-03-recording.png` });
console.log('✅ popup-03-recording.png');
await popup3.close();

console.log('\nAll popup screenshots saved to docs/research/screenshots/');
await context.close();
process.exit(0);
