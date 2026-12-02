// The command palette: opened from the keyboard, it finds things in Devanagari and in English,
// moves with the arrow keys and goes with Enter; Esc closes it and focus comes back.
import { test, expect } from '@playwright/test';

test('Ctrl+K, Devanagari and English, keyboard only', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard path');
  await page.goto('/floor');
  await page.waitForTimeout(1200);
  await page.keyboard.press('Control+k');
  const dlg = page.locator('dialog.palette');
  await expect(dlg).toBeVisible();
  const input = dlg.locator('input');
  await expect(input).toBeFocused();
  await input.fill('खट');
  await expect(dlg.locator('[role="option"]').first()).toContainText('खट');
  await input.fill('चक्की');
  await expect(dlg.locator('[role="option"]').first()).toContainText('Chakki');
  await input.fill('BPFO');
  await expect(dlg.locator('[role="option"]').first()).toContainText('BRG-OR-01');
  await input.fill('loom 05');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/machine\/L05/);
  await page.keyboard.press('/');
  await expect(dlg).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
});

test('a machine in another kind of shed switches the setup', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard path');
  await page.goto('/floor');
  await page.waitForTimeout(1200);
  await page.keyboard.press('Control+k');
  await page.locator('dialog.palette input').fill('chakki 3');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/machine\/C03/);
  await expect(page.locator('h1').first()).toContainText(/Chakki 3/);
});

test('opens from the More sheet on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone');
  await page.goto('/floor');
  await page.locator('.mnav button', { hasText: /More/ }).click();
  await page.locator('.msheet-search').click();
  await expect(page.locator('dialog.palette')).toBeVisible();
  await page.locator('dialog.palette input').fill('repair');
  await expect(page.locator('dialog.palette [role="option"]').first()).toBeVisible();
});
