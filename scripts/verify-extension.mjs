/**
 * Verifies TelemostSpeakers extension functionality by:
 * 1. Launching Chrome with the extension loaded
 * 2. Setting Yandex session cookies (extracted from a logged-in MCP session)
 * 3. Navigating to a Telemost meeting URL (content script triggers on /j/*)
 * 4. Injecting fake recording + speaker DOM elements to simulate a meeting
 * 5. Checking localStorage for draft data (proves content script is running)
 * 6. Taking screenshots at each step
 *
 * Usage: node scripts/verify-extension.mjs
 */
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const EXT_PATH = resolve(ROOT, '.output/chrome-mv3');
const SCREENSHOT_DIR = resolve(ROOT, 'docs/research/screenshots');

// Yandex session cookies extracted from logged-in MCP browser (Fascinator9240@yandex.ru)
// document.cookie as of 2026-05-28
const YANDEX_COOKIES = [
  { name: 'L', value: 'BG15Amx9X050Aw9eekcGVX9VdGFne0kAIwUiUgMvEhkGPl9RVV8=.1779916481.1923942.347425.bfc29ea173fbfcf7eea2ccdab3f6f4dd', domain: '.yandex.ru', path: '/' },
  { name: 'yandex_login', value: 'Fascinator9240', domain: '.yandex.ru', path: '/' },
  { name: 'yandexuid', value: '618393801779916265', domain: '.yandex.ru', path: '/' },
  { name: 'yuidss', value: '618393801779916265', domain: '.yandex.ru', path: '/' },
  { name: 'gdpr', value: '0', domain: '.yandex.ru', path: '/' },
  { name: 'agreementShown', value: '1', domain: 'telemost.yandex.ru', path: '/' },
  { name: 'background', value: '12', domain: 'telemost.yandex.ru', path: '/' },
  { name: 'telemostAudioInputDeviceLabel', value: '%D0%9F%D0%BE%20%D1%83%D0%BC%D0%BE%D0%BB%D1%87%D0%B0%D0%BD%D0%B8%D1%8E%20-%20Microphone%20Array%20(AMD%20Audio%20Device)', domain: 'telemost.yandex.ru', path: '/' },
  { name: 'telemostAudioOutputDeviceLabel', value: '%D0%9F%D0%BE%20%D1%83%D0%BC%D0%BE%D0%BB%D1%87%D0%B0%D0%BD%D0%B8%D1%8E%20-%20Speakers%20(Realtek(R)%20Audio)', domain: 'telemost.yandex.ru', path: '/' },
];

// A meeting URL that existed during research — content script injects on any /j/* path
const MEETING_URL = 'https://telemost.yandex.ru/j/18772634945549';

function step(msg) {
  console.log(`\n▶ ${msg}`);
}

function ok(msg) {
  console.log(`  ✅ ${msg}`);
}

function fail(msg) {
  console.log(`  ❌ ${msg}`);
}

function info(msg) {
  console.log(`  ℹ  ${msg}`);
}

step('Launching Chrome with extension...');
console.log('  Extension path:', EXT_PATH);

const context = await chromium.launchPersistentContext('', {
  headless: false,
  args: [
    `--disable-extensions-except=${EXT_PATH}`,
    `--load-extension=${EXT_PATH}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1400,900',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
  viewport: { width: 1400, height: 900 },
});

// --- 1. Get extension ID ---
step('Waiting for service worker (extension ID)...');
const extId = await new Promise((resolve) => {
  const check = () => {
    const workers = context.serviceWorkers();
    if (workers.length > 0) {
      resolve(workers[0].url().split('/')[2]);
    } else {
      context.once('serviceworker', (w) => resolve(w.url().split('/')[2]));
      setTimeout(() => resolve(null), 6000);
    }
  };
  check();
});

if (extId) {
  ok(`Extension ID: ${extId}`);
} else {
  fail('Service worker not found — extension may not be loaded');
}

// --- 2. Set cookies then navigate to meeting ---
step('Setting Yandex session cookies...');
const page = await context.newPage();

// Navigate to origin first so cookies can be set on the right domain
await page.goto('https://telemost.yandex.ru/');
await page.waitForTimeout(1500);
await context.addCookies(YANDEX_COOKIES);
info(`Set ${YANDEX_COOKIES.length} cookies for yandex.ru / telemost.yandex.ru`);

// --- 3. Navigate to meeting URL (content script will inject here) ---
step(`Navigating to meeting: ${MEETING_URL}`);
await page.goto(MEETING_URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
await page.screenshot({ path: `${SCREENSHOT_DIR}/15-meeting-initial.png` });
info('Screenshot: 15-meeting-initial.png');

const pageTitle = await page.title();
info(`Page title: "${pageTitle}"`);

// --- 4. Check console for extension log ---
step('Collecting console messages...');
const consoleMsgs = [];
page.on('console', (msg) => consoleMsgs.push(`[${msg.type()}] ${msg.text()}`));

// Give the content script a moment to emit any initial logs
await page.waitForTimeout(1000);
const extensionLogs = consoleMsgs.filter(m => m.includes('TelemostSpeakers'));
if (extensionLogs.length > 0) {
  ok('Content script logs found:');
  extensionLogs.forEach(l => info(l));
} else {
  info('No content script logs (expected in production build — debugLog gated by NODE_ENV)');
}

// --- 5. Simulate recording: inject the stop button into DOM ---
step('Simulating recording state (injecting stop button into DOM)...');
await page.evaluate(() => {
  const btn = document.createElement('button');
  btn.setAttribute('data-testid', 'local-recording-stop-button');
  btn.style.display = 'none';
  document.body.appendChild(btn);
});
ok('Injected [data-testid="local-recording-stop-button"]');

// Wait for RecordingWatcher to detect (polls every 1000ms)
await page.waitForTimeout(2500);

// --- 6. Simulate a speaker: inject tile with rootStroke class ---
step('Simulating active speaker (injecting tile with rootStroke class)...');
await page.evaluate(() => {
  const tile = document.createElement('div');
  tile.className = 'root_ypmDo rootStroke_Kb2PJ'; // matches PARTICIPANT_ROOT_PREFIX + SPEAKING_CLASS_PREFIX
  const nameSpan = document.createElement('span');
  nameSpan.className = 'TextName_BOaIg';
  nameSpan.textContent = 'Test Speaker';
  tile.appendChild(nameSpan);
  document.body.appendChild(tile);
});
ok('Injected speaker tile: "Test Speaker" (rootStroke active)');

// Wait for SpeakerWatcher + heartbeat
await page.waitForTimeout(5000);
await page.screenshot({ path: `${SCREENSHOT_DIR}/16-simulated-recording.png` });
info('Screenshot: 16-simulated-recording.png');

// --- 7. Check localStorage for draft ---
step('Checking localStorage for draft data...');
const draftData = await page.evaluate(() => {
  const keys = Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_'));
  if (keys.length === 0) return null;
  const key = keys[0];
  return { key, value: localStorage.getItem(key) };
});

if (draftData) {
  ok(`Draft found in localStorage: ${draftData.key}`);
  try {
    const parsed = JSON.parse(draftData.value);
    ok(`Draft schema: v${parsed.schemaVersion}, status=${parsed.status}, intervals=${parsed.intervals?.length ?? 0}`);
    ok(`Session ID: ${parsed.sessionId}`);
    ok(`Meeting URL: ${parsed.meetingUrl}`);
    if (parsed.intervals?.length > 0) {
      ok(`Speaker intervals recorded: ${parsed.intervals.map(i => `${i.speaker} (${i.endMs - i.startMs}ms)`).join(', ')}`);
    }
  } catch {
    info(`Raw draft: ${draftData.value?.slice(0, 200)}`);
  }
} else {
  fail('No draft in localStorage — content script may not be injecting OR recording not detected');
  info('Checking all localStorage keys:');
  const allKeys = await page.evaluate(() => Object.keys(localStorage));
  info(JSON.stringify(allKeys));
}

// --- 8. Remove stop button = simulate recording stop ---
step('Simulating recording stop (removing stop button)...');
await page.evaluate(() => {
  document.querySelector('[data-testid="local-recording-stop-button"]')?.remove();
});
ok('Removed stop button — RecordingWatcher should detect "inactive" next poll');

// Wait for poll + export
await page.waitForTimeout(3000);
await page.screenshot({ path: `${SCREENSHOT_DIR}/17-after-stop.png` });
info('Screenshot: 17-after-stop.png');

// --- 9. Final summary ---
step('Verification complete.');
console.log('\n=== SUMMARY ===');
console.log('Extension ID:  ', extId ?? 'NOT FOUND');
console.log('Draft found:   ', draftData ? '✅ YES' : '❌ NO');
console.log('Screenshots:   docs/research/screenshots/15-*.png, 16-*.png, 17-*.png');
console.log('\nBrowser is open for manual inspection. Press Ctrl+C to close.');
await new Promise(() => {});
