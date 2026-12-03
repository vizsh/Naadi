// From a knock to a hole: eight steps, the note that the shed's spectra come from the model, the
// peak found at the bearing's BPFO, and each listenable step with its button.
import { test, expect } from '@playwright/test';

test('eight steps from the real processing', async ({ page }) => {
  await page.goto('/how');
  await expect(page.locator('.k2h-step')).toHaveCount(8);
  await expect(page.locator('.k2h-head .sub')).toContainText('come from the model directly');
  await expect(page.locator('.k2h-step').nth(5)).toContainText(/a peak at 8[56]\.\d Hz/);
  await expect(page.locator('.k2h-step').nth(6)).toContainText('BPFO = 85.8 Hz');
  await expect(page.locator('.k2h-step .btn-quiet')).toHaveCount(3);
});
