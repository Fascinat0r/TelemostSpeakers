/**
 * Monitors TelemostSpeakers extension during a real Telemost meeting.
 * Opens Chrome with extension loaded, sets session cookies, navigates to Telemost.
 * Polls localStorage every 2s and reports state changes in real time.
 *
 * Usage: node scripts/monitor-extension.mjs
 * After browser opens: join/create a meeting, start recording, talk, stop recording.
 */
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const EXT_PATH = resolve(ROOT, '.output/chrome-mv3');
const SCREENSHOT_DIR = resolve(ROOT, 'docs/research/screenshots');

const YANDEX_COOKIES = [
  { name: 'L', value: 'BG15Amx9X050Aw9eekcGVX9VdGFne0kAIwUiUgMvEhkGPl9RVV8=.1779916481.1923942.347425.bfc29ea173fbfcf7eea2ccdab3f6f4dd', domain: '.yandex.ru', path: '/' },
  { name: 'yandex_login', value: 'Fascinator9240', domain: '.yandex.ru', path: '/' },
  { name: 'yandexuid', value: '618393801779916265', domain: '.yandex.ru', path: '/' },
  { name: 'yuidss', value: '618393801779916265', domain: '.yandex.ru', path: '/' },
  { name: 'gdpr', value: '0', domain: '.yandex.ru', path: '/' },
  { name: 'agreementShown', value: '1', domain: 'telemost.yandex.ru', path: '/' },
  { name: 'background', value: '12', domain: 'telemost.yandex.ru', path: '/' },
];

function ts() {
  return new Date().toISOString().slice(11, 23);
}

function log(msg) {
  process.stdout.write(`[${ts()}] ${msg}\n`);
}

console.log('\n══════════════════════════════════════════════');
console.log(' TelemostSpeakers — Extension Monitor');
console.log('══════════════════════════════════════════════\n');
log('Launching Chrome with extension...');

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

// Get extension ID
const extId = await new Promise((resolve) => {
  const workers = context.serviceWorkers();
  if (workers.length > 0) {
    resolve(workers[0].url().split('/')[2]);
  } else {
    context.once('serviceworker', (w) => resolve(w.url().split('/')[2]));
    setTimeout(() => resolve(null), 6000);
  }
});
log(`Extension ID: ${extId ?? 'NOT FOUND'}`);

// Open landing page and set cookies
const page = await context.newPage();
page.on('console', (msg) => {
  const text = msg.text();
  if (text.includes('TelemostSpeakers')) {
    log(`[EXTENSION LOG] ${text}`);
  }
});

await page.goto('https://telemost.yandex.ru/');
await page.waitForTimeout(1500);
await context.addCookies(YANDEX_COOKIES);
log('Cookies set. Navigating to Telemost...');
await page.reload();
await page.waitForTimeout(2000);

console.log('\n══════════════════════════════════════════════');
console.log(' Действия:');
console.log('  1. Создай встречу: нажми "Создать видеовстречу"');
console.log('     или перейди по ссылке встречи вручную');
console.log('  2. Нажми "Продолжить в браузере" в лобби');
console.log('  3. Начни запись: "Ещё" → "Записать на компьютер"');
console.log('  4. Говори (или просто подожди)');
console.log('  5. Останови запись');
console.log('  Мониторинг: каждые 2 сек проверяется localStorage');
console.log('══════════════════════════════════════════════\n');

// Monitor state
let lastStatus = null;
let lastIntervalCount = -1;
let lastUrl = '';
let onMeetingPage = false;
let downloadDetected = false;

// Watch for downloads
context.on('page', (p) => {
  p.on('download', (download) => {
    downloadDetected = true;
    log(`📥 DOWNLOAD: ${download.suggestedFilename()}`);
    download.saveAs(`${SCREENSHOT_DIR}/${download.suggestedFilename()}`).catch(() => {});
  });
});
page.on('download', (download) => {
  downloadDetected = true;
  log(`📥 DOWNLOAD: ${download.suggestedFilename()}`);
  download.saveAs(`${SCREENSHOT_DIR}/${download.suggestedFilename()}`).catch(() => {});
});

const POLL_INTERVAL = 2000;

async function poll() {
  try {
    const url = page.url();

    // Detect navigation to meeting page
    if (url !== lastUrl) {
      lastUrl = url;
      const onMeeting = url.includes('/j/');
      if (onMeeting && !onMeetingPage) {
        onMeetingPage = true;
        log(`\n🟢 ENTERED MEETING: ${url}`);
        // Telemost uses SPA navigation — content script won't inject unless we reload.
        log('Reloading to force content script injection...');
        await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
        lastUrl = page.url(); // update after reload
        log('Content script should now be active.');
      } else if (!onMeeting && onMeetingPage) {
        onMeetingPage = false;
        log(`⬅  LEFT MEETING: ${url}`);
      }
    }

    if (!onMeetingPage) return;

    // Read recording state from DOM
    const domState = await page.evaluate(() => {
      const hasStopBtn = !!document.querySelector('[data-testid="local-recording-stop-button"]');
      const speakers = [];
      for (const el of document.querySelectorAll('[class*="root_y"]')) {
        const isSpeaking = Array.from(el.classList).some(c => c.startsWith('rootStroke'));
        if (!isSpeaking) continue;
        const nameEl = el.querySelector('[class*="TextName"]');
        const name = nameEl?.textContent?.trim();
        if (name) speakers.push(name);
      }
      return { hasStopBtn, speakers: [...new Set(speakers)] };
    }).catch(() => null);

    if (!domState) return;

    // Read extension draft from localStorage
    const draft = await page.evaluate(() => {
      const keys = Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_'));
      if (!keys.length) return null;
      const key = keys.sort().at(-1); // latest
      try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
    }).catch(() => null);

    const status = draft?.status ?? (domState.hasStopBtn ? 'recording (no draft yet)' : 'idle');
    const intervalCount = draft?.intervals?.length ?? 0;

    // Log changes
    if (status !== lastStatus) {
      log(`\n📊 STATUS CHANGE: ${lastStatus ?? '—'} → ${status}`);
      if (draft) {
        log(`   sessionId:   ${draft.sessionId}`);
        log(`   meetingUrl:  ${draft.meetingUrl}`);
        log(`   startedAt:   ${draft.startedAt ? new Date(draft.startedAt).toISOString() : 'null'}`);
        log(`   stoppedAt:   ${draft.stoppedAt ? new Date(draft.stoppedAt).toISOString() : 'null'}`);
      }
      lastStatus = status;
    }

    if (intervalCount !== lastIntervalCount) {
      log(`📈 INTERVALS: ${intervalCount} recorded`);
      if (draft?.intervals?.length) {
        for (const iv of draft.intervals) {
          const dur = iv.endMs != null ? `${iv.endMs - iv.startMs}ms` : 'open';
          log(`   → ${iv.speaker}: ${dur}`);
        }
      }
      lastIntervalCount = intervalCount;
    }

    if (domState.speakers.length > 0) {
      log(`🎤 ACTIVE SPEAKERS (DOM): ${domState.speakers.join(', ')}`);
    }

    if (domState.hasStopBtn) {
      process.stdout.write('.');  // heartbeat dot while recording
    }

  } catch {
    // Page navigating — ignore transient errors
  }
}

// Take screenshot every 10s when on meeting page
let screenshotIndex = 18;
async function periodicScreenshot() {
  if (!onMeetingPage) return;
  try {
    const fname = `${screenshotIndex++}-meeting-state.png`;
    await page.screenshot({ path: `${SCREENSHOT_DIR}/${fname}` });
    log(`\n📸 Screenshot: ${fname}`);
  } catch {}
}

setInterval(poll, POLL_INTERVAL);
setInterval(periodicScreenshot, 10000);

log('Monitoring started. Waiting for meeting...\n');
await new Promise(() => {});
