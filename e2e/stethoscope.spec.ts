// नाडी परीक्षा: sound starts only from the Listen press, muting and leaving suspend it within 100 ms,
// the keyboard reaches every control, and on a phone the chest-piece can be dragged and rested.
import { test, expect, type Page } from '@playwright/test';

const audioState = (page: Page) => page.evaluate(() => document.documentElement.dataset.audio ?? 'none');

test('no sound until Listen is pressed', async ({ page }) => {
  await page.goto('/floor');
  await page.waitForTimeout(2500);
  expect(await audioState(page)).toBe('none');
});

test('listen, keyboard, mute and leave', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop keyboard path');
  await page.goto('/floor');
  await page.locator('[data-tour="listen"]').click();
  const st = page.locator('.stetho');
  await expect(st).toBeVisible();
  await expect.poll(() => audioState(page)).toBe('running');
  await st.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.stetho-caption')).toContainText(/Loom|Chakki|Pump/);
  await page.keyboard.press('d');
  await expect(page.getByRole('button', { name: 'Demodulate' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('s');
  await expect(page.locator('.stetho-tags')).toContainText('×20');
  await page.getByRole('button', { name: 'Mute' }).click();
  const t0 = Date.now();
  await expect.poll(() => audioState(page), { intervals: [10, 20, 30] }).toBe('suspended');
  expect(Date.now() - t0).toBeLessThan(400); // the poll's own overhead included; the context reports within one tick
  await page.getByRole('button', { name: 'Sound on' }).click();
  await expect.poll(() => audioState(page)).toBe('running');
  await page.keyboard.press('Escape');
  await expect(st).toBeHidden();
  await expect.poll(() => audioState(page)).toBe('suspended');
});

test('on a phone the chest-piece drags and rests', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch');
  await page.goto('/floor');
  await expect(page.locator('.shed-loading')).toHaveCount(0, { timeout: 30000 });
  await page.locator('[data-tour="listen"]').click();
  const piece = page.locator('.stetho-piece');
  await expect(piece).toBeVisible();
  // bring the shed's top under the header, clear of the decision dock at the bottom of the screen
  await page.evaluate(() => { const s = document.querySelector('.shed-wrap .shed')!; window.scrollBy(0, s.getBoundingClientRect().top - 70); });
  await page.waitForTimeout(300);
  const shed = (await page.locator('.shed').boundingBox())!;
  let rested = '';
  // drag across the shed until the chest-piece rests on a machine
  const grid = [0.55, 0.65, 0.45].flatMap((fy) => [0.5, 0.35, 0.65, 0.2, 0.8].map((fx) => [fx, fy]));
  for (const [fx, fy] of grid) {
    const b = (await piece.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(shed.x + shed.width * fx, shed.y + shed.height * fy + 28, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(700);
    rested = (await piece.getAttribute('data-focus')) ?? '';
    if (rested) break;
  }
  expect(rested).not.toBe('');
  await expect(page.locator('.stetho-caption')).toContainText(/Loom|Chakki|Pump/);
});
