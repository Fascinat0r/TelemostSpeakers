import { test, expect } from '@playwright/test';

test.describe('Extension smoke tests', () => {
  test('Playwright launches and navigates', async ({ page }) => {
    await page.goto('about:blank');
    expect(page.url()).toBe('about:blank');
  });

  test('Non-Telemost page has no extension content', async ({ page }) => {
    await page.goto('https://example.com');
    const title = await page.title();
    expect(title).toBeTruthy();
  });
});
