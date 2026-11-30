// GET /api/health: is the server up, where it keeps devices and cards, and which optional
// integrations are configured. Says nothing secret: only whether each variable is set.
import { store } from '@/lib/server/store';
import { lyzrProblems, lyzrReady, lyzrUsage } from '@/lib/ai/lyzr';

export const dynamic = 'force-dynamic';

export async function GET() {
  const s = store();
  let storageOk = true;
  try { await s.getDevice('healthzz'); } catch { storageOk = false; }
  return Response.json({
    ok: storageOk,
    time: new Date().toISOString(),
    storage: { mode: s.mode, ok: storageOk, shared: s.mode === 'upstash', note: s.mode === 'memory' ? 'cards live in this server process; set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to share them between instances' : 'Upstash Redis over REST' },
    integrations: {
      narrator: Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) || lyzrReady('note'),
      lyzr: { note: lyzrReady('note'), translate: lyzrReady('translate'), ask: lyzrReady('ask'), today: lyzrUsage(), problems: lyzrProblems() },
    },
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local',
  }, { headers: { 'cache-control': 'no-store' } });
}
