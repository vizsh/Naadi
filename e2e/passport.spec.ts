// The machine passport prints on one A5 page in English and Hindi, and its QR address opens the
// same machine under the same setup. (scripts/check-passport.mjs does the same outside Playwright.)
import { test, expect } from '@playwright/test';

for (const lang of ['en', 'hi'] as const) {
  test(`one A5 page in ${lang}`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'printing is the same on any screen');
    await page.goto('/floor');
    await page.evaluate((l) => { const k = 'naadi-v1'; const v = JSON.parse(localStorage.getItem(k) || '{"state":{},"version":0}'); v.state.lang = l; localStorage.setItem(k, JSON.stringify(v)); }, lang);
    await page.goto('/machine/L03/passport?fault=ir');
    await expect(page.locator('.pp-qr img')).toBeVisible();
    const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
    expect((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1);
    const box = (pdf.match(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/) ?? []).slice(1).map(Number);
    expect(Math.abs(box[2] - box[0] - 419.5)).toBeLessThan(2);
    expect(Math.abs(box[3] - box[1] - 595.3)).toBeLessThan(2);
    const url = await page.locator('.pp-qr').getAttribute('data-url');
    expect(url).toContain('/machine/L03?fault=ir');
    await page.goto(url!);
    await expect(page.locator('.setup-bar select[name=fault]')).toHaveValue('ir');
  });
}
