'use client';
// Sets the active setup before the pages render, and rebuilds them when it changes. Its own module
// so every page gets it without the setup bar's controls and animation.
import { Fragment } from 'react';
import { useNaadi } from '@/lib/store';
import { setActiveSetup, setupKey } from '@/lib/model/setup';

export function SetupScope({ children }: { children: React.ReactNode }) {
  const setup = useNaadi((s) => s.setup);
  setActiveSetup(setup);
  return <Fragment key={setupKey(setup)}>{children}</Fragment>;
}
