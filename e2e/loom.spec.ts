// The week loom: at the priced windows its readouts are the decision panel's own numbers; dragging
// the repair card to the power cut reads Thursday's risk and cost with no output lost; the card is
// a keyboard slider.
import { test, expect } from '@playwright/test';

test('drag to the power cut; readouts match the decision panel', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the case file at desktop width; the phone scrolls the cloth');
  await page.goto('/machine/L03');
  const loom = page.locator('.loom-region');
  await loom.scrollIntoViewIfNeeded();
  await expect(loom.locator('.loom-svg')).toBeVisible();
  // the decision's own numbers for Thursday's window, from the floor's decision panel
  const thu = { risk: '<0.1%', cost: '₹1,280' };
  // drag the card to Thu 19 Nov 14:00: 50 hours from now, on a 12-day axis
  const svg = await loom.locator('.loom-svg').boundingBox();
  const W = 924, L = 52, PW = W - 52 - 16;
  const px = (t: number) => svg!.x + ((L + (t / 12) * PW) / W) * svg!.width;
  const card = loom.locator('.loom-card');
  const c = (await card.boundingBox())!;
  await page.mouse.move(c.x + c.width / 2, c.y + c.height - 20);
  await page.mouse.down();
  await page.mouse.move(px(50 / 24 + 0.04), c.y + c.height - 20, { steps: 8 });
  await page.mouse.up();
  await expect(loom.locator('[data-loom="when"]')).toContainText('Thu 19 Nov, 14:00–18:00');
  await expect(loom.locator('[data-loom="risk"]')).toHaveText(thu.risk);
  await expect(loom.locator('[data-loom="cost"]')).toHaveText(thu.cost);
  await expect(loom.locator('[data-loom="lost"]')).toHaveText('0 h');
  // the keyboard: a day later is Friday, a working hour, four hours lost
  await card.focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(loom.locator('[data-loom="lost"]')).toHaveText('4 h');
  await page.keyboard.press('Home');
  await expect(loom.locator('[data-loom="cost"]')).toHaveText('₹5,080');
});

test('the floor panel opens the week and matches the windows', async ({ page, isMobile }) => {
  await page.goto('/floor');
  const d = page.locator('.loom-details');
  await d.scrollIntoViewIfNeeded();
  await d.locator('summary').click();
  await expect(d.locator('.loom-svg')).toBeVisible();
  // it opens on the best window, the one Approve books
  await expect(d.locator('[data-loom="when"]')).toContainText('Thu 19 Nov');
  await expect(d.locator('[data-loom="cost"]')).toHaveText('₹1,280');
  void isMobile;
});
