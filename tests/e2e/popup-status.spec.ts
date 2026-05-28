import { test, expect, BrowserContext } from '@playwright/test';
import { launchExtension } from './helpers/extension';

// ── Test 1: popup renders with no sessions — shows empty state ────────────────
test.describe('Popup UI states — empty state', () => {
  let context: BrowserContext;
  let extId: string;

  test.beforeAll(async () => {
    ({ context, extId } = await launchExtension());
  });

  test.afterAll(async () => {
    await context.close();
  });

  test("popup renders with no sessions — shows empty state", async () => {
    const page = await context.newPage();
    try {
      await page.goto(`chrome-extension://${extId}/popup.html`);

      // Wait for React to hydrate — prefer semantic selectors over div[style]
      await page.locator('text=Нет активных встреч').waitFor({ timeout: 10_000 });

      await expect(page.getByText('Нет активных встреч')).toBeVisible();
    } finally {
      await page.close();
    }
  });
});

// ── Test 2: popup renders correct structure (header + footer) ─────────────────
test.describe('Popup UI states — structure', () => {
  let context: BrowserContext;
  let extId: string;

  test.beforeAll(async () => {
    ({ context, extId } = await launchExtension());
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('popup renders correct structure (header + footer)', async () => {
    const page = await context.newPage();
    try {
      await page.goto(`chrome-extension://${extId}/popup.html`);

      // Wait for React to hydrate — prefer semantic selectors over div[style]
      await page.locator('text=Telemost Speakers').waitFor({ timeout: 10_000 });

      await expect(page.getByText('Telemost Speakers')).toBeVisible();
      await expect(page.getByText('v0.1.0')).toBeVisible();
      await expect(page.getByText('Данные хранятся локально')).toBeVisible();
    } finally {
      await page.close();
    }
  });
});
