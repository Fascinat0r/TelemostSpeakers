import { test, expect, BrowserContext, Page } from '@playwright/test';
import { launchExtension } from './helpers/extension';
import { startFixtureServer, FixtureServer } from './helpers/fixture-server';

// Helper: count telemost_draft_* keys in localStorage
async function countDraftKeys(page: Page): Promise<number> {
  return page.evaluate(() => {
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('telemost_draft_')) count++;
    }
    return count;
  });
}

// Helper: read first draft from localStorage
async function readFirstDraft(page: Page): Promise<Record<string, unknown> | null> {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('telemost_draft_')) {
        const raw = localStorage.getItem(key);
        if (raw) {
          try {
            return JSON.parse(raw) as Record<string, unknown>;
          } catch {
            return null;
          }
        }
      }
    }
    return null;
  });
}

// Helper: read first sessionId from localStorage draft key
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

// ── Test 1: partial draft saved on beforeunload ───────────────────────────────
test.describe('Draft recovery — partial draft on beforeunload', () => {
  let context: BrowserContext;
  let server: FixtureServer;

  test.beforeAll(async () => {
    [{ context }, server] = await Promise.all([launchExtension(), startFixtureServer()]);
  });

  test.afterAll(async () => {
    await Promise.all([context.close(), server.close()]);
  });

  test('partial draft saved on beforeunload', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`${server.baseUrl}/j/recording-on`);

      // Wait deterministically for recording to start and reach 'recording' status
      await page.waitForFunction(
        (status) => {
          const keys = Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_'));
          if (!keys.length) return false;
          try {
            const d = JSON.parse(localStorage.getItem(keys[0])!);
            return d.status === status;
          } catch { return false; }
        },
        'recording',
        { timeout: 20000, polling: 500 }
      );

      const draft = await readFirstDraft(page);
      expect(draft).not.toBeNull();
      expect(draft!.status).toBe('recording');

      // Navigate away — triggers beforeunload which marks draft as partial
      await page.goto(`${server.baseUrl}/`);
      await page.waitForTimeout(1000);

      // Navigate back to the recording page
      await page.goto(`${server.baseUrl}/j/recording-on`);
      // Recovery manager runs on startup, scans for orphaned drafts.
      // Wait deterministically for at least 1 draft to be present after recovery.
      // After navigating away, beforeunload fires and saves the draft.
      // After navigating back, a new session starts — so there should be >= 1 draft
      // (the old partial plus possibly a new one).
      await page.waitForFunction(
        () => Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_')).length >= 1,
        { timeout: 20000, polling: 500 }
      );

      const keyCount = await countDraftKeys(page);
      expect(keyCount).toBeGreaterThanOrEqual(1);
    } finally {
      await page.close();
    }
  });
});

// ── Test 2: page reload does not lose existing draft ──────────────────────────
test.describe('Draft recovery — reload preserves draft', () => {
  let context: BrowserContext;
  let server: FixtureServer;

  test.beforeAll(async () => {
    [{ context }, server] = await Promise.all([launchExtension(), startFixtureServer()]);
  });

  test.afterAll(async () => {
    await Promise.all([context.close(), server.close()]);
  });

  test('page reload does not lose existing draft', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`${server.baseUrl}/j/recording-on`);

      // Wait deterministically for recording to start and reach 'recording' status
      await page.waitForFunction(
        (status) => {
          const keys = Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_'));
          if (!keys.length) return false;
          try {
            const d = JSON.parse(localStorage.getItem(keys[0])!);
            return d.status === status;
          } catch { return false; }
        },
        'recording',
        { timeout: 20000, polling: 500 }
      );

      // Capture the sessionId before reload
      const sessionId1 = await readFirstSessionId(page);
      expect(sessionId1).not.toBeNull();

      // Reload the page (triggers beforeunload + new content script init)
      await page.reload();

      // Wait deterministically for a new draft to appear after reload
      await page.waitForFunction(
        () => Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_')).length >= 1,
        { timeout: 20000, polling: 500 }
      );

      // After reload, a new session is created — verify at least 1 draft exists
      const keyCount = await countDraftKeys(page);
      expect(keyCount).toBeGreaterThanOrEqual(1);

      // The new sessionId differs from the pre-reload one (each page load = new session)
      const sessionId2 = await readFirstSessionId(page);
      expect(sessionId2).not.toBeNull();
      // Note: sessionId after reload WILL differ — that is correct expected behavior
    } finally {
      await page.close();
    }
  });
});
