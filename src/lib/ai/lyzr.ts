// Lyzr Agent Studio, server side only. One function calls an agent made in the Studio:
//   POST https://agent-prod.studio.lyzr.ai/v3/inference/chat/   header x-api-key
//   { user_id, agent_id, session_id, message }
// The key and agent ids come from the environment and never reach the browser. Every call goes
// through a daily cap (LYZR_DAILY_CAP, default 200) so a busy demo cannot spend the credits;
// past the cap, or on any failure, callers fall back to the template and say so.
const ENDPOINT = process.env.LYZR_ENDPOINT || 'https://agent-prod.studio.lyzr.ai/v3/inference/chat/';

export type LyzrAgent = 'note' | 'translate' | 'ask';
const AGENT_ENV: Record<LyzrAgent, string> = { note: 'LYZR_AGENT_NOTE', translate: 'LYZR_AGENT_TRANSLATE', ask: 'LYZR_AGENT_ASK' };

export const lyzrKey = () => process.env.LYZR_API_KEY || '';
export const lyzrAgentId = (a: LyzrAgent) => process.env[AGENT_ENV[a]] || '';
export const lyzrReady = (a: LyzrAgent) => Boolean(lyzrKey() && lyzrAgentId(a));

// ------------------------------------------------------------------ the daily cap
const g = globalThis as unknown as { __lyzrUse?: { day: string; calls: number } };
const today = () => new Date().toISOString().slice(0, 10);
export function lyzrUsage() {
  const cap = Math.max(0, Number(process.env.LYZR_DAILY_CAP ?? 200) || 0);
  const u = g.__lyzrUse && g.__lyzrUse.day === today() ? g.__lyzrUse : (g.__lyzrUse = { day: today(), calls: 0 });
  return { day: u.day, calls: u.calls, cap, left: Math.max(0, cap - u.calls) };
}
const spend = () => { lyzrUsage(); g.__lyzrUse!.calls++; };

export class LyzrError extends Error {
  constructor(public reason: 'not-configured' | 'cap' | 'auth' | 'rate-limit' | 'network' | 'empty' | 'api', message?: string) { super(message ?? reason); }
}

/** The reply text, whichever field this API version puts it in. */
function textOf(j: unknown): string {
  if (typeof j === 'string') return j;
  const o = (j ?? {}) as Record<string, unknown>;
  for (const k of ['response', 'message', 'output', 'answer', 'text']) {
    const v = o[k];
    if (typeof v === 'string' && v.trim()) return v;
    if (v && typeof v === 'object') { const t = textOf(v); if (t) return t; }
  }
  return '';
}

/** Ask one Lyzr agent one thing. A fresh session per call unless one is given, so no chat memory is re-sent. */
export async function lyzrChat(agent: LyzrAgent, message: string, opts: { sessionId?: string; userId?: string; timeoutMs?: number } = {}): Promise<{ text: string; agentId: string }> {
  const key = lyzrKey(), agentId = lyzrAgentId(agent);
  if (!key || !agentId) throw new LyzrError('not-configured');
  if (lyzrUsage().left <= 0) throw new LyzrError('cap');
  const body = JSON.stringify({
    user_id: opts.userId || 'naadi-server',
    agent_id: agentId,
    session_id: opts.sessionId || `${agentId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    message,
  });
  let last: LyzrError | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    spend();
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key },
        body,
        signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) throw new LyzrError('auth');
      if (res.status === 429) throw new LyzrError('rate-limit');
      if (!res.ok) throw new LyzrError('api', `lyzr ${res.status}`);
      const ct = res.headers.get('content-type') ?? '';
      const text = (ct.includes('json') ? textOf(await res.json()) : await res.text()).trim();
      if (!text) throw new LyzrError('empty');
      return { text, agentId };
    } catch (err) {
      last = err instanceof LyzrError ? err : new LyzrError('network', err instanceof Error ? err.message : String(err));
      // only a network blip or a 5xx is worth one more try
      if (last.reason !== 'network' && last.reason !== 'api') break;
    }
  }
  throw last ?? new LyzrError('api');
}
