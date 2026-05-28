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
  await page.setViewportSize({ width: 310, height: 600 });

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
  await page.locator('text=Telemost Speakers').waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);

  // Measure the actual content height — crop to it so no empty space below
  const contentHeight = await page.evaluate(() => {
    const el = document.querySelector('body > div, body > style + div');
    return el ? Math.ceil(el.getBoundingClientRect().height) : document.body.scrollHeight;
  });
  await page.setViewportSize({ width: 310, height: Math.max(contentHeight, 80) });

  return page;
}

/**
 * Composes a 1280×800 store screenshot.
 * Layout: realistic Chrome browser chrome (top bar + URL) with the popup
 * appearing at natural size in the top-right corner, over a Telemost-like
 * meeting background. No scaling of the popup.
 */
async function compose(popupPngBase64, iconSvgColor, outFile) {
  const composePage = await context.newPage();
  await composePage.setViewportSize({ width: 1280, height: 800 });

  // Inline SVG icon for the toolbar (green or red circle)
  const iconSvg = `<svg width="20" height="20" viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg">
    <circle cx="11" cy="11" r="11" fill="${iconSvgColor}"/>
    <circle cx="11" cy="11" r="5" fill="white"/>
    <circle cx="11" cy="11" r="2.5" fill="${iconSvgColor}"/>
  </svg>`;
  const iconB64 = Buffer.from(iconSvg).toString('base64');

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  * { box-sizing:border-box; margin:0; padding:0; }
  html, body { width:1280px; height:800px; overflow:hidden; font-family:"Segoe UI","Helvetica Neue",system-ui,sans-serif; }

  /* ── Browser chrome ── */
  .chrome-bar {
    height: 52px;
    background: #202124;
    display: flex;
    align-items: center;
    padding: 0 12px;
    gap: 8px;
    position: relative;
    z-index: 10;
  }
  .nav-btns { display:flex; gap:4px; }
  .nav-btn {
    width:28px; height:28px; border-radius:50%;
    background:#3c3f43; border:none; cursor:pointer;
    display:flex; align-items:center; justify-content:center;
    font-size:13px; color:#9aa0a6;
  }
  .url-bar {
    flex: 1;
    background: #303134;
    height: 32px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    padding: 0 14px;
    gap: 6px;
    margin: 0 8px;
    max-width: 580px;
  }
  .url-bar svg { flex-shrink:0; }
  .url-text { font-size: 13px; color: #bdc1c6; white-space:nowrap; overflow:hidden; }
  .toolbar-icons { display:flex; align-items:center; gap:6px; margin-left:auto; }
  .ext-icon-btn {
    width:32px; height:32px; border-radius:6px;
    display:flex; align-items:center; justify-content:center;
    background: rgba(255,255,255,0.08);
    border: 1.5px solid rgba(255,255,255,0.18);
    position: relative;
    cursor: pointer;
  }
  .ext-icon-btn::after {
    content:'';
    position:absolute;
    bottom:-2px; left:50%; transform:translateX(-50%);
    width:0; height:0;
    border-left:6px solid transparent;
    border-right:6px solid transparent;
    border-bottom:6px solid #fff;
    display: none;
  }
  .ext-icon-btn.active::after { display:block; }

  /* ── Telemost meeting background ── */
  .meeting-bg {
    height: 748px;
    background: #1a1b23;
    position: relative;
    overflow: hidden;
  }
  /* Fake participant tiles */
  .tiles { display:flex; gap:12px; padding:40px; justify-content:center; align-items:center; height:100%; }
  .tile {
    width:380px; height:270px; border-radius:16px;
    background: linear-gradient(145deg, #252630, #1e1f2a);
    border: 1px solid rgba(255,255,255,0.06);
    display:flex; flex-direction:column; align-items:center; justify-content:flex-end; padding:16px;
    position:relative;
  }
  .tile-avatar {
    width:72px; height:72px; border-radius:50%;
    background: linear-gradient(135deg, #5B6CF6, #764ba2);
    display:flex; align-items:center; justify-content:center;
    font-size:28px; font-weight:700; color:white;
    position:absolute; top:50%; left:50%; transform:translate(-50%, -60%);
  }
  .tile-name {
    font-size:13px; color:rgba(255,255,255,0.8); font-weight:500;
    background:rgba(0,0,0,0.4); padding:4px 10px; border-radius:8px;
  }
  .tile.speaking { border-color: #4ECC85; box-shadow: 0 0 0 2px #4ECC8540; }

  /* ── Telemost top bar ── */
  .meeting-topbar {
    position:absolute; top:0; left:0; right:0; height:52px;
    background:rgba(26,27,35,0.95); backdrop-filter:blur(8px);
    display:flex; align-items:center; padding:0 20px;
    border-bottom:1px solid rgba(255,255,255,0.06);
    z-index:5;
  }
  .meeting-title { font-size:14px; font-weight:600; color:rgba(255,255,255,0.9); }
  .meeting-timer { font-size:13px; color:rgba(255,255,255,0.5); margin-left:12px; }
  .rec-badge {
    margin-left:auto; display:flex; align-items:center; gap:6px;
    background:rgba(229,57,53,0.15); border:1px solid rgba(229,57,53,0.3);
    border-radius:20px; padding:4px 12px;
    font-size:12px; font-weight:700; color:#E53935; letter-spacing:.05em;
  }
  .rec-dot { width:7px; height:7px; border-radius:50%; background:#E53935; animation:blink 1.4s infinite; }
  @keyframes blink { 0%,100%{opacity:1} 50%{opacity:.4} }

  /* ── Popup positioned top-right, natural size ── */
  /*
   * Chrome bar: padding 0 12px, icon button 32px wide
   * → icon center is at (12 + 16) = 28px from right edge of viewport
   * Popup right edge at 6px → arrow at right:22px → icon center = 6+22 = 28px ✓
   */
  .popup-anchor {
    position: absolute;
    top: 52px;
    right: 6px;
    z-index: 20;
    filter: drop-shadow(0 8px 32px rgba(0,0,0,0.55));
  }
  .popup-anchor::before {
    content:'';
    position:absolute;
    top:-7px; right:22px;
    width:0; height:0;
    border-left:7px solid transparent;
    border-right:7px solid transparent;
    border-bottom:7px solid #F0F0F5;
    filter:drop-shadow(0 -2px 3px rgba(0,0,0,0.15));
  }
  .popup-anchor img {
    display:block;
    width:310px;
    height:auto;
    border-radius:14px;
  }
</style>
</head>
<body>

  <!-- Chrome top bar -->
  <div class="chrome-bar">
    <div class="nav-btns">
      <div class="nav-btn">‹</div>
      <div class="nav-btn">›</div>
      <div class="nav-btn">↻</div>
    </div>
    <div class="url-bar">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <rect x="1" y="5" width="12" height="8" rx="2" stroke="#9aa0a6" stroke-width="1.2"/>
        <path d="M4 5V3.5a3 3 0 016 0V5" stroke="#9aa0a6" stroke-width="1.2"/>
      </svg>
      <span class="url-text">telemost.yandex.ru/j/12345678901234</span>
    </div>
    <div class="toolbar-icons">
      <div class="ext-icon-btn active">
        <img src="data:image/svg+xml;base64,${iconB64}" width="20" height="20"/>
      </div>
    </div>
  </div>

  <!-- Meeting background -->
  <div class="meeting-bg">
    <div class="meeting-topbar">
      <span class="meeting-title">Встреча 28 мая</span>
      <span class="meeting-timer">00:14:32</span>
      <div class="rec-badge"><div class="rec-dot"></div>REC</div>
    </div>
    <div class="tiles">
      <div class="tile speaking">
        <div class="tile-avatar">ИИ</div>
        <div class="tile-name">Иван Иванов</div>
      </div>
      <div class="tile">
        <div class="tile-avatar" style="background:linear-gradient(135deg,#F59E0B,#EC4899)">ПП</div>
        <div class="tile-name">Петр Петров</div>
      </div>
    </div>

    <!-- Popup at natural size in top-right corner -->
    <div class="popup-anchor">
      <img src="data:image/png;base64,${popupPngBase64}" alt="popup"/>
    </div>
  </div>

</body>
</html>`;

  await composePage.setContent(html, { waitUntil: 'load' });
  await composePage.waitForTimeout(300);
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
  await compose(b64, '#4ECC85', `${OUT}/screenshot-1.png`);
}

// ── State 2 — Meeting open, not recording ────────────────────────────────────

console.log('\n[2/3] Capturing meeting-active state...');
{
  const page = await openPopup(meetingActive);
  const pngBuffer = await page.screenshot({ fullPage: true });
  await page.close();
  const b64 = pngBuffer.toString('base64');
  await compose(b64, '#4ECC85', `${OUT}/screenshot-2.png`);
}

// ── State 3 — Recording active ───────────────────────────────────────────────

console.log('\n[3/3] Capturing recording state...');
{
  const page = await openPopup(recording);
  const pngBuffer = await page.screenshot({ fullPage: true });
  await page.close();
  const b64 = pngBuffer.toString('base64');
  await compose(b64, '#E53935', `${OUT}/screenshot-3.png`);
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
