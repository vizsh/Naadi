'use client';
// App-wide state: language, the replay index, the selected machine, the owner's decision,
// the case file's speed control and the what-if scenario the agents plan against.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { GENESIS, seal, sealRecord, type Requester } from './ledger';
import { N_PAST, inr, type Lang } from './model/core';
import { BASE_SCENARIO, costs, type Scenario } from './model/decide';
import { getModel } from './model';
import { DEFAULT_SETUP, setupFromQuery, type Setup } from './model/setup';
import { SHEDS } from './model/sheds';

export type Decision = 'open' | 'approved' | 'snoozed';
/** A closed repair job: what NAADI predicted, what the mistri found, sealed onto its own chain. */
export interface RepairRecord {
  at: string; shed: string; machine: string; machineName: string; fault: string; rule: string; job: string;
  found: string; foundRule: string | null; size: string | null; matched: boolean;
  minutes: number; planned: number; approved: boolean;
  prev?: string; hash?: string;
}

/** One entry in the owner's decision log, kept on this device. */
export interface LogEntry {
  at: string; decision: Decision; window: string; expected: string; scenario: Scenario;
  /** the shed kind and machine decided on, and the entry's seal on the chain (see ledger.ts) */
  shed?: string; machine?: string; prev?: string; hash?: string;
  /** set when the paired phone asked for this decision: sealed with it by this device */
  by?: Requester;
}

interface NaadiState {
  lang: Lang;
  index: number;
  selected: string;
  decision: Decision;
  rpm: number | null;
  scenario: Scenario;
  useNote: boolean;
  /** the Live Lab's machine stands on the shed floor (its engine keeps running) */
  labOnFloor: boolean;
  setLabOnFloor: (v: boolean) => void;
  /** every approve, not now and undo, newest last, kept on this device */
  log: LogEntry[];
  clearLog: () => void;
  repairs: RepairRecord[];
  addRepair: (r: Omit<RepairRecord, 'prev' | 'hash'>) => void;
  clearRepairs: () => void;
  /** the demo's setup: fault, wear, power, floor and seed (setup.ts) */
  setup: Setup;
  setSetup: (s: Partial<Setup>) => void;
  setLang: (l: Lang) => void;
  setIndex: (k: number) => void;
  select: (id: string) => void;
  /** `by`: the paired phone that asked, when the request came from there */
  decide: (d: Decision, by?: Requester) => void;
  setRpm: (r: number) => void;
  setScenario: (s: Partial<Scenario>) => void;
  setUseNote: (v: boolean) => void;
  /** the card record's drawer over the shed on a desktop: closed, half or full */
  drawer: Drawer;
  setDrawer: (d: Drawer) => void;
  /** the stethoscope is on the shed (not kept: sound never resumes by itself) */
  listening: boolean;
  setListening: (v: boolean) => void;
  /** the quiet sound layer: card punch, relay on approve, the power-cut dip (off unless chosen) */
  soundOn: boolean;
  setSoundOn: (v: boolean) => void;
  /** open the floor on the hero's motor with the kit placement guide on (from /kit; not kept) */
  kitGuide: boolean;
  setKitGuide: (v: boolean) => void;
}
export type Drawer = 'closed' | 'half' | 'full';

// The owner's decision, the what-ifs, the language and the decision log survive a reload and
// work offline: they are kept in this browser's localStorage. Rehydration waits for the client
// (see Persistence), so the server-rendered page and the first client render always agree.
export const useNaadi = create<NaadiState>()(persist((set) => ({
  lang: 'en',
  index: N_PAST - 1,
  selected: 'L03', // the powerloom's hero; setSetup moves it to the new shed's
  decision: 'open',
  rpm: null,
  scenario: BASE_SCENARIO,
  useNote: true,
  labOnFloor: false,
  log: [],
  repairs: [],
  setup: DEFAULT_SETUP,
  // a new setup is a new shed: start its story fresh
  setSetup: (p) => set((st) => ({ setup: { ...st.setup, ...p }, decision: 'open', index: N_PAST - 1, selected: SHEDS[{ ...st.setup, ...p }.shed].hero, rpm: null, labOnFloor: false })),
  setLabOnFloor: (labOnFloor) => set((st) => ({ labOnFloor, selected: !labOnFloor && st.selected === 'LAB' ? SHEDS[st.setup.shed].hero : st.selected })),
  setLang: (lang) => set({ lang }),
  drawer: 'closed',
  setDrawer: (drawer) => set({ drawer }),
  listening: false,
  setListening: (listening) => set({ listening }),
  soundOn: false,
  setSoundOn: (soundOn) => set({ soundOn }),
  kitGuide: false,
  setKitGuide: (kitGuide) => set({ kitGuide }),
  setIndex: (index) => set({ index }),
  select: (selected) => set({ selected }),
  decide: (decision, by) => set((st) => {
    if (decision === st.decision) return {};
    const L = getModel().loom;
    if (!L.rul) return st; // nothing to decide in a healthy fortnight
    const best = costs(L.rul, st.scenario).best;
    const last = st.log[st.log.length - 1];
    // sealed onto the chain: SHA-256 over this entry and the previous seal
    const entry: LogEntry = seal({ at: new Date().toISOString(), decision, window: best.when, expected: inr(best.E), scenario: st.scenario, shed: st.setup.shed, machine: L.id, ...(by ? { by } : {}) }, last?.hash ?? GENESIS);
    return { decision, log: [...st.log.slice(-39), entry] };
  }),
  clearLog: () => set({ log: [] }),
  addRepair: (r) => set((st) => {
    const last = st.repairs[st.repairs.length - 1];
    return { repairs: [...st.repairs.slice(-59), sealRecord<RepairRecord>(r, last?.hash ?? GENESIS)] };
  }),
  clearRepairs: () => set({ repairs: [] }),
  setRpm: (rpm) => set({ rpm }),
  setScenario: (s) => set((st) => ({ scenario: { ...st.scenario, ...s } })),
  setUseNote: (useNote) => set({ useNote }),
}), {
  name: 'naadi-v1',
  storage: createJSONStorage(() => localStorage),
  skipHydration: true,
  partialize: (st) => ({ lang: st.lang, decision: st.decision, scenario: st.scenario, useNote: st.useNote, log: st.log, repairs: st.repairs, setup: st.setup, drawer: st.drawer, soundOn: st.soundOn }),
  // a setup saved before a choice existed (the shed) or holding one that no longer does is read back
  // through the same codec as a link, so anything unknown falls back to the demo's default
  merge: (saved, cur) => {
    const p = (saved ?? {}) as Partial<NaadiState>;
    const q = new URLSearchParams(Object.entries(p.setup ?? {}).map(([k, v]) => [k, String(v)]));
    const setup = setupFromQuery(q);
    return { ...cur, ...p, setup, selected: SHEDS[setup.shed].hero };
  },
}));

// ---------------------------------------------------------------- tooltip
// A tip comes from a mouse (hover), from the keyboard (focus) or from a tap (pinned). A finger
// has no hover, so a tap pins the tip until a second tap on the same point, Esc or a scroll.
export type TipSource = 'hover' | 'focus' | 'pinned';
export interface Tip { x: number; y: number; lead: string; lines: string[]; source: TipSource }
interface TipState { tip: Tip | null; show: (t: Tip) => void; hide: () => void }
export const useTip = create<TipState>((set) => ({
  tip: null,
  show: (tip) => set({ tip }),
  hide: () => set({ tip: null }),
}));
export const TIP_ID = 'naadi-tip';
type TipEvent = { clientX: number; clientY: number; pointerType?: string; type?: string };
export const tipAt = (e: TipEvent, lead: string, lines: string[] = []) => {
  const now = useTip.getState().tip;
  const source: TipSource = e.pointerType === 'touch' || e.pointerType === 'pen' ? 'pinned' : e.pointerType === 'keyboard' ? 'focus' : 'hover';
  // a mouse passing over a pinned or focused tip leaves it alone
  if (source === 'hover' && now && now.source !== 'hover') return;
  if (source === 'pinned' && e.type === 'pointerdown' && now?.source === 'pinned' && now.lead === lead) return useTip.getState().hide();
  // a finger dragging across a chart moves the pin rather than stacking taps
  if (source === 'pinned' && e.type !== 'pointerdown' && now?.source !== 'pinned') return;
  useTip.getState().show({ x: e.clientX, y: e.clientY, lead, lines, source });
};
/** Leaving a chart clears a hover tip; a pinned or focused one stays until it is dismissed. */
export const hideTip = () => { if (useTip.getState().tip?.source === 'hover') useTip.getState().hide(); };
export const clearTip = () => useTip.getState().hide();
/** Pointer handlers for an element whose tip is drawn on move: a tap on a phone pins it. */
export const tipOn = <E,>(f: (e: E) => void) => ({ onPointerMove: f, onPointerDown: f });
