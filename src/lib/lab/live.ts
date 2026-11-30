'use client';
// React access to the shared Live Lab engine, and to the live machine on the floor. The floor's
// live machine is fed either by this device's Live Lab or by a phone paired over the server; a
// paired phone that is sending takes the place, since it is the one standing at the machine.
// Selectors must return primitives or stable references.
import { useCallback, useSyncExternalStore } from 'react';
import { getLabEngine, type LabCard, type Snapshot } from './engine';
import { getFollower, type FollowSnap } from '@/lib/pair/pair';
import { useNaadi } from '@/lib/store';

export function useLab<T>(select: (s: Snapshot) => T, server: T): T {
  const e = getLabEngine();
  const subscribe = useCallback((cb: () => void) => e.subscribe(cb), [e]);
  return useSyncExternalStore(subscribe, () => select(e.snap), () => server);
}

export function usePaired<T>(select: (s: FollowSnap) => T, server: T): T {
  const f = getFollower();
  const subscribe = useCallback((cb: () => void) => f.subscribe(cb), [f]);
  return useSyncExternalStore(subscribe, () => select(f.snap), () => server);
}

export type FeedKind = 'lab' | 'phone';

/** Which source feeds the floor's live machine right now, if any. */
export function useFeedKind(): FeedKind | null {
  const placed = useNaadi((s) => s.labOnFloor);
  const watching = useLab((s) => s.phase === 'watching', false);
  const phone = usePaired((s) => s.status === 'live', false);
  return phone ? 'phone' : placed && watching ? 'lab' : null;
}

/** True while a live machine is on the floor and punching cards. */
export function useLiveOnFloor() { return useFeedKind() !== null; }

const NONE: LabCard[] = [];
/** The live machine's cards, from whichever source feeds it. */
export function useFeedCards(kind: FeedKind | null): LabCard[] {
  const lab = useLab((s) => s.cards, NONE);
  const phone = usePaired((s) => s.cards, NONE);
  return kind === 'phone' ? phone : kind === 'lab' ? lab : NONE;
}

/** Subscribe outside React (the 3D engine): calls `push` with the cards whenever they change. */
export function watchFeed(kind: FeedKind, push: (cards: LabCard[]) => void) {
  const src = kind === 'phone' ? { sub: (f: () => void) => getFollower().subscribe(f), get: () => getFollower().snap.cards } : { sub: (f: () => void) => getLabEngine().subscribe(f), get: () => getLabEngine().snap.cards };
  let last: LabCard[] | null = null;
  const run = () => { const c = src.get(); if (c !== last) { last = c; push(c); } };
  run();
  return src.sub(run);
}
export const feedCardsNow = (kind: FeedKind) => (kind === 'phone' ? getFollower().snap.cards : getLabEngine().snap.cards);

/** Take the live machine off the floor and release the microphone. */
export function stopLive() {
  useNaadi.getState().setLabOnFloor(false);
  void getLabEngine().reset();
}
