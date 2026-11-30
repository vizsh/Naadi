// POST /api/translate { lang: 'hi' | 'mr', strings: string[] }: the repair steps in the mistri's
// language, by the Lyzr Translator agent (LYZR_AGENT_TRANSLATE). Only NAADI's own procedure text
// is accepted (no free text reaches the model), at most 24 strings a call. Each translation must
// keep every number of its English original, or it is dropped. Answers are cached by string.
import { LyzrError, lyzrChat, lyzrReady } from '@/lib/ai/lyzr';
import { translateMessage } from '@/lib/ai/prompts';
import { cached, checkAgainst, remember } from '@/lib/ai/grounding';
import { allProcedureStrings, sid } from '@/lib/ai/strings';

export const maxDuration = 30;
import { limited } from '@/lib/server/ratelimit';
let known: Set<string> | null = null;

/** The JSON object in a reply, even if it came wrapped in a code fence or a sentence. */
function jsonIn(text: string): Record<string, unknown> | null {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(text.slice(a, b + 1)); } catch { return null; }
}

export async function GET() { return Response.json({ live: lyzrReady('translate') }); }

export async function POST(req: Request) {
  if (limited(req, 'translate', 20)) return Response.json({ error: 'Too many requests; try again in a minute.' }, { status: 429, headers: { 'retry-after': '30' } });
  const body = (await req.json().catch(() => null)) as { lang?: unknown; strings?: unknown } | null;
  const lang = body?.lang === 'hi' || body?.lang === 'mr' ? body.lang : null;
  if (!lang || !Array.isArray(body?.strings)) return Response.json({ error: 'Expected { lang: "hi" | "mr", strings: [...] }' }, { status: 400 });
  known ??= allProcedureStrings();
  const strings = [...new Set((body.strings as unknown[]).filter((s): s is string => typeof s === 'string' && known!.has(s)))].slice(0, 24);
  const out: Record<string, string> = {};
  const missing: string[] = [];
  for (const s of strings) { const hit = cached<string>(`tr:${lang}:${sid(s)}`); if (hit) out[sid(s)] = hit; else missing.push(s); }
  if (!missing.length) return Response.json({ lang, translations: out, source: 'cache' });
  if (!lyzrReady('translate')) return Response.json({ lang, translations: out, reason: 'not-configured' });
  try {
    const ask = Object.fromEntries(missing.map((s) => [sid(s), s]));
    const { text } = await lyzrChat('translate', translateMessage(lang, ask));
    const got = jsonIn(text) ?? {};
    for (const s of missing) {
      const t = got[sid(s)];
      if (typeof t === 'string' && t.trim() && checkAgainst(t, s).ok) out[sid(s)] = remember(`tr:${lang}:${sid(s)}`, t.trim());
    }
    return Response.json({ lang, translations: out, source: 'lyzr' });
  } catch (err) {
    const reason = err instanceof LyzrError ? err.reason : 'error';
    console.error('translate:', reason, err instanceof Error ? err.message : err);
    return Response.json({ lang, translations: out, reason });
  }
}
