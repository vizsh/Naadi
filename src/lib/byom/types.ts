// Your own machine (docs/34): the shapes the browser and the server share. A clip is what a phone
// sends after a recording: the Live Lab's 21 features on up to 48 frames, and the plain and
// envelope spectra on NAADI's fixed 0.5 Hz grid. The audio itself never leaves the phone.
import type { Spectra } from '@/lib/analyse/spectra';

export const MACHINE_KINDS = ['fan', 'motor', 'pump', 'washer', 'other'] as const;
export type MachineKind = (typeof MACHINE_KINDS)[number];
/** A starting shaft speed for each kind, when the plate is not to hand. */
export const KIND_RPM: Record<MachineKind, number> = { fan: 1300, motor: 1440, pump: 2880, washer: 800, other: 1440 };

export const LIMITS = {
  /** clips that teach NAADI this machine's normal: the first ones recorded */
  baselineMin: 3, baselineMax: 8, baselineDefault: 3,
  /** clips kept per machine; the baseline is never dropped, the oldest check is */
  keep: 120,
  rpmMin: 60, rpmMax: 12000,
  replaceAtMin: 2, replaceAtMax: 50, replaceAtDefault: 10,
  framesMin: 8, framesMax: 48, features: 21, bins: 2001,
  secondsMin: 3, secondsMax: 30,
  /** a clip quieter than this (RMS of full scale) is the room, not the machine */
  rmsMin: 0.0008,
  /** more than this share of samples at full scale and the microphone was overloaded */
  clippedMax: 0.005,
  /** sample rates may differ by this much from the baseline's (44.1 against 48 kHz is fine) */
  srTolerance: 0.15,
  nameMax: 40, labelMax: 60,
} as const;

export interface MachineSettings { name: string; kind: MachineKind; rpm: number; baselineN: number; replaceAt: number }
export interface MachinePublic extends MachineSettings { id: string; createdAt: number; updatedAt: number; clips: number }

/** One recording, as the phone sends it. */
export interface ClipIn {
  /** a random id the phone makes per recording, so a retried upload is stored once */
  idem: string;
  sr: number; seconds: number; n: number;
  frames: number[][];
  env: number[]; low: number[];
  quality: { rms: number; clipped: number };
  label?: string;
}
export interface ClipMeta { seq: number; at: number; sr: number; seconds: number; label?: string; quality: { rms: number; clipped: number } }

export type CardState = 'normal' | 'watch' | 'act';
export interface ReportCard { seq: number; at: number; label?: string; baseline: boolean; holes: boolean[]; state: CardState; idx: number; frac: number }
export interface MachineReport {
  phase: 'learning' | 'watching';
  /** baseline clips still to record */
  need: number;
  cards: ReportCard[];
  /** the clip where NAADI saw the change begin, if it has */
  change: { seq: number; onsetSeq: number } | null;
  /** time to the replace-at level from the latest clip, in seconds (P10, P50, P90) */
  rul: { p10: number; p50: number; p90: number } | null;
  diagnosing: boolean;
  ranked: { id: string; name: string; p: number }[];
  evidence: { rule: string; text: string }[];
  changed: { lo: number; hi: number; db: number }[];
  /** the mean of the baseline clips against the latest clip, for the chart (null with no clips) */
  spectra: Spectra | null;
  warnings: string[];
}
export interface MachineView { machine: MachinePublic; report: MachineReport; clips: ClipMeta[]; storage: 'memory' | 'upstash' }

/** A whole machine for backup and restore: its settings and every clip with its features. */
export interface MachineExport { format: 'naadi-machine/1'; exportedAt: number; machine: MachineSettings & { createdAt: number }; clips: (ClipIn & { at: number })[] }
