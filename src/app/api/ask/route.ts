// POST /api/ask: Ask NAADI. A question about the machine on screen, answered only from NAADI's
// own passages (lib/ai/corpus.ts) and that machine's computed facts. Order:
//   1. an answer saved once for a suggested question (scripts/lyzr-prebake.ts), no call;
//   2. the cache, if this exact question and context were asked before;
//   3. the Lyzr Ask agent (LYZR_AGENT_ASK), under the daily cap;
//   4. offline: the most relevant passage, said plainly.
// A model answer that carries a number not in its context is refused for the offline one.
import { setupFromQuery, setupKey } from '@/lib/model/setup';
import { contextText, machinePassage, offlineAnswer, retrieve } from '@/lib/ai/corpus';
import { LyzrError, lyzrChat, lyzrReady, lyzrUsage } from '@/lib/ai/lyzr';
import { answerKey, askMessage } from '@/lib/ai/prompts';
import { cacheKey, cached, checkAgainst, remember } from '@/lib/ai/grounding';
import SAVED from '@/data/lyzr/answers.json';
import type { Lang } from '@/lib/model/core';

export const maxDuration = 30;
import { limited } from '@/lib/server/ratelimit';

interface Answer { text: string; source: 'saved' | 'lyzr' | 'offline'; passages: { title: string; source: string }[]; numbers?: number; reason?: string }

export async function GET() {
  return Response.json({ live: lyzrReady('ask'), usage: lyzrReady('ask') ? lyzrUsage() : null });
}

export async function POST(req: Request) {
  if (limited(req, 'ask', 12)) return Response.json({ error: 'Too many requests; try again in a minute.' }, { status: 429, headers: { 'retry-after': '30' } });
  const body = (await req.json().catch(() => null)) as { question?: unknown; lang?: unknown; setup?: unknown } | null;
  const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 300) : '';
  if (question.length < 3) return Response.json({ error: 'Ask a question of at least a few words.' }, { status: 400 });
  const lang: Lang = body?.lang === 'hi' || body?.lang === 'mr' ? body.lang : 'en';
  const setupQuery = typeof body?.setup === 'string' ? body.setup.slice(0, 300) : '';

  const facts = machinePassage(setupQuery);
  const passages = retrieve(question, facts);
  const cite = passages.map((p) => ({ title: p.title, source: p.source }));
  const sKey = setupKey(setupFromQuery(new URLSearchParams(setupQuery)));

  const saved = (SAVED as Record<string, { text: string }>)[answerKey(sKey, lang, question)];
  const ctx = contextText(passages);
  if (saved && checkAgainst(saved.text, ctx).ok) return Response.json({ text: saved.text, source: 'saved', passages: cite } satisfies Answer);

  const key = cacheKey('ask', sKey, lang, question.toLowerCase());
  const hit = cached<Answer>(key);
  if (hit) return Response.json({ ...hit, cached: true });

  if (lyzrReady('ask')) {
    try {
      const { text } = await lyzrChat('ask', askMessage(lang, question, ctx));
      const check = checkAgainst(text, ctx);
      if (check.ok) return Response.json(remember<Answer>(key, { text, source: 'lyzr', passages: cite, numbers: check.count }));
      return Response.json({ text: offlineAnswer(passages), source: 'offline', passages: cite, reason: 'unchecked-number' } satisfies Answer);
    } catch (err) {
      const reason = err instanceof LyzrError ? err.reason : 'error';
      console.error('ask:', reason, err instanceof Error ? err.message : err);
      return Response.json({ text: offlineAnswer(passages), source: 'offline', passages: cite, reason } satisfies Answer);
    }
  }
  return Response.json({ text: offlineAnswer(passages), source: 'offline', passages: cite, reason: 'not-configured' } satisfies Answer);
}
