/**
 * Visualizes speaker timeline JSON files as a PNG chart.
 * Usage: node scripts/visualize-sessions.mjs <file1.json> [file2.json] ...
 * Output: docs/research/screenshots/timeline-visual.png
 */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const files = process.argv.slice(2);
if (!files.length) {
  // Default: all JSON files from today in screenshots dir
  const dir = resolve(ROOT, 'docs/research/screenshots');
  const { readdirSync } = await import('fs');
  const today = new Date().toISOString().slice(0, 10);
  files.push(
    ...readdirSync(dir)
      .filter(f => f.startsWith(`telemost-speaker-timeline-${today}`) && f.endsWith('.json') && !f.includes('partial'))
      .sort()
      .map(f => resolve(dir, f))
  );
}

if (!files.length) {
  console.error('No JSON files found');
  process.exit(1);
}

const sessions = files.map(f => JSON.parse(readFileSync(f, 'utf8')));

// Compute color per speaker
const COLORS = ['#5B6CF6', '#4ECC85', '#F59E0B', '#EC4899', '#8B5CF6'];
const speakerColors = {};
let colorIdx = 0;
for (const s of sessions) {
  for (const iv of s.intervals) {
    if (!speakerColors[iv.speaker]) {
      speakerColors[iv.speaker] = COLORS[colorIdx++ % COLORS.length];
    }
  }
}

// Build HTML
const html = buildHtml(sessions, speakerColors);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.setViewportSize({ width: 900, height: 100 });
await page.setContent(html, { waitUntil: 'networkidle' });

// Auto-fit height
const bodyHeight = await page.evaluate(() => document.body.scrollHeight);
await page.setViewportSize({ width: 900, height: bodyHeight });

const outPath = resolve(ROOT, 'docs/research/screenshots/timeline-visual.png');
await page.screenshot({ path: outPath, fullPage: true });
await browser.close();

console.log(`Saved: ${outPath}`);

// ─── HTML builder ──────────────────────────────────────────────────────────────

function buildHtml(sessions, speakerColors) {
  const BAR_HEIGHT = 32;
  const ROW_GAP = 12;
  const HEADER_H = 44;
  const FOOTER_H = 60;
  const LABEL_W = 110;
  const CHART_W = 720;
  const PAD = 24;

  const speakers = Object.keys(speakerColors);

  // Global time range across all sessions
  const globalStart = Math.min(...sessions.map(s => s.startedAt));
  const globalEnd   = Math.max(...sessions.map(s => s.stoppedAt));
  const totalDur    = globalEnd - globalStart;

  function xPct(ms) {
    return ((ms - globalStart) / totalDur * 100).toFixed(3);
  }
  function wPct(startMs, endMs) {
    return ((endMs - startMs) / totalDur * 100).toFixed(3);
  }

  // Sessions layout
  const SESSION_H = HEADER_H + speakers.length * (BAR_HEIGHT + ROW_GAP) + FOOTER_H;
  const TOTAL_H   = sessions.length * (SESSION_H + 24) + 80;

  let sessionBlocks = '';
  sessions.forEach((s, si) => {
    const durSec = ((s.stoppedAt - s.startedAt) / 1000).toFixed(1);
    const startLabel = new Date(s.startedAt).toISOString().slice(11, 19);

    // Session time span relative to global
    const sStartPct = xPct(s.startedAt);
    const sWidthPct = wPct(s.startedAt, s.stoppedAt);

    let rows = '';
    speakers.forEach((sp, ri) => {
      const color = speakerColors[sp];
      const ivs = s.intervals.filter(iv => iv.speaker === sp);
      const bars = ivs.map(iv => {
        const x = xPct(iv.startMs);
        const w = wPct(iv.startMs, iv.endMs);
        const durMs = iv.endMs - iv.startMs;
        return `<div title="${sp}: ${(durMs/1000).toFixed(2)}s" style="
          position:absolute;
          left:${x}%;width:${w}%;
          height:${BAR_HEIGHT}px;
          background:${color};
          border-radius:4px;
          opacity:0.92;
        "></div>`;
      }).join('');

      rows += `
        <div style="display:flex;align-items:center;margin-bottom:${ROW_GAP}px;">
          <div style="
            width:${LABEL_W}px;flex-shrink:0;
            font-size:12px;color:#4B5563;
            white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
            padding-right:10px;text-align:right;
          ">${sp}</div>
          <div style="position:relative;flex:1;height:${BAR_HEIGHT}px;
            background:#F3F4F6;border-radius:4px;overflow:hidden;">
            <!-- session active range -->
            <div style="
              position:absolute;
              left:${sStartPct}%;width:${sWidthPct}%;
              height:100%;background:#E5E7EB;
            "></div>
            ${bars}
          </div>
        </div>`;
    });

    // Tick marks every 5s
    const tickCount = Math.ceil(totalDur / 1000 / 5);
    let ticks = '';
    for (let t = 0; t <= tickCount; t++) {
      const ms = globalStart + t * 5000;
      if (ms > globalEnd) break;
      const x = xPct(ms);
      const sec = ((ms - globalStart) / 1000).toFixed(0);
      ticks += `<div style="position:absolute;left:${x}%;transform:translateX(-50%);
        font-size:10px;color:#9CA3AF;">${sec}s</div>`;
    }

    sessionBlocks += `
      <div style="
        background:#fff;border-radius:12px;
        border:1px solid #E5E7EB;
        box-shadow:0 1px 8px rgba(0,0,0,0.06);
        padding:20px ${PAD}px 16px;
        margin-bottom:20px;
      ">
        <!-- Header -->
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;padding-left:${LABEL_W}px;">
          <span style="
            background:#5B6CF6;color:#fff;
            border-radius:20px;padding:3px 12px;
            font-size:12px;font-weight:700;
          ">Запись ${si + 1}</span>
          <span style="font-size:13px;color:#374151;font-weight:600;">${startLabel}</span>
          <span style="font-size:12px;color:#6B7280;">· ${durSec}с · ${s.intervals.length} интервал${s.intervals.length===1?'':'ов'}</span>
          <span style="font-size:11px;color:#9CA3AF;margin-left:auto;font-family:monospace;">${s.sessionId}</span>
        </div>

        <!-- Rows -->
        ${rows}

        <!-- Time axis -->
        <div style="display:flex;align-items:flex-start;margin-top:4px;">
          <div style="width:${LABEL_W}px;flex-shrink:0;"></div>
          <div style="position:relative;flex:1;height:16px;">${ticks}</div>
        </div>
      </div>`;
  });

  // Legend
  const legend = speakers.map(sp => `
    <span style="display:inline-flex;align-items:center;gap:6px;margin-right:16px;">
      <span style="width:14px;height:14px;border-radius:3px;background:${speakerColors[sp]};display:inline-block;"></span>
      <span style="font-size:13px;color:#374151;">${sp}</span>
    </span>`).join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing:border-box; margin:0; padding:0; }
  body {
    font-family: "Segoe UI", system-ui, sans-serif;
    background: #F9FAFB;
    padding: 24px;
  }
</style>
</head>
<body>
  <!-- Title -->
  <div style="margin-bottom:20px;">
    <div style="font-size:18px;font-weight:700;color:#111827;">
      Telemost Speakers — визуализация сессии
    </div>
    <div style="font-size:13px;color:#6B7280;margin-top:4px;">
      Встреча: ${sessions[0].meetingUrl} · ${sessions.length} записи
    </div>
  </div>

  <!-- Sessions -->
  ${sessionBlocks}

  <!-- Legend -->
  <div style="
    background:#fff;border-radius:10px;border:1px solid #E5E7EB;
    padding:14px 24px;display:flex;flex-wrap:wrap;align-items:center;
  ">
    <span style="font-size:12px;font-weight:600;color:#6B7280;margin-right:16px;">Спикеры:</span>
    ${legend}
  </div>
</body>
</html>`;
}
