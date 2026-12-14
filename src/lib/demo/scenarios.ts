// The scenarios: three days in three small factories, each played by the real app and narrated.
// A scenario is a setup (which shed, what wears out, what listens, how the power and the order
// book behave) and a list of beats; each beat is one narration clip and one thing the app does.
//
// Transparency: beside the story, a rail shows what NAADI computes at each beat, as the tool calls
// it makes and the numbers they return. Every line is read from the model for the scenario's own
// setup (traceFor), never typed in, so the rail cannot say a number the model did not produce. The
// narration (stories.json) is written from the same model by scripts/story-script.ts. People,
// sheds and prices are demo data; the owner's tap is played by the scenario, and the rail says so.
import { DEFAULT_SETUP, activeBearing, activeFault, activeKit, activeSetup, activeShed, heroId, heroName, setActiveSetup, type Setup } from '@/lib/model/setup';
import { CHANNELS } from '@/lib/model/shed';
import { cardLabel, inr, N_PAST, CARD_H } from '@/lib/model/core';
import { defectFactors } from '@/lib/model/physics';
import { BASE_SCENARIO, COST } from '@/lib/model/decide';
import { getModel, type NaadiModel } from '@/lib/model';
import { planRun } from '@/lib/agents/pipeline';
import { procedureFor } from '@/lib/repair/procedures';
import { TOWNS } from '@/lib/cluster';

export type ScenId = 'rush' | 'phone' | 'stop';
export const SCEN_IDS: ScenId[] = ['rush', 'phone', 'stop'];
/** live: computed by the model now · staged: played by the scenario · both: a staged act with live results */
export type Prov = 'live' | 'staged' | 'both';
export type ActionId = 'open' | 'act' | 'setup' | 'floor' | 'replay' | 'listen' | 'spectrum' | 'forecast' | 'causes' | 'windows' | 'agents' | 'approve' | 'repair' | 'finale';
/** where an act sits on the card clock: the first departure, now, or the chosen repair window */
export type Moment = 'alarm' | 'now' | 'window';

export interface Beat { id: string; do: ActionId; act?: number; at?: Moment; prov: Prov }
export interface Scenario { id: ScenId; n: number; setup: Setup; owner: string; beats: Beat[] }

const B = (id: string, d: ActionId, x: Partial<Beat> = {}): Beat => ({ id, do: d, prov: 'live', ...x });

export const SCENARIOS: Record<ScenId, Scenario> = {
  // a powerloom on a rush order: the obvious day (Sunday's weekly off) is too late; Thursday's
  // scheduled power cut is nearly free
  rush: {
    id: 'rush', n: 1, owner: 'Anil Mane',
    setup: { ...DEFAULT_SETUP, wear: 'fast', orders: 'rush' },
    beats: [
      B('open', 'open', { prov: 'staged' }),
      B('a1', 'act', { act: 1, at: 'alarm' }),
      B('floor', 'floor'),
      B('replay', 'replay'),
      B('listen', 'listen'),
      B('a2', 'act', { act: 2, at: 'now' }),
      B('spectrum', 'spectrum'),
      B('forecast', 'forecast'),
      B('a3', 'act', { act: 3, at: 'now' }),
      B('windows', 'windows'),
      B('agents', 'agents'),
      B('approve', 'approve', { prov: 'both' }),
      B('a4', 'act', { act: 4, at: 'window' }),
      B('repair', 'repair', { prov: 'both' }),
      B('finale', 'finale'),
    ],
  },
  // a flour mill with no kit, only the owner's phone, on a noisy floor: honest uncertainty
  phone: {
    id: 'phone', n: 2, owner: 'Farida Shaikh',
    setup: { ...DEFAULT_SETUP, shed: 'flourmill', fault: 'aln', floor: 'noisy', kit: 'phone' },
    beats: [
      B('open', 'open', { prov: 'staged' }),
      B('a1', 'act', { act: 1, at: 'alarm' }),
      B('setup', 'setup'),
      B('floor', 'floor'),
      B('replay', 'replay'),
      B('a2', 'act', { act: 2, at: 'now' }),
      B('spectrum', 'spectrum'),
      B('causes', 'causes'),
      B('a3', 'act', { act: 3, at: 'now' }),
      B('windows', 'windows'),
      B('agents', 'agents'),
      B('approve', 'approve', { prov: 'both' }),
      B('a4', 'act', { act: 4, at: 'window' }),
      B('repair', 'repair', { prov: 'both' }),
      B('finale', 'finale'),
    ],
  },
  // a lift-irrigation pump house on a feeder with unscheduled cuts: no free window, wear speeding
  // up, and the cheapest answer is to stop today
  stop: {
    id: 'stop', n: 3, owner: 'Ganesh Pawar',
    setup: { ...DEFAULT_SETUP, shed: 'pumphouse', fault: 'lub', wear: 'accelerating', power: 'unscheduled' },
    beats: [
      B('open', 'open', { prov: 'staged' }),
      B('a1', 'act', { act: 1, at: 'alarm' }),
      B('floor', 'floor'),
      B('replay', 'replay'),
      B('listen', 'listen'),
      B('a2', 'act', { act: 2, at: 'now' }),
      B('forecast', 'forecast'),
      B('causes', 'causes'),
      B('a3', 'act', { act: 3, at: 'now' }),
      B('windows', 'windows'),
      B('agents', 'agents'),
      B('approve', 'approve', { prov: 'both' }),
      B('a4', 'act', { act: 4, at: 'window' }),
      B('repair', 'repair', { prov: 'both' }),
      B('finale', 'finale'),
    ],
  },
};

/** Run `f` with a scenario's setup active, then put the previous setup back (for numbers shown
 *  outside a playing scenario: the shelf on the landing page and the scenarios page). */
export function withSetup<T>(s: Setup, f: () => T): T {
  const prev = activeSetup();
  setActiveSetup(s);
  try { return f(); } finally { setActiveSetup(prev); }
}

// ---------------------------------------------------------------- the card clock
/** The card index of a moment: the first departure, now (card 56), or the chosen repair window,
 *  which lies in the future (cards past 56). */
export function momentCard(m: NaadiModel, at: Moment): number {
  if (at === 'alarm') return m.loom.ph?.alarm ?? N_PAST - 1;
  if (at === 'window') return N_PAST - 1 + Math.max(0, Math.round((m.cost.best.t * 24) / CARD_H));
  return N_PAST - 1;
}
/** "Mon 9 Nov · 06:00" for any card, past or future. */
export const momentLabel = (k: number) => cardLabel(k);

// ---------------------------------------------------------------- the story's numbers
/** What a scenario is about, in numbers, for the shelf, the act cards and the ending. */
export function factsOf(m: NaadiModel) {
  const r = m.loom.rul;
  const alarm = m.loom.ph?.alarm ?? null;
  const fr = m.measuredRpm / 60;
  const f = activeFault();
  const warn = r && alarm !== null ? (N_PAST - 1 - alarm) / 4 + r.p50 : null;
  const best = m.cost.best;
  return {
    hero: heroName(), heroId: heroId(), shed: activeShed(), town: TOWNS[activeSetup().shed].town, fault: f, kit: activeKit(),
    r, alarm, warn, fr, rpm: m.measuredRpm,
    bpfo: defectFactors().BPFO * fr, bpfi: defectFactors().BPFI * fr,
    best, cost: m.cost, saving: m.cost.saving, unplanned: m.cost.unplanned, planned: m.cost.planned,
    lostH: best.lostH, top: m.post[0], post: m.post,
  };
}
export type Facts = ReturnType<typeof factsOf>;

// ---------------------------------------------------------------- the transparency trace
export interface TraceLine { call: string; out: string }
export interface Trace { lines: TraceLine[]; formula?: string }

const d1 = (x: number) => x.toFixed(1);
const pc = (p: number) => `${(p * 100).toFixed(1)} %`;
const short = (s: string, n = 64) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** What NAADI computes at a beat, read from the model for the active (scenario) setup. `hash` is
 *  the seal of the decision just approved, when there is one. */
export function traceFor(d: ActionId, m: NaadiModel, x: { hash?: string } = {}): Trace | null {
  const F = factsOf(m);
  const L = m.loom;
  const now = L.cards[N_PAST - 1];
  const kit = activeKit();
  const heard = CHANNELS.filter((c) => !kit.missing.includes(c.id));
  const off = now ? CHANNELS.filter((_, i) => now.holes[i]).map((c) => c.id) : [];
  switch (d) {
    case 'setup':
      return { lines: [
        { call: `sensor(${F.heroId})`, out: kit.label },
        { call: 'channels()', out: `${heard.length} of 8 · ${heard.map((c) => c.id).join(' ')}` },
        ...(kit.missing.length ? [{ call: 'unheard()', out: `${kit.missing.join(', ')} · said on every card` }] : []),
        { call: 'hardware()', out: kit.price ? inr(kit.price) : '₹0 · the owner’s own phone' },
      ] };
    case 'floor': {
      const others = m.machines.filter((x) => x.id !== L.id);
      const quiet = others.filter((x) => x.now.state === 'normal').length;
      return { lines: [
        { call: `readCards(${F.heroId})`, out: `${N_PAST} cards · ${CARD_H} h each · ${heard.length} channels` },
        ...(F.alarm !== null ? [{ call: `firstDeparture(${F.heroId})`, out: `card ${F.alarm + 1} · ${cardLabel(F.alarm)}` }] : []),
        { call: `state(${F.heroId}, card ${N_PAST})`, out: `${L.now.state} · ${off.length} of 8 off normal${off.length ? ` · ${off.join(' ')}` : ''}` },
        { call: 'state(others)', out: `${quiet} of ${others.length} normal` },
      ] };
    }
    case 'replay': {
      const holes = (x: typeof L) => x.cards.reduce((a, c) => a + c.n, 0);
      const others = m.machines.filter((x) => x.id !== L.id);
      const avg = others.reduce((a, x) => a + holes(x), 0) / Math.max(1, others.length);
      const watch = L.cards.findIndex((c) => c.state === 'watch' || c.state === 'act');
      const act = L.cards.findIndex((c) => c.state === 'act');
      return { lines: [
        { call: `replay(cards 1–${N_PAST})`, out: '14 days · every card as it was punched' },
        { call: `holes(${F.heroId})`, out: `${holes(L)} vs ${d1(avg)} a machine elsewhere` },
        ...(watch >= 0 ? [{ call: 'firstWatch()', out: `card ${watch + 1} · ${cardLabel(watch)}` }] : []),
        ...(act >= 0 ? [{ call: 'firstAct()', out: `card ${act + 1} · ${cardLabel(act)}` }] : []),
      ] };
    }
    case 'listen': {
      const fam = F.fault.family;
      const tone = fam === 'bpfo' ? `BPFO ${d1(F.bpfo)} Hz rings` : fam === 'bpfi' ? `BPFI ${d1(F.bpfi)} Hz rings` : fam === 'shaft2' ? `2× shaft ${d1(2 * F.fr)} Hz` : fam === 'shaft1' ? `1× shaft ${d1(F.fr)} Hz` : fam === 'harmonics' ? `shaft harmonics from ${d1(F.fr)} Hz` : 'no single tone · broadband hiss';
      return { lines: [
        { call: `stethoscope(${F.heroId}.DE, slow ×20)`, out: 'synthesised from the model’s spectrum' },
        { call: 'shaft()', out: `${F.rpm} rpm · ${d1(F.fr)} Hz` },
        { call: 'hear()', out: tone },
      ] };
    }
    case 'spectrum': {
      const b = activeBearing(), k = defectFactors();
      const fam = F.fault.family;
      const lines: TraceLine[] = [{ call: `envelopePeaks(fr = ${d1(F.fr)} Hz)`, out: fam === 'bpfo' ? `${d1(F.bpfo)} · ${d1(2 * F.bpfo)} · ${d1(3 * F.bpfo)} Hz over baseline` : fam === 'shaft2' ? `2× ${d1(2 * F.fr)} Hz beside 1× ${d1(F.fr)} Hz` : fam === 'broadband' ? 'high band up · no tone stands out' : `${d1(F.fr)} Hz family over baseline` }];
      if (fam === 'bpfo' || fam === 'bpfi') lines.push({ call: `defectRate(${b.name})`, out: `${fam === 'bpfo' ? 'BPFO' : 'BPFI'} = ${(fam === 'bpfo' ? k.BPFO : k.BPFI).toFixed(3)} × ${d1(F.fr)} Hz = ${d1(fam === 'bpfo' ? F.bpfo : F.bpfi)} Hz` });
      else lines.push({ call: 'bearingTones()', out: `BPFO ${d1(F.bpfo)} · BPFI ${d1(F.bpfi)} Hz · quiet` });
      lines.push({ call: 'bayesRank(8 hypotheses)', out: `${F.top.id} · ${pc(F.top.p)}` });
      return { lines };
    }
    case 'causes':
      return { lines: [
        { call: 'bayesRank(8 hypotheses)', out: `${m.post.length} ranked` },
        ...m.post.slice(0, 3).map((h) => ({ call: `  ${h.id}`, out: `${pc(h.p)} · ${short(h.name, 34)}` })),
        ...(kit.missing.length ? [{ call: 'unheard()', out: `${kit.missing.join(', ')} · confidence held down` }] : []),
      ] };
    case 'forecast': {
      const r = F.r;
      if (!r) return null;
      return { lines: [
        { call: `fitGrowth(cards ${(L.fitFrom ?? L.ph?.onset ?? 0) + 1}–${N_PAST})`, out: 'degradation index, this machine’s own curve' },
        { call: `monteCarlo(n = ${r.n.toLocaleString('en-IN')})`, out: `P10 ${d1(r.p10)} d · P50 ${d1(r.p50)} d · P90 ${d1(r.p90)} d` },
        ...(F.warn !== null ? [{ call: 'warning()', out: `${d1(F.warn)} days from first hole to P50` }] : []),
      ] };
    }
    case 'windows': {
      const c = m.cost;
      return {
        lines: c.windows.map((w) => ({ call: `price(${w.id === 'rtf' ? 'run to failure' : w.when.replace(/, stop the \w+ now/, '')})`, out: `${w.feasible ? `F ${pc(w.F)} · ${inr(w.E)}` : w.why ?? 'not possible'}${w.id === c.best.id ? ' ← best' : ''}` })),
        formula: `E = F·${inr(c.unplanned)} + (1 − F)·(${inr(c.planned)} + h·${inr(c.perH)})`,
      };
    }
    case 'agents': {
      const run = planRun(m, { scenario: BASE_SCENARIO, useNote: true, decision: 'open' });
      return { lines: run.steps.filter((s) => s.kind !== 'human').slice(-6).map((s) => ({ call: short(s.call, 46), out: short(s.result ?? '', 58) })) };
    }
    case 'approve':
      return { lines: [
        { call: `approve(repair, "${m.cost.best.when}")`, out: 'the owner’s tap · played by this scenario' },
        { call: 'releaseDrafts()', out: 'dealer order and technician slot leave now' },
        { call: 'seal(entry)', out: x.hash ? `SHA-256 ${x.hash.slice(0, 16)}…` : 'SHA-256 over this entry and the last seal' },
      ] };
    case 'repair': {
      const p = procedureFor(activeSetup().fault, activeBearing().name);
      if (!p) return null;
      const min = p.steps.reduce((a, s) => a + s.minutes, 0);
      return { lines: [
        { call: `procedureFor(${F.fault.rule})`, out: short(p.title, 52) },
        { call: 'plan()', out: `${p.steps.length} steps · about ${min} min` },
        { call: 'recordFinding()', out: 'confirms or corrects the diagnosis' },
      ] };
    }
    default:
      return null;
  }
}

/** The cost of the breakdown NAADI averted, part by part (the model's own sum), and what the
 *  planned repair costs instead. */
export function avertedOf(m: NaadiModel) {
  const c = m.cost, f = activeFault();
  return {
    without: [
      { k: 'downtime' as const, v: c.parts.downtime, h: COST.downtimeH, perH: c.perH },
      { k: 'part' as const, v: c.parts.part, premium: COST.premium },
      { k: 'callout' as const, v: c.parts.callout },
      { k: 'secondary' as const, v: c.parts.secondary, p: COST.pSecondary, of: COST.secondary },
    ],
    with: [
      { k: 'planned' as const, v: c.planned, part: f.price, labour: f.labour },
      { k: 'lost' as const, v: c.best.lostH * c.perH, h: c.best.lostH },
      // E = plannedHere + F·(breakdown − plannedHere): the last term is the chance it fails first
      { k: 'risk' as const, v: c.best.E - c.best.plannedHere, F: c.best.F },
    ],
    total: { without: c.unplanned, with: c.best.E, saved: c.saving },
  };
}

/** The scenario's numbers without playing it (the shelf). */
export const scenarioFacts = (id: ScenId) => withSetup(SCENARIOS[id].setup, () => factsOf(getModel()));
