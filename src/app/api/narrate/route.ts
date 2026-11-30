// The owner's note, phrased by a language model from facts the server computes. The model never
// sees free text from the browser and never does arithmetic; a phrasing that carries any number
// not in the facts is refused and the template is shown instead.
// Providers, in order: a Lyzr agent (LYZR_API_KEY + LYZR_AGENT_NOTE), then Claude
// (ANTHROPIC_API_KEY). `provider` in the request picks one. Without either, the route reports
// itself disabled and the app shows the saved Lyzr phrasing or the template.
import Anthropic from '@anthropic-ai/sdk';
import { getModel } from '@/lib/model';
import { checkNumbers, ownerFacts, parseNarrateInput } from '@/lib/agents/facts';
import { LyzrError, lyzrChat, lyzrReady } from '@/lib/ai/lyzr';
import { NOTE_RULES, noteMessage } from '@/lib/ai/prompts';
import { cacheKey, cached, remember } from '@/lib/ai/grounding';
import { activeSetup, setupKey } from '@/lib/model/setup';

export const maxDuration = 30;
import { limited } from '@/lib/server/ratelimit';

const CLAUDE = 'claude-opus-5-5';
const claudeReady = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
type Provider = 'lyzr' | 'claude';
interface Phrased { text: string; model: string; numbers: number; source: Provider }

export async function GET() {
  const providers: Provider[] = [...(lyzrReady('note') ? ['lyzr' as const] : []), ...(claudeReady() ? ['claude' as const] : [])];
  return Response.json({ enabled: providers.length > 0, providers, model: providers[0] === 'lyzr' ? 'Lyzr agent' : CLAUDE });
}

async function viaLyzr(lang: Parameters<typeof noteMessage>[0], facts: Parameters<typeof noteMessage>[1]): Promise<{ text: string; model: string }> {
  const { text } = await lyzrChat('note', noteMessage(lang, facts));
  return { text, model: 'Lyzr agent' };
}

async function viaClaude(lang: Parameters<typeof noteMessage>[0], facts: Parameters<typeof noteMessage>[1]): Promise<{ text: string; model: string } | { refusal: true }> {
  const client = new Anthropic({ timeout: 25_000, maxRetries: 1 });
  const msg = await client.beta.messages.create({
    model: CLAUDE,
    max_tokens: 16000,
    output_config: { effort: 'low' },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: NOTE_RULES,
    messages: [{ role: 'user', content: noteMessage(lang, facts) }],
  });
  if (msg.stop_reason === 'refusal') return { refusal: true };
  const text = msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim();
  if (msg.stop_reason === 'max_tokens') return { text: '', model: msg.model };
  return { text, model: msg.model };
}

export async function POST(request: Request) {
  if (limited(request, 'narrate', 10)) return Response.json({ error: 'Too many requests; try again in a minute.' }, { status: 429, headers: { 'retry-after': '30' } });
  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const input = parseNarrateInput(raw);
  if (!input) return Response.json({ error: 'Expected { lang, scenario: { powerCut, partInStock }, useNote, decision }' }, { status: 400 });
  const want = raw?.provider === 'claude' || raw?.provider === 'lyzr' ? (raw.provider as Provider) : null;
  const order: Provider[] = (want ? [want] : ['lyzr', 'claude']).filter((p) => (p === 'lyzr' ? lyzrReady('note') : claudeReady())) as Provider[];
  if (!order.length) return Response.json({ fallback: 'no-key' });

  const facts = ownerFacts(getModel(), input);
  let lastReason = 'error';
  for (const p of order) {
    const key = cacheKey('note', p, setupKey(activeSetup()), input);
    const hit = cached<Phrased>(key);
    if (hit) return Response.json({ ...hit, cached: true });
    try {
      const out = p === 'lyzr' ? await viaLyzr(input.lang, facts) : await viaClaude(input.lang, facts);
      if ('refusal' in out) { lastReason = 'refusal'; continue; }
      if (!out.text) { lastReason = 'empty'; continue; }
      const check = checkNumbers(out.text, facts);
      if (!check.ok) return Response.json({ fallback: 'unchecked-number', unknown: check.unknown, source: p });
      return Response.json(remember<Phrased>(key, { text: out.text, model: out.model, numbers: check.count, source: p }));
    } catch (err) {
      lastReason = err instanceof LyzrError ? err.reason
        : err instanceof Anthropic.AuthenticationError ? 'auth'
        : err instanceof Anthropic.RateLimitError ? 'rate-limit'
        : err instanceof Anthropic.APIConnectionError ? 'network'
        : err instanceof Anthropic.APIError ? `api-${err.status ?? 'error'}`
        : 'error';
      console.error(`narrator (${p}):`, lastReason, err instanceof Error ? err.message : err);
    }
  }
  return Response.json({ fallback: lastReason });
}
