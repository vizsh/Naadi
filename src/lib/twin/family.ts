// The fault family each machine carries, for what it sounds like (the stethoscope) and how it
// moves (कंपन). The hero's comes from the setup; another machine's from the rule its profile cites.
import type { Machine } from '@/lib/model/shed';
import { activeFault, activeSetup, heroId, type Family } from '@/lib/model/setup';

const RULE_FAMILY: Record<string, Family> = { 'PMP-CAV-01': 'broadband', 'BLT-02': 'shaft1', 'MTR-RB-01': 'shaft2' };

export function familyOf(m: Machine): Family | null {
  if (m.id === heroId()) return activeSetup().fault === 'none' ? null : activeFault().family;
  return m.prof ? RULE_FAMILY[m.prof.rule] ?? null : null;
}
