import type { Metadata } from 'next';
import { FilmStage } from '@/components/film/FilmStage';

export const metadata: Metadata = {
  title: 'NAADI · the same fortnight, two endings',
  description: 'The same shed on one clock, twice: without NAADI the loom seizes; with NAADI the repair lands in the power cut. Every number from the model.',
};

// /film: the two fortnights side by side. ?scene=kit for the kit film, ?only=without|with for one
// side, ?loop=1 to loop; setup parameters (?fault=…) pick the shed's story.
export default async function FilmPage({ searchParams }: PageProps<'/film'>) {
  const q = await searchParams;
  const one = (k: string) => (Array.isArray(q[k]) ? q[k][0] : q[k]) ?? '';
  const only = one('only') === 'without' || one('only') === 'with' ? (one('only') as 'without' | 'with') : null;
  const query = new URLSearchParams(Object.entries(q).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : v === undefined ? [] : [[k, v]]))).toString();
  return <main id="main"><FilmStage scene={one('scene')} only={only} loop={one('loop') === '1'} query={query} /></main>;
}
