// The floor on a desktop: the shed is the first screen, Approve is in view, and the card record
// is a drawer that opens and closes from the keyboard alone.
import { test, expect } from '@playwright/test';

test.describe('floor drawer', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1100, 'desktop only');

  test('the shed leads and Approve is in view', async ({ page }) => {
    await page.goto('/floor');
    const shed = page.locator('.shed-wrap');
    await expect(shed).toBeVisible();
    const box = await shed.boundingBox();
    expect(box!.y).toBeLessThan(300);
    expect(box!.y + box!.height).toBeGreaterThan(820);
    const approve = page.locator('.decision .actions .btn.primary').first();
    const a = await approve.boundingBox();
    expect(a!.y + a!.height).toBeLessThanOrEqual(900);
  });

  test('the drawer opens and closes from the keyboard', async ({ page }) => {
    await page.goto('/floor');
    const handle = page.locator('.drawer-handle');
    const body = page.locator('#record-body');
    await expect(handle).toHaveAttribute('aria-expanded', 'false');
    await expect(body).toBeHidden();
    await handle.focus();
    await page.keyboard.press('Enter');
    await expect(handle).toHaveAttribute('aria-expanded', 'true');
    await expect(body).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('.drawer')).toHaveAttribute('data-state', 'full');
    await body.locator('button').first().focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('.drawer')).toHaveAttribute('data-state', 'closed');
    await expect(handle).toBeFocused();
    await page.keyboard.press('r');
    await expect(page.locator('.drawer')).toHaveAttribute('data-state', 'half');
  });

  test('the record works inside the drawer', async ({ page }) => {
    await page.goto('/floor');
    // under a parallel run the 3D takes a while; the drawer is the subject here, not the shed
    await expect(page.locator('.shed-loading')).toHaveCount(0, { timeout: 30000 });
    await page.locator('.drawer-handle').click();
    await expect(page.locator('#record-body .dd')).toBeVisible({ timeout: 15000 });
    await page.locator('#record-body button[aria-expanded]', { hasText: 'Table' }).click();
    await expect(page.locator('#record-body table')).toBeVisible();
  });
});
