/**
 * Generates extension icon PNG files using Playwright headless rendering.
 * Outputs to public/icons/ at sizes 16, 32, 48, 128.
 * Two variants: normal (green) and recording (red).
 *
 * Usage: node scripts/generate-icons.mjs
 */
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../public/icons');
mkdirSync(OUT_DIR, { recursive: true });

const SIZES = [16, 32, 48, 128];

// Normal icon: green circle (matches TmLogo in popup)
const normalSvg = (size) => `
<html>
<body style="margin:0;padding:0;background:transparent;">
<svg width="${size}" height="${size}" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="11" cy="11" r="11" fill="#4ECC85"/>
  <circle cx="11" cy="11" r="5" fill="white"/>
  <circle cx="11" cy="11" r="2.5" fill="#4ECC85"/>
</svg>
</body>
</html>`;

// Recording icon: red circle with inner dot
const recordingSvg = (size) => `
<html>
<body style="margin:0;padding:0;background:transparent;">
<svg width="${size}" height="${size}" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="11" cy="11" r="11" fill="#E53935"/>
  <circle cx="11" cy="11" r="4" fill="white"/>
  <circle cx="11" cy="11" r="2" fill="#E53935"/>
</svg>
</body>
</html>`;

const browser = await chromium.launch({ headless: true });

for (const size of SIZES) {
  const page = await browser.newPage();
  await page.setViewportSize({ width: size, height: size });

  // Normal icon
  await page.setContent(normalSvg(size), { waitUntil: 'load' });
  await page.screenshot({
    path: `${OUT_DIR}/icon-${size}.png`,
    clip: { x: 0, y: 0, width: size, height: size },
    omitBackground: true,
  });
  console.log(`Generated icon-${size}.png`);

  // Recording icon
  await page.setContent(recordingSvg(size), { waitUntil: 'load' });
  await page.screenshot({
    path: `${OUT_DIR}/icon-recording-${size}.png`,
    clip: { x: 0, y: 0, width: size, height: size },
    omitBackground: true,
  });
  console.log(`Generated icon-recording-${size}.png`);

  await page.close();
}

await browser.close();
console.log('Done! Icons written to public/icons/');
