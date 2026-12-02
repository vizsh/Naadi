'use client';
// The sound layer's switch (header and the More sheet) and its watcher. Nothing is imported or
// made until the switch is on: with it off there is no AudioContext at all.
import { useEffect } from 'react';
import { useNaadi } from '@/lib/store';
import { useUi } from '@/lib/ui-text';
import { offReason } from '@/lib/model/shed';
import { Icon } from './Icons';

export function SoundSwitch({ className = 'btn-quiet' }: { className?: string }) {
  const on = useNaadi((s) => s.soundOn);
  const set = useNaadi((s) => s.setSoundOn);
  const S = useUi().sound;
  return (
    <button type="button" className={`${className} sound-switch`} aria-pressed={on} title={S.label} onClick={() => set(!on)}>
      <Icon name="speaker" /><span>{on ? S.on : S.off}</span>
    </button>
  );
}

/** Watches the replay, the decision and the Live Lab for the moments the layer marks. */
export function SoundCues() {
  const on = useNaadi((s) => s.soundOn);
  useEffect(() => {
    if (!on) return;
    let cue: ((k: 'punch' | 'relay' | 'undo' | 'cut') => void) | null = null;
    let gone = false;
    void import('@/lib/audio/cues').then((m) => { if (!gone) cue = m.cue; });
    const unsub = useNaadi.subscribe((s, p) => {
      if (!cue) return;
      if (s.index === p.index + 1) {
        const why = offReason(s.index);
        if (why && /power cut/i.test(why)) cue('cut'); else if (!why) cue('punch');
      }
      if (s.decision !== p.decision) cue(s.decision === 'approved' ? 'relay' : p.decision === 'approved' ? 'undo' : 'relay');
    });
    const punch = () => cue?.('punch');
    window.addEventListener('naadi:punch', punch);
    return () => { gone = true; unsub(); window.removeEventListener('naadi:punch', punch); };
  }, [on]);
  return null;
}
