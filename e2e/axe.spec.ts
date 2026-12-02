// Accessibility: no new serious or critical axe violations. Counts are ratcheted against
// e2e/axe-baseline.json: a route may get better, never worse. Run with AXE_WRITE=1 to record.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { ROUTES } from './routes';

const FILE = 'e2e/axe-baseline.json';
const base: Record<string, number> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const seen: Record<string, number> = {};

test.describe.configure({ mode: 'serial' });
for (const route of ROUTES) {
  test(`axe ${route}`, async ({ page }, info) => {
    await page.goto(route, { waitUntil: 'load' });
    await page.waitForTimeout(2000);
    const r = await new AxeBuilder({ page }).exclude('canvas').analyze();
    const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    const key = `${info.project.name} ${route}`;
    const n = bad.reduce((a, v) => a + v.nodes.length, 0);
    seen[key] = n;
    if (n) console.log(`${key}: ${bad.map((v) => `${v.id}×${v.nodes.length}`).join(', ')}`);
    if (!process.env.AXE_WRITE) expect(n, bad.map((v) => v.id).join(', ')).toBeLessThanOrEqual(base[key] ?? 0);
  });
}
test.afterAll(({}, info) => {
  if (!process.env.AXE_WRITE) return;
  const all = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
  writeFileSync(FILE, JSON.stringify({ ...all, ...seen }, null, 2) + '\n');
  void info;
});
