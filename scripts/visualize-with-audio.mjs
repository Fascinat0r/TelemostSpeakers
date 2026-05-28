/**
 * Extracts audio volume from .webm recordings and overlays
 * onto the speaker timeline visualization.
 *
 * Usage: node scripts/visualize-with-audio.mjs
 *
 * Expects matching pairs of:
 *   telemost-speaker-timeline-*.json  (from extension)
 *   Запись встречи *.webm             (from Telemost)
 * in docs/research/screenshots/
 */
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT    = resolve(__dirname, '..');
const SCREENS = resolve(ROOT, 'docs/research/screenshots');

// ─── 1. Load JSON sessions ────────────────────────────────────────────────────
const args = process.argv.slice(2);
let jsonFiles;
if (args.length) {
  jsonFiles = args.map(f => JSON.parse(readFileSync(resolve(f), 'utf8')));
} else {
  const today = new Date().toISOString().slice(0, 10);
  jsonFiles = readdirSync(SCREENS)
    .filter(f =>
      f.startsWith(`telemost-speaker-timeline-${today}`) &&
      f.endsWith('.json') &&
      !f.includes('partial')
    )
    .sort()
    .map(f => JSON.parse(readFileSync(resolve(SCREENS, f), 'utf8')));
}

if (!jsonFiles.length) {
  console.error('No JSON sessions found for today');
  process.exit(1);
}

// ─── 2. Match webm files to sessions ─────────────────────────────────────────
//
// JSON startedAt is a Unix ms timestamp.
// Webm filename contains Moscow time (UTC+3) e.g. "16-04-37"
// We match by converting startedAt → Moscow HH-MM-SS.
//
function toMoscowHHMMSS(unixMs) {
  const d = new Date(unixMs);
  const moscow = new Date(d.getTime() + 3 * 3600 * 1000);
  return moscow.toISOString().slice(11, 19).replace(/:/g, '-');
}

const webmFiles = readdirSync(SCREENS).filter(f => f.endsWith('.webm'));

const sessions = jsonFiles.map((json, i) => {
  // Try ±3 second window — pick closest match (shortest duration = best fit)
  let webm = null;
  const candidates = [];
  for (let delta = -3; delta <= 3; delta++) {
    const t = toMoscowHHMMSS(json.startedAt + delta * 1000);
    const match = webmFiles.find(f => f.includes(t));
    if (match && !candidates.find(c => c.name === match)) {
      candidates.push({ name: match, delta: Math.abs(delta) });
    }
  }
  if (candidates.length) {
    // Prefer closest match; if tied, pick the one not already used
    candidates.sort((a, b) => a.delta - b.delta);
    webm = candidates[0].name;
  }
  if (!webm) console.warn(`Session ${i+1}: no webm for ${toMoscowHHMMSS(json.startedAt)} ±2s`);
  return {
    json,
    webmPath: webm ? resolve(SCREENS, webm) : null,
    label: `Запись ${i + 1}`,
  };
});

// ─── 3. Extract volume via ffmpeg → raw f32le PCM → RMS per window ───────────
const SAMPLE_RATE  = 8000;   // Hz — low rate enough for volume envelope
const WINDOW_MS    = 50;     // ms per RMS bucket
const WINDOW_SAMP  = Math.floor(SAMPLE_RATE * WINDOW_MS / 1000);

function extractVolume(webmPath) {
  if (!webmPath) return null;

  // ffmpeg: decode audio to mono f32le PCM on stdout
  const result = spawnSync('ffmpeg', [
    '-i', webmPath,
    '-vn',           // no video
    '-ac', '1',      // mono
    '-ar', String(SAMPLE_RATE),
    '-f', 'f32le',
    'pipe:1',
  ], { maxBuffer: 50 * 1024 * 1024 });  // 50 MB

  if (result.error || result.status !== 0) {
    console.warn('ffmpeg error:', result.stderr?.toString().slice(-200));
    return null;
  }

  const buf    = result.stdout;
  const floats = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));

  // Compute RMS per window
  const buckets = [];
  for (let i = 0; i + WINDOW_SAMP <= floats.length; i += WINDOW_SAMP) {
    let sum = 0;
    for (let j = i; j < i + WINDOW_SAMP; j++) {
      sum += floats[j] * floats[j];
    }
    const rms = Math.sqrt(sum / WINDOW_SAMP);
    buckets.push(rms);
  }

  // Normalise 0–1 with soft clip at 95th percentile
  const sorted  = [...buckets].sort((a, b) => a - b);
  const p95     = sorted[Math.floor(sorted.length * 0.95)] || 1;
  const normed  = buckets.map(v => Math.min(v / p95, 1));

  return normed;  // one value per WINDOW_MS
}

console.log('Extracting audio volume from webm files...');
for (const s of sessions) {
  s.volume = extractVolume(s.webmPath);
  if (s.volume) {
    console.log(`  ${s.label}: ${s.volume.length} buckets × ${WINDOW_MS}ms = ${(s.volume.length * WINDOW_MS / 1000).toFixed(1)}s of audio`);
  } else {
    console.log(`  ${s.label}: no audio (no matching webm)`);
  }
}

// ─── 4. Build HTML ────────────────────────────────────────────────────────────
const COLORS = ['#5B6CF6', '#4ECC85', '#F59E0B', '#EC4899', '#8B5CF6'];
const speakerColors = {};
let colorIdx = 0;
for (const { json } of sessions) {
  for (const iv of json.intervals) {
    if (!speakerColors[iv.speaker]) {
      speakerColors[iv.speaker] = COLORS[colorIdx++ % COLORS.length];
    }
  }
}

const speakers = Object.keys(speakerColors);

// Global time range
const globalStart = Math.min(...sessions.map(s => s.json.startedAt));
const globalEnd   = Math.max(...sessions.map(s => s.json.stoppedAt));
const totalDur    = globalEnd - globalStart;   // ms

function xPct(ms)             { return ((ms - globalStart) / totalDur * 100).toFixed(4); }
function wPct(startMs, endMs) { return ((endMs - startMs)  / totalDur * 100).toFixed(4); }

const LABEL_W = 120;

// Returns a self-contained div showing the waveform for this session
// within the GLOBAL timeline coordinate space.
function renderVolumeRow(volume, sessionStartMs, sessionDurMs) {
  const ROW_H = 40;

  if (!volume || !volume.length) {
    return `
      <div style="display:flex;align-items:center;margin-bottom:10px;">
        <div style="width:${LABEL_W}px;flex-shrink:0;font-size:12px;color:#9CA3AF;
          padding-right:10px;text-align:right;">нет аудио</div>
        <div style="flex:1;height:${ROW_H}px;background:#F9FAFB;border-radius:4px;
          display:flex;align-items:center;justify-content:center;
          font-size:11px;color:#D1D5DB;">—</div>
      </div>`;
  }

  const sStartPct = parseFloat(xPct(sessionStartMs));
  const sWidthPct = parseFloat(wPct(sessionStartMs, sessionStartMs + sessionDurMs));

  // Build polyline points in the session's LOCAL coordinate space (0–100)
  const localPoints = volume.map((v, i) => {
    const localX = (i / volume.length) * 100;
    const y = (1 - v) * 100;
    return `${localX.toFixed(2)},${y.toFixed(2)}`;
  });
  const lastLocalX = ((volume.length - 1) / volume.length * 100).toFixed(2);
  const closePath  = `${lastLocalX},100 0,100`;

  // SVG fill: orange waveform
  const svgInner = `
    <svg viewBox="0 0 100 100" preserveAspectRatio="none"
      style="width:100%;height:100%;display:block;">
      <polygon
        points="${localPoints.join(' ')} ${closePath}"
        fill="rgba(249,115,22,0.35)"
        stroke="rgba(249,115,22,0.85)"
        stroke-width="1.2"
        vector-effect="non-scaling-stroke"
      />
    </svg>`;

  return `
    <div style="display:flex;align-items:center;margin-bottom:10px;">
      <div style="width:${LABEL_W}px;flex-shrink:0;font-size:12px;color:#9CA3AF;
        padding-right:10px;text-align:right;white-space:nowrap;">🔊 громкость</div>
      <div style="position:relative;flex:1;height:${ROW_H}px;
        background:#FFF7ED;border-radius:4px;overflow:hidden;">
        <!-- grey out area outside this session -->
        <div style="position:absolute;inset:0;background:#F3F4F6;"></div>
        <!-- active session window -->
        <div style="position:absolute;left:${sStartPct}%;width:${sWidthPct}%;
          height:100%;background:#FFF7ED;">
          ${svgInner}
        </div>
      </div>
    </div>`;
}

function buildSessionBlock(s, si) {
  const { json, volume, label } = s;
  const durSec     = ((json.stoppedAt - json.startedAt) / 1000).toFixed(1);
  const startLabel = toMoscowHHMMSS(json.startedAt).replace(/-/g, ':');
  const sStartPct  = xPct(json.startedAt);
  const sWidthPct  = wPct(json.startedAt, json.stoppedAt);
  const sessionDurMs = json.stoppedAt - json.startedAt;

  // Volume waveform row (separate, above speaker rows)
  const volRow = renderVolumeRow(volume, json.startedAt, sessionDurMs);

  // Speaker detection rows
  const rows = speakers.map(sp => {
    const color = speakerColors[sp];
    const ivs   = json.intervals.filter(iv => iv.speaker === sp);

    const bars = ivs.map(iv => {
      const x = xPct(iv.startMs);
      const w = wPct(iv.startMs, iv.endMs);
      const durMs = iv.endMs - iv.startMs;
      return `<div title="${sp}: ${(durMs/1000).toFixed(2)}s" style="
        position:absolute;left:${x}%;width:${w}%;
        height:100%;background:${color};
        border-radius:3px;opacity:0.9;z-index:2;
      "></div>`;
    }).join('');

    return `
      <div style="display:flex;align-items:center;margin-bottom:10px;">
        <div style="
          width:${LABEL_W}px;flex-shrink:0;
          font-size:12px;color:#374151;font-weight:500;
          white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
          padding-right:10px;text-align:right;
        ">${sp}</div>
        <div style="position:relative;flex:1;height:36px;
          background:#F3F4F6;border-radius:4px;overflow:hidden;">
          <!-- session active range -->
          <div style="position:absolute;left:${sStartPct}%;width:${sWidthPct}%;
            height:100%;background:#EEF2FF;z-index:0;"></div>
          ${bars}
        </div>
      </div>`;
  }).join('');

  // Tick marks every 5s
  const tickCount = Math.ceil(totalDur / 1000 / 5);
  let ticks = '';
  for (let t = 0; t * 5000 <= totalDur; t++) {
    const ms  = globalStart + t * 5000;
    if (ms > globalEnd + 1000) break;
    const x   = xPct(ms);
    const sec = (t * 5).toString();
    ticks += `<div style="position:absolute;left:${x}%;transform:translateX(-50%);
      font-size:10px;color:#9CA3AF;">${sec}s</div>`;
  }

  return `
    <div style="background:#fff;border-radius:12px;
      border:1px solid #E5E7EB;box-shadow:0 1px 8px rgba(0,0,0,0.06);
      padding:18px 20px 14px;margin-bottom:16px;">
      <!-- header -->
      <div style="display:flex;align-items:center;gap:10px;
        margin-bottom:14px;padding-left:${LABEL_W}px;">
        <span style="background:#5B6CF6;color:#fff;border-radius:20px;
          padding:3px 12px;font-size:12px;font-weight:700;">${label}</span>
        <span style="font-size:13px;color:#374151;font-weight:600;">${startLabel}</span>
        <span style="font-size:12px;color:#6B7280;">· ${durSec}с · ${json.intervals.length} интервал${json.intervals.length===1?'':'ов'}</span>
        ${volume ? `<span style="font-size:11px;color:#F97316;margin-left:4px;">🔊 аудио</span>` : ''}
        <span style="font-size:11px;color:#9CA3AF;margin-left:auto;font-family:monospace;">${json.sessionId}</span>
      </div>
      ${volRow}
      ${rows}
      <!-- time axis -->
      <div style="display:flex;margin-top:2px;">
        <div style="width:${LABEL_W}px;flex-shrink:0;"></div>
        <div style="position:relative;flex:1;height:16px;">${ticks}</div>
      </div>
    </div>`;
}

const legend = speakers.map(sp => `
  <span style="display:inline-flex;align-items:center;gap:6px;margin-right:16px;">
    <span style="width:14px;height:14px;border-radius:3px;
      background:${speakerColors[sp]};display:inline-block;"></span>
    <span style="font-size:13px;color:#374151;">${sp}</span>
  </span>`).join('');

const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>* { box-sizing:border-box;margin:0;padding:0; }
body { font-family:"Segoe UI",system-ui,sans-serif;background:#F9FAFB;padding:24px; }
</style></head><body>
  <div style="margin-bottom:20px;">
    <div style="font-size:18px;font-weight:700;color:#111827;">
      Telemost Speakers — аудио + таймлайн
    </div>
    <div style="font-size:13px;color:#6B7280;margin-top:4px;">
      ${sessions[0].json.meetingUrl} · ${sessions.length} записи
      · <span style="color:#F97316;">█</span> громкость (нормализована)
      · <span style="color:#5B6CF6;">█</span> детекция спикера
    </div>
  </div>
  ${sessions.map((s, i) => buildSessionBlock(s, i)).join('')}
  <div style="background:#fff;border-radius:10px;border:1px solid #E5E7EB;
    padding:14px 24px;display:flex;flex-wrap:wrap;align-items:center;">
    <span style="font-size:12px;font-weight:600;color:#6B7280;margin-right:16px;">Спикеры:</span>
    ${legend}
    <span style="display:inline-flex;align-items:center;gap:6px;margin-right:16px;">
      <span style="width:14px;height:10px;border-radius:2px;
        background:rgba(251,146,60,0.4);border:1px solid rgba(251,146,60,0.7);display:inline-block;"></span>
      <span style="font-size:13px;color:#374151;">Громкость из видео</span>
    </span>
  </div>
</body></html>`;

// ─── 5. Render with Playwright ────────────────────────────────────────────────
console.log('Rendering PNG...');
const browser = await chromium.launch({ headless: true });
const page    = await browser.newPage();
await page.setViewportSize({ width: 960, height: 100 });
await page.setContent(html, { waitUntil: 'networkidle' });
const h = await page.evaluate(() => document.body.scrollHeight);
await page.setViewportSize({ width: 960, height: h });

const outPath = resolve(SCREENS, 'timeline-audio-visual.png');
await page.screenshot({ path: outPath, fullPage: true });
await browser.close();
console.log(`Saved: ${outPath}`);
