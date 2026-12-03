// Two screens (docs/23 §6): a laptop follows a paired phone, and the phone drives it. Two browser
// contexts, as two devices: the phone taps Approve, and the laptop's own decision log shows a
// sealed entry that verifies and names the phone. Then undo from the phone, and the same over
// polling when the laptop cannot hold a stream.
import { test, expect, devices, type Browser, type BrowserContext, type Page } from '@playwright/test';

async function pairDevice(page: Page) {
  const res = await page.request.post('/api/v1/devices', { data: { name: 'Paired phone', kind: 'phone' } });
  expect(res.status()).toBe(201);
  return (await res.json()) as { device: { id: string; name: string }; key: string; storage: string };
}

/** The laptop, already paired (the same record the floor's Pair button keeps for the session). */
async function laptop(browser: Browser, pairing: Awaited<ReturnType<typeof pairDevice>>, opts: { noStream?: boolean } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((p) => { if (!sessionStorage.getItem('naadi-paired')) sessionStorage.setItem('naadi-paired', JSON.stringify(p)); }, pairing);
  if (opts.noStream) await ctx.route('**/api/v1/stream**', (r) => r.fulfill({ status: 503, body: 'no streams here' }));
  const page = await ctx.newPage();
  // the screen must be listening before the phone sends: commands start from when it connects
  const linked = page.waitForResponse((r) => (opts.noStream ? /\/control\?since=/ : /\/api\/v1\/stream\?/).test(r.url()) && r.status() === 200, { timeout: 30000 });
  await page.goto('/agents');
  await linked;
  return { ctx, page };
}

async function phone(browser: Browser, code: string): Promise<{ ctx: BrowserContext; page: Page }> {
  const { defaultBrowserType: _d, ...pixel } = devices['Pixel 7'];
  void _d;
  const ctx = await browser.newContext({ ...pixel, viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  await page.goto(`/lab?pair=${code}`);
  await expect(page.getByRole('heading', { name: 'Drive the shed screen' })).toBeVisible();
  return { ctx, page };
}

test.describe('two screens', () => {
  test.skip(({ isMobile }) => isMobile, 'two devices in one test: run once, from the desktop project');

  test('the phone approves; the laptop seals it and names the phone', async ({ browser }) => {
    const pairing = await pairDevice(await (await browser.newContext()).newPage());
    const id = pairing.device.id;
    const L = await laptop(browser, pairing);
    const P = await phone(browser, `${id}.${pairing.key}`);

    await P.page.getByRole('button', { name: 'Approve repair' }).click();
    await expect(P.page.locator('.remote-state')).toContainText('The screen has it');

    // the laptop acted on it, sealed it in its own log, and says who asked
    await expect(L.page.locator('.remote-note')).toContainText(`Approved from Paired phone ${id}`, { timeout: 15000 });
    const top = L.page.locator('.dlog li').first();
    await expect(top).toContainText('Approved');
    await expect(top.locator('.dlog-by')).toHaveAttribute('data-device', id);
    await expect(top.locator('.dlog-seal')).toHaveText(/^#[0-9a-f]{8}$/);
    await expect(L.page.locator('.dlog-check')).toContainText('Chain verified');
    // the entry in the laptop's storage: `by` is part of what was sealed
    const entry = await L.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('naadi-v1') ?? '{}'); return s.state.log[s.state.log.length - 1]; });
    expect(entry).toMatchObject({ decision: 'approved', by: { name: 'Paired phone', device: id } });
    expect(entry.hash).toMatch(/^[0-9a-f]{64}$/);

    // undo from the phone, then approve again from the laptop itself: either side works
    await P.page.getByRole('button', { name: 'Undo' }).click();
    await expect(L.page.locator('.remote-note')).toContainText(`Undone from Paired phone ${id}`, { timeout: 15000 });
    await expect(L.page.locator('.dlog li').first()).toContainText('Undone');
    await L.page.getByRole('button', { name: 'Approve repair' }).click();
    await expect(L.page.locator('.dlog li').first().locator('.dlog-by')).toHaveCount(0);
    await expect(L.page.locator('.dlog-check')).toContainText('Chain verified');

    // a reload on the laptop never replays an old approval
    const n = await L.page.locator('.dlog li').count();
    await L.page.reload();
    await L.page.waitForTimeout(3000);
    await expect(L.page.locator('.dlog li')).toHaveCount(n);
    await L.ctx.close(); await P.ctx.close();
  });

  test('without a stream, the laptop polls and still seals the approval', async ({ browser }) => {
    const pairing = await pairDevice(await (await browser.newContext()).newPage());
    const id = pairing.device.id;
    const L = await laptop(browser, pairing, { noStream: true });
    const P = await phone(browser, `${id}.${pairing.key}`);
    await P.page.getByRole('button', { name: 'Approve repair' }).click();
    await expect(L.page.locator('.dlog li').first().locator('.dlog-by')).toHaveAttribute('data-device', id, { timeout: 15000 });
    await expect(L.page.locator('.dlog-check')).toContainText('Chain verified');
    // "show a machine": the laptop selects it and goes to the floor
    await P.page.locator('.remote-row').first().getByRole('button').nth(1).click();
    // the note says it at once (it goes after 8 s; the floor may take longer to load)
    await expect(L.page.locator('.remote-note')).toContainText(`Paired phone ${id} showed`, { timeout: 15000 });
    await expect(L.page).toHaveURL(/\/floor/, { timeout: 15000 });
    await L.ctx.close(); await P.ctx.close();
  });

  test('the control channel: the key, the commands it takes, its rate limit', async ({ request }) => {
    const pr = await request.post('/api/v1/devices', { data: { name: 'Paired phone', kind: 'phone' } });
    const { device, key } = await pr.json();
    const url = `/api/v1/devices/${device.id}/control`;
    const auth = { authorization: `Bearer ${key}` };
    expect((await request.post(url, { data: { type: 'approve' } })).status()).toBe(401);
    expect((await request.post(url, { data: { type: 'approve' }, headers: { authorization: 'Bearer wrong' } })).status()).toBe(401);
    expect((await request.post(url, { data: { type: 'format-disk' }, headers: auth })).status()).toBe(400);
    expect((await request.post(url, { data: { type: 'select' }, headers: auth })).status()).toBe(400);
    expect((await request.post(url, { data: { type: 'select', arg: '../x' }, headers: auth })).status()).toBe(400);
    const ok = await request.post(url, { data: { type: 'camera', arg: 'looms' }, headers: auth });
    expect(ok.status()).toBe(202);
    expect((await ok.json()).accepted).toMatchObject({ seq: 1, type: 'camera', arg: 'looms' });
    const got = await (await request.get(`${url}?since=0`)).json();
    expect(got.controls).toHaveLength(1);
    let last = 0;
    for (let i = 0; i < 31; i++) last = (await request.post(url, { data: { type: 'undo' }, headers: auth })).status();
    expect(last).toBe(429);
  });
});
