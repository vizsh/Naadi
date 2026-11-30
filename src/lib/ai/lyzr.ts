// Lyzr Agent Studio, server side only. One function calls an agent made in the Studio:
//   POST https://agent-prod.studio.lyzr.ai/v3/inference/chat/   header x-api-key
//   { user_id, agent_id, session_id, message }
// Configuration comes from the environment, is read on every call (so a deploy picks up new
// values without a code change) and is checked by lyzrProblems(), which /api/health and
// `npm run lyzr:check` report. The key never reaches the browser. Every call goes through a daily
// cap (LYZR_DAILY_CAP, default 200); past it, or on any failure, callers fall back and say why.

export type LyzrAgent = 'note' | 'translate' | 'ask';
export const LYZR_AGENTS: LyzrAgent[] = ['note', 'translate', 'ask'];
const AGENT_ENV: Record<LyzrAgent, string> = { note: 'LYZR_AGENT_NOTE', translate: 'LYZR_AGENT_TRANSLATE', ask: 'LYZR_AGENT_ASK' };
const DEFAULT_ENDPOINT = 'https://agent-prod.studio.lyzr.ai/v3/inference/chat/';

const env = (k: string) => (process.env[k] ?? '').trim();
export const lyzrKey = () => env('LYZR_API_KEY');
export const lyzrAgentId = (a: LyzrAgent) => env(AGENT_ENV[a]);
export const lyzrEndpoint = () => env('LYZR_ENDPOINT') || DEFAULT_ENDPOINT;
export const lyzrReady = (a: LyzrAgent) => Boolean(lyzrKey() && lyzrAgentId(a));

/** What is wrong with the configuration, in plain words; empty when it is usable or simply off. */
export function lyzrProblems(): string[] {
  const out: string[] = [];
  const key = lyzrKey(), agents = LYZR_AGENTS.filter((a) => lyzrAgentId(a));
  if (!key && agents.length) out.push(`agent ids are set (${agents.join(', ')}) but LYZR_API_KEY is not`);
  if (key && !agents.length) out.push('LYZR_API_KEY is set but no agent id is (LYZR_AGENT_NOTE, LYZR_AGENT_TRANSLATE, LYZR_AGENT_ASK)');
  if (key && (process.env.LYZR_API_KEY ?? '') !== key) out.push('LYZR_API_KEY has spaces around it (trimmed before use)');
  for (const a of agents) if (!/^[A-Za-z0-9_-]{6,}$/.test(lyzrAgentId(a))) out.push(`${AGENT_ENV[a]} does not look like an agent id`);
  const cap = process.env.LYZR_DAILY_CAP;
  if (cap !== undefined && cap !== '' && !(Number(cap) >= 0)) out.push('LYZR_DAILY_CAP is not a number; using 200');
  try { new URL(lyzrEndpoint()); } catch { out.push('LYZR_ENDPOINT is not a URL'); }
  return out;
}

// ------------------------------------------------------------------ the daily cap
const g = globalThis as unknown as { __lyzrUse?: { day: string; calls: number } };
const today = () => new Date().toISOString().slice(0, 10);
export function lyzrUsage() {
  const raw = Number(process.env.LYZR_DAILY_CAP ?? 200);
  const cap = Number.isFinite(raw) && raw >= 0 ? raw : 200;
  const u = g.__lyzrUse && g.__lyzrUse.day === today() ? g.__lyzrUse : (g.__lyzrUse = { day: today(), calls: 0 });
  return { day: u.day, calls: u.calls, cap, left: Math.max(0, cap - u.calls) };
}
const spend = () => { lyzrUsage(); g.__lyzrUse!.calls++; };

export type LyzrReason = 'not-configured' | 'cap' | 'auth' | 'rate-limit' | 'network' | 'timeout' | 'empty' | 'api';
export class LyzrError extends Error {
  constructor(public reason: LyzrReason, message?: string, public status?: number) { super(message ?? reason); this.name = 'LyzrError'; }
}

/** The reply text, whichever field this API version puts it in. */
export function textOf(j: unknown, depth = 0): string {
  if (typeof j === 'string') return j;
  if (!j || typeof j !== 'object' || depth > 3) return '';
  const o = j as Record<string, unknown>;
  for (const k of ['response', 'message', 'output', 'answer', 'text', 'content', 'data', 'result']) {
    const v = o[k];
    if (typeof v === 'string' && v.trim()) return v;
    if (v && typeof v === 'object') { const t = textOf(v, depth + 1); if (t) return t; }
  }
  return '';
}

export interface LyzrResult { text: string; agentId: string; ms: number; attempts: number; keys?: string[] }

/** Ask one Lyzr agent one thing. A fresh session per call unless one is given, so no chat memory is re-sent. */
export async function lyzrChat(agent: LyzrAgent, message: string, opts: { sessionId?: string; userId?: string; timeoutMs?: number; debug?: boolean } = {}): Promise<LyzrResult> {
  const key = lyzrKey(), agentId = lyzrAgentId(agent);
  if (!key || !agentId) throw new LyzrError('not-configured');
  if (!message.trim()) throw new LyzrError('empty', 'nothing to send');
  if (lyzrUsage().left <= 0) throw new LyzrError('cap');
  const body = JSON.stringify({
    user_id: opts.userId || 'naadi-server',
    agent_id: agentId,
    session_id: opts.sessionId || `${agentId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    message,
  });
  const t0 = Date.now();
  let last: LyzrError | null = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (lyzrUsage().left <= 0) throw new LyzrError('cap');
    spend();
    try {
      const res = await fetch(lyzrEndpoint(), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', 'x-api-key': key },
        body,
        signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) throw new LyzrError('auth', `lyzr ${res.status}`, res.status);
      if (res.status === 429) throw new LyzrError('rate-limit', 'lyzr 429', 429);
      if (!res.ok) throw new LyzrError('api', `lyzr ${res.status}`, res.status);
      const ct = res.headers.get('content-type') ?? '';
      const parsed: unknown = ct.includes('json') ? await res.json() : await res.text();
      const text = textOf(parsed).trim();
      if (!text) throw new LyzrError('empty', 'the reply had no text');
      return { text, agentId, ms: Date.now() - t0, attempts: attempt, ...(opts.debug && parsed && typeof parsed === 'object' ? { keys: Object.keys(parsed as object) } : {}) };
    } catch (err) {
      last = err instanceof LyzrError ? err
        : err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError') ? new LyzrError('timeout', 'no reply in time')
        : new LyzrError('network', err instanceof Error ? err.message : String(err));
      // only a network blip or a server error is worth one more try
      const retry = last.reason === 'network' || (last.reason === 'api' && (last.status ?? 500) >= 500);
      if (!retry) break;
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  throw last ?? new LyzrError('api');
}
