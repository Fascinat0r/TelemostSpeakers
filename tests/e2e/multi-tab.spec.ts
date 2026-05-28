import { test, expect, BrowserContext, Page } from '@playwright/test';
import { launchExtension } from './helpers/extension';
import { startFixtureServer, FixtureServer } from './helpers/fixture-server';

// Helper: read all telemost_draft_* keys from localStorage
async function readDraftKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('telemost_draft_')) keys.push(key);
    }
    return keys;
  });
}

// Helper: extract sessionId from first draft key found
async function readFirstSessionId(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('telemost_draft_')) {
        return key.replace('telemost_draft_', '');
      }
    }
    return null;
  });
}

// ── Test 1: two tabs create two independent sessions ──────────────────────────
test.describe('Multi-tab sessions — independent sessions', () => {
  let context: BrowserContext;
  let server: FixtureServer;

  test.beforeAll(async () => {
    [{ context }, server] = await Promise.all([launchExtension(), startFixtureServer()]);
  });

  test.afterAll(async () => {
    await Promise.all([context.close(), server.close()]);
  });

  test('two tabs create two independent sessions', async () => {
    const tab1 = await context.newPage();
    const tab2 = await context.newPage();
    try {
      // Navigate both tabs to different recording fixtures
      await tab1.goto(`${server.baseUrl}/j/recording-on`);
      await tab2.goto(`${server.baseUrl}/j/active-speaker-one`);

      // Wait for both tabs to have written their drafts before reading.
      // Both pages share the same origin localStorage. Each waitForFunction resolves
      // as soon as it sees >= 1 key (its own). Then we wait on tab1 for the combined
      // count to reach >= 2, ensuring tab2's draft is also present.
      await Promise.all([
        tab1.waitForFunction(
          () => Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_')).length > 0,
          { timeout: 20000, polling: 500 }
        ),
        tab2.waitForFunction(
          () => Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_')).length > 0,
          { timeout: 20000, polling: 500 }
        ),
      ]);

      // Now wait on tab1 until the shared localStorage has >= 2 draft keys
      // (tab2's key may have arrived slightly after tab2's own waitForFunction resolved)
      await tab1.waitForFunction(
        () => Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_')).length >= 2,
        { timeout: 20000, polling: 500 }
      );

      // Both tabs share the same localhost origin → same localStorage.
      // Each content script writes its own telemost_draft_<sessionId> key,
      // so we expect at least 2 distinct keys in the shared localStorage.
      const allDraftKeys = await readDraftKeys(tab1);
      expect(allDraftKeys.length).toBeGreaterThanOrEqual(2);

      // Extract the unique sessionIds — they must all be distinct
      const sessionIds = allDraftKeys.map((k) => k.replace('telemost_draft_', ''));
      const uniqueIds = new Set(sessionIds);
      expect(uniqueIds.size).toBeGreaterThanOrEqual(2);
    } finally {
      await tab1.close();
      await tab2.close();
    }
  });
});

// ── Test 2: background tracks both sessions via GET_ALL_SESSIONS ──────────────
test.describe('Multi-tab sessions — background tracks both', () => {
  let context: BrowserContext;
  let extId: string;
  let server: FixtureServer;

  test.beforeAll(async () => {
    [{ context, extId }, server] = await Promise.all([launchExtension(), startFixtureServer()]);
  });

  test.afterAll(async () => {
    await Promise.all([context.close(), server.close()]);
  });

  test('background tracks both sessions via GET_ALL_SESSIONS', async () => {
    // Open the popup page first (needs extension context for chrome.runtime)
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extId}/popup.html`);
    await popup.waitForLoadState('domcontentloaded');

    const tab1 = await context.newPage();
    const tab2 = await context.newPage();
    try {
      await tab1.goto(`${server.baseUrl}/j/recording-on`);
      await tab2.goto(`${server.baseUrl}/j/active-speaker-one`);

      // Wait deterministically for both tabs to have written their drafts
      await Promise.all([
        tab1.waitForFunction(
          () => Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_')).length > 0,
          { timeout: 20000, polling: 500 }
        ),
        tab2.waitForFunction(
          () => Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_')).length > 0,
          { timeout: 20000, polling: 500 }
        ),
      ]);

      // Query background from popup page
      const response = await popup.evaluate(() => {
        return new Promise<unknown>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('sendMessage timed out')), 5000);
          chrome.runtime.sendMessage({ type: 'GET_ALL_SESSIONS' }, (reply) => {
            clearTimeout(timer);
            if (chrome.runtime.lastError) {
              reject(chrome.runtime.lastError);
            } else {
              resolve(reply);
            }
          });
        });
      });

      const sessions =
        Array.isArray(response)
          ? response
          : (response as { sessions?: unknown[] } | null)?.sessions ?? [];

      expect(Array.isArray(sessions)).toBe(true);
      expect((sessions as unknown[]).length).toBeGreaterThanOrEqual(2);
    } finally {
      await tab1.close();
      await tab2.close();
      await popup.close();
    }
  });
});
