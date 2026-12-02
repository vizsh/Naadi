// The quiet sound layer: off by default with no AudioContext made; switched on, it makes one and
// the replay punches cards; the switch is remembered.
import { test, expect } from '@playwright/test';

test('off by default, no context; on, it plays and is remembered', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the header switch');
  await page.goto('/floor');
  await page.waitForTimeout(1500);
  await page.locator('[data-tour="replay"]').click();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => document.documentElement.dataset.audio ?? 'none')).toBe('none');
  await page.locator('[data-tour="replay"]').click(); // stop
  const sw = page.locator('.bar-end .sound-switch');
  await expect(sw).toHaveAttribute('aria-pressed', 'false');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-tour="replay"]').click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.audio ?? 'none'), { timeout: 8000 }).not.toBe('none');
  await page.reload();
  await expect(page.locator('.bar-end .sound-switch')).toHaveAttribute('aria-pressed', 'true');
});
