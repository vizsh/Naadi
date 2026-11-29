// A cluster of sheds: what a technician, a bearing dealer or a cooperative would see. Each shed is a
// full NAADI run with its own setup (fault or a healthy fortnight, wear, power, floor, orders, kit and
// a random fortnight), so every number on the cluster page comes from that shed's own model, not
// from a table. Positions are scattered around the active shed type's town. All of it is synthetic.
import { getModel } from '@/lib/model';
import { gauss, mulberry32, type State } from '@/lib/model/core';
import { DEFAULT_SETUP, FAULT_IDS, activeSetup, setActiveSetup, type Floor, type Kit, type Orders, type Power, type Setup, type Wear } from '@/lib/model/setup';
import { SHEDS, type ShedId } from '@/lib/model/sheds';

export const TOWNS: Record<ShedId, { town: string; center: [number, number] }> = {
  powerloom: { town: 'Ichalkaranji', center: [74.4605, 16.6912] },
  flourmill: { town: 'Amravati', center: [77.7796, 20.9374] },
  pumphouse: { town: 'Yavatmal', center: [78.1204, 20.3888] },
};

export interface ClusterShed {
  id: string;
  name: string;
  lng: number;
  lat: number;
  setup: Setup;
  /** the worst state on the floor */
  state: State;
  counts: { act: number; watch: number; machines: number };
  hero: string;
  /** what NAADI would tell the owner, in a few words */
  cause: string;
  p: number | null;
  p50: number | null;
  window: string | null;
  expected: number | null;
  /** rupees saved by repairing in the best window rather than running to failure */
  saving: number;
}

const pick = <T,>(r: () => number, xs: readonly T[], w?: number[]) => {
  if (!w) return xs[Math.floor(r() * xs.length)];
  let u = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < xs.length; i++) { u -= w[i]; if (u <= 0) return xs[i]; }
  return xs[xs.length - 1];
};

/** Twenty-four sheds of the active kind, each run through NAADI. Leaves the active setup as it found it. */
export function buildCluster(shed: ShedId, n = 24, seed = 4242): ClusterShed[] {
  const prev = activeSetup();
  const r = mulberry32(seed ^ shed.length * 7919);
  const { center } = TOWNS[shed];
  const out: ClusterShed[] = [];
  try {
    for (let i = 0; i < n; i++) {
      const setup: Setup = {
        ...DEFAULT_SETUP,
        shed,
        fault: r() < 0.34 ? 'none' : pick(r, FAULT_IDS),
        wear: pick(r, ['slow', 'typical', 'fast', 'accelerating'] as Wear[], [3, 4, 2, 1]),
        power: pick(r, ['scheduled', 'reliable', 'unscheduled'] as Power[], [5, 2, 3]),
        floor: pick(r, ['quiet', 'noisy'] as Floor[], [3, 2]),
        orders: pick(r, ['slack', 'normal', 'rush'] as Orders[], [2, 5, 2]),
        kit: pick(r, ['kit', 'phone'] as Kit[], [3, 2]),
        seed: 1 + Math.floor(r() * 2 ** 30),
      };
      // about 2.5 km of spread around the town, a little denser near the middle
      const lng = center[0] + gauss(r) * 0.016, lat = center[1] + gauss(r) * 0.014;
      setActiveSetup(setup);
      const m = getModel();
      const states = m.machines.map((x) => x.now.state);
      const act = states.filter((s) => s === 'act').length, watch = states.filter((s) => s === 'watch').length;
      const quiet = m.quiet;
      out.push({
        id: `S${String(i + 1).padStart(2, '0')}`,
        name: `Shed ${String(i + 1).padStart(2, '0')}`,
        lng, lat, setup,
        state: act ? 'act' : watch ? 'watch' : 'normal',
        counts: { act, watch, machines: m.machines.length },
        hero: m.loom.name,
        cause: quiet ? (watch ? 'Watch items only' : 'Nothing to repair') : m.post[0].name,
        p: quiet ? null : m.post[0].p,
        p50: m.loom.rul?.p50 ?? null,
        window: quiet ? null : m.cost.best.when,
        expected: quiet ? null : m.cost.best.E,
        saving: quiet ? 0 : m.cost.saving,
      });
    }
  } finally {
    setActiveSetup(prev);
  }
  // the technician's week: acting sheds first, most rupees at stake first
  const rank = { act: 0, watch: 1, normal: 2, off: 3 } as const;
  return out.sort((a, b) => rank[a.state] - rank[b.state] || b.saving - a.saving);
}

export const shedNoun = (shed: ShedId) => SHEDS[shed].label.toLowerCase();
