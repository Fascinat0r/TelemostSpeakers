import { chromium, BrowserContext } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXT_PATH = path.resolve(__dirname, '../../../.output/chrome-mv3-e2e');

/**
 * Launches Chrome with the extension loaded.
 * IMPORTANT: Caller is responsible for calling `context.close()` when done.
 */
export async function launchExtension(): Promise<{ context: BrowserContext; extId: string }> {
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

  const extId = await new Promise<string>((resolve, reject) => {
    const workers = context.serviceWorkers();
    if (workers.length > 0) {
      resolve(workers[0].url().split('/')[2]);
      return;
    }
    const timer = setTimeout(() => reject(new Error('Extension service worker not found within 8s')), 8000);
    context.once('serviceworker', (w) => {
      clearTimeout(timer);
      resolve(w.url().split('/')[2]);
    });
  });

  return { context, extId };
}
