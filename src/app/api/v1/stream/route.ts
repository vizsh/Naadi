// GET /api/v1/stream?device=<id>&since=<seq>: Server-Sent Events of a device's cards.
// Events: `device` (its public record, when it changes), `cards` (new cards, oldest first),
// `control` (commands from the paired phone sent since the stream opened, never older ones) and a
// comment every 15 s to keep proxies from closing the line. The stream ends after about 55 s;
// EventSource reconnects by itself and resumes from the last card through Last-Event-ID.
// It reads the store once a second, so it works the same in memory and on Upstash.
import { store } from '@/lib/server/store';
import { isId, json, publicDevice } from '@/lib/server/devices';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get('device');
  if (!isId(id)) return json({ error: 'expected ?device=<id>' }, 400);
  const s = store();
  const first = await s.getDevice(id).catch(() => null);
  if (!first) return json({ error: 'unknown device' }, 404);
  let since = Number(req.headers.get('last-event-id') ?? url.searchParams.get('since') ?? 0) || 0;
  // commands start from now: a reconnecting stream must never replay an old approval
  const latest = await s.controls(id).catch(() => []);
  let ctlSince = Number(url.searchParams.get('csince') ?? 0) || (latest.length ? latest[latest.length - 1].seq : 0);

  const enc = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (event: string, data: unknown, eventId?: number) =>
        ctrl.enqueue(enc.encode(`${eventId !== undefined ? `id: ${eventId}\n` : ''}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      ctrl.enqueue(enc.encode('retry: 2000\n\n'));
      let seen = JSON.stringify(publicDevice(first));
      send('device', publicDevice(first));
      const started = Date.now();
      let ticks = 0, busy = false;
      const tick = async () => {
        if (busy) return;
        busy = true;
        try {
          const cards = await s.cards(id, since);
          if (cards.length) { since = cards[cards.length - 1].seq; send('cards', cards, since); }
          const ctl = await s.controls(id, ctlSince);
          if (ctl.length) { ctlSince = ctl[ctl.length - 1].seq; send('control', ctl); }
          if (++ticks % 5 === 0) {
            const d = await s.getDevice(id);
            const now = d ? JSON.stringify(publicDevice(d)) : 'null';
            if (d && now !== seen) { seen = now; send('device', publicDevice(d)); }
          }
          if (ticks % 15 === 0) ctrl.enqueue(enc.encode(': keep-alive\n\n'));
          if (Date.now() - started > 55_000) { clearInterval(timer); ctrl.close(); }
        } catch {
          clearInterval(timer);
          try { ctrl.close(); } catch { /* already closed */ }
        } finally { busy = false; }
      };
      await tick();
      timer = setInterval(tick, 1000);
      req.signal.addEventListener('abort', () => { clearInterval(timer); try { ctrl.close(); } catch { /* closed */ } });
    },
    cancel() { clearInterval(timer); },
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' } });
}
