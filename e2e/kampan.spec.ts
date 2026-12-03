// कंपन: on an inspected motor the toggle names what moves and where to look; with reduced motion
// it shows the still diagram instead; the simulator shows the injected fault's movement.
import { test, expect } from '@playwright/test';

test('on the inspected motor', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop path');
  await page.goto('/floor');
  await expect(page.locator('.shed-loading')).toHaveCount(0, { timeout: 30000 });
  const k = page.locator('[data-tour="kampan"]');
  await expect(k).toBeDisabled();
  await page.getByRole('button', { name: /Inspect motor/ }).click();
  await k.click();
  await expect(page.locator('.kampan-note')).toContainText('The drive-end housing knocks: check the bearing');
  await expect(page.locator('.kampan-note')).toContainText('÷ 40');
  await k.click();
  await expect(page.locator('.kampan-note')).toHaveCount(0);
});

test('reduced motion shows the still diagram', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop path');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/floor');
  await expect(page.locator('.shed-loading')).toHaveCount(0, { timeout: 30000 });
  await page.getByRole('button', { name: /Inspect motor/ }).click();
  await page.locator('[data-tour="kampan"]').click();
  await expect(page.locator('.kampan-note .msketch svg')).toBeVisible();
  await expect(page.locator('.kampan-note')).toContainText('still diagram');
});

test('the simulator shows the injected fault moving', async ({ page }) => {
  await page.goto('/simulate');
  const m = page.locator('.sim-motion');
  await m.scrollIntoViewIfNeeded();
  await expect(m).toContainText('The drive-end housing knocks');
  await page.locator('.sim-faults button', { hasText: 'Mechanical looseness' }).click();
  await expect(m).toContainText('The base rattles');
});
