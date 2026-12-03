// Where the kit goes: the page explains it in words and an ink diagram; Android gets the AR link
// to the uncompressed copy (and nothing else ever requests it); "See it on the motor in 3D" opens
// the shed inspecting the hero with the guide's labels.
import { test, expect } from '@playwright/test';

test('the page, and the 3D guide on the shed', async ({ page, isMobile }) => {
  const ar: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/models/ar/')) ar.push(r.url()); });
  await page.goto('/kit');
  await expect(page.locator('h1')).toHaveText('Where does the kit go?');
  await expect(page.locator('.kit-figure svg')).toBeVisible();
  // the Pixel project is Android: the AR link is there, pointing at the uncompressed copy
  const link = page.getByRole('link', { name: /View in your space/ });
  if (isMobile) await expect(link).toHaveAttribute('href', /scene-viewer.*models%2Far%2Fmotor-kit\.glb/);
  else await expect(link).toHaveCount(0);
  await page.getByRole('button', { name: /See it on the motor in 3D/ }).click();
  await expect(page).toHaveURL(/\/floor/);
  await expect(page.locator('.kit-label').first()).toContainText(/Clip the kit here|Not here/, { timeout: 30000 });
  await expect(page.locator('[data-tour="kit-guide"]')).toHaveAttribute('aria-pressed', 'true');
  // the AR copy is never fetched by the page or the shed: only Scene Viewer asks for it
  expect(ar).toEqual([]);
});
