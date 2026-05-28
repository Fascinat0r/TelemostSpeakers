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

// Helper: parse first draft from localStorage, returns null if none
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

// ── Test 1: no draft created when recording button absent ─────────────────────
test.describe('Timeline export — no draft without recording button', () => {
  let context: BrowserContext;
  let server: FixtureServer;

  test.beforeAll(async () => {
    [{ context }, server] = await Promise.all([launchExtension(), startFixtureServer()]);
  });

  test.afterAll(async () => {
    await Promise.all([context.close(), server.close()]);
  });

  test('no draft created when recording button absent', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`${server.baseUrl}/j/recording-off`);
      // Give content script time to initialize (no recording button present)
      await page.waitForTimeout(1500);

      const draftKeys = await readDraftKeys(page);
      expect(draftKeys).toHaveLength(0);
    } finally {
      await page.close();
    }
  });
});

// ── Test 2: draft saved to localStorage when recording starts ─────────────────
test.describe('Timeline export — draft saved on recording start', () => {
  let context: BrowserContext;
  let server: FixtureServer;

  test.beforeAll(async () => {
    [{ context }, server] = await Promise.all([launchExtension(), startFixtureServer()]);
  });

  test.afterAll(async () => {
    await Promise.all([context.close(), server.close()]);
  });

  test('draft saved to localStorage when recording starts', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`${server.baseUrl}/j/recording-on`);

      // Wait deterministically for at least 1 draft key to appear
      await page.waitForFunction(
        () => Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_')).length > 0,
        { timeout: 20000, polling: 500 }
      );

      // Wait deterministically for the draft to reach 'recording' status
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

      const draftKeys = await readDraftKeys(page);
      expect(draftKeys.length).toBeGreaterThanOrEqual(1);

      const draft = await readFirstDraft(page);
      expect(draft).not.toBeNull();
      expect(draft!.status).toBe('recording');
    } finally {
      await page.close();
    }
  });
});

// ── Test 3: speaker intervals captured in draft ───────────────────────────────
test.describe('Timeline export — speaker intervals in draft', () => {
  let context: BrowserContext;
  let server: FixtureServer;

  test.beforeAll(async () => {
    [{ context }, server] = await Promise.all([launchExtension(), startFixtureServer()]);
  });

  test.afterAll(async () => {
    await Promise.all([context.close(), server.close()]);
  });

  test('speaker intervals captured in draft', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`${server.baseUrl}/j/active-speaker-one`);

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

      // Navigate away to root (triggers beforeunload → markPartial → saveCrashDraft
      // which closes open speaker intervals and writes them to the draft).
      // Root path is not matched by content script so recovery manager won't clear the draft.
      await page.goto(`${server.baseUrl}/`);
      await page.waitForTimeout(500);

      // Read draft from localStorage (same origin as /j/* pages)
      const draft = await readFirstDraft(page);
      expect(draft).not.toBeNull();

      const intervals = draft!.intervals as Array<{ speaker: string }>;
      expect(intervals.length).toBeGreaterThanOrEqual(1);
      expect(intervals[0].speaker).toBe('Петр Петров');
    } finally {
      await page.close();
    }
  });
});

// ── Test 4: second recording starts fresh after first stops ───────────────────
test.describe('Timeline export — second recording fresh session', () => {
  let context: BrowserContext;
  let server: FixtureServer;

  test.beforeAll(async () => {
    [{ context }, server] = await Promise.all([launchExtension(), startFixtureServer()]);
  });

  test.afterAll(async () => {
    await Promise.all([context.close(), server.close()]);
  });

  test('second recording starts fresh after first stops', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`${server.baseUrl}/j/recording-on`);

      // Wait deterministically for first draft to appear
      await page.waitForFunction(
        () => Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_')).length > 0,
        { timeout: 20000, polling: 500 }
      );

      // Read first sessionId from localStorage
      const firstDraftKeys = await readDraftKeys(page);
      expect(firstDraftKeys.length).toBeGreaterThanOrEqual(1);
      const firstSessionId = firstDraftKeys[0].replace('telemost_draft_', '');

      // Simulate recording stop: remove the stop button from the DOM
      await page.evaluate(() => {
        document.querySelector('[data-testid="local-recording-stop-button"]')?.remove();
      });

      // Wait for RecordingWatcher (polls every 1s) to detect change + export
      await page.waitForTimeout(2000);

      // After stopSessionRecording(), the old draft stays in localStorage (not auto-cleared —
      // only RecoveryManager clears it on next page load). Just verify the stop was detected.
      // The key check is that after starting a NEW recording, it gets a DIFFERENT sessionId.

      // Simulate recording start again: inject the stop button back
      await page.evaluate(() => {
        const btn = document.createElement('button');
        btn.setAttribute('data-testid', 'local-recording-stop-button');
        document.body.appendChild(btn);
      });

      // Wait deterministically for a new (different) draft key to appear
      await page.waitForFunction(
        (oldSessionId) => {
          const keys = Object.keys(localStorage).filter(k => k.startsWith('telemost_draft_'));
          return keys.some(k => k.replace('telemost_draft_', '') !== oldSessionId);
        },
        firstSessionId,
        { timeout: 20000, polling: 500 }
      );

      // Read all draft keys: we should now have a NEW draft with a DIFFERENT sessionId
      const newDraftKeys = await readDraftKeys(page);
      expect(newDraftKeys.length).toBeGreaterThanOrEqual(1);
      // At least one draft key must differ from the first sessionId
      const hasNewSession = newDraftKeys.some(
        (k) => k.replace('telemost_draft_', '') !== firstSessionId
      );
      expect(hasNewSession).toBe(true);
    } finally {
      await page.close();
    }
  });
});

// ── Test 5: downloaded filename matches Telemost's convention ─────────────────
test.describe('Timeline export — filename format', () => {
  let context: BrowserContext;
  let server: FixtureServer;

  test.beforeAll(async () => {
    [{ context }, server] = await Promise.all([launchExtension(), startFixtureServer()]);
  });

  test.afterAll(async () => {
    await Promise.all([context.close(), server.close()]);
  });

  test('filename matches "Запись встречи DD.MM.YYYY HH-MM-SS - спикеры.json"', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`${server.baseUrl}/j/recording-on`);

      // Wait for recording to start and draft to appear
      await page.waitForFunction(
        () => Object.keys(localStorage).some(k => k.startsWith('telemost_draft_')),
        { timeout: 20000, polling: 500 }
      );

      // Set up download listener BEFORE triggering stop
      const downloadPromise = page.waitForEvent('download', { timeout: 10000 });

      // Simulate recording stop by removing the stop button
      await page.evaluate(() => {
        document.querySelector('[data-testid="local-recording-stop-button"]')?.remove();
      });

      const download = await downloadPromise;
      const filename = download.suggestedFilename();

      // Must match Telemost's own format with "спикеры" suffix
      // Pattern: "Запись встречи DD.MM.YYYY HH-MM-SS - спикеры.json"
      expect(filename, `Got: "${filename}"`).toMatch(
        /^Запись встречи \d{2}\.\d{2}\.\d{4} \d{2}-\d{2}-\d{2} - спикеры\.json$/
      );

      // Verify it's a valid JSON inside
      const path = await download.path();
      if (path) {
        const { readFileSync } = await import('fs');
        const content = JSON.parse(readFileSync(path, 'utf8'));
        expect(content.status).toBe('stopped');
        expect(typeof content.startedAt).toBe('number');
      }
    } finally {
      await page.close();
    }
  });
});
