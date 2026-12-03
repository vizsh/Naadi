import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import { Boundary } from '@/components/shell/Boundary';

export const metadata: Metadata = {
  title: 'From a knock to a hole',
  description: 'How NAADI turns a bearing strike into a punched card: the stress wave, the raw signal, band-pass, the Hilbert envelope, its spectrum and the bearing tone, computed live by NAADI’s own signal processing.',
};

// the signal work runs in the browser; the page is its own chunk
const KnockToHole = dynamic(() => import('@/components/how/KnockToHole').then((m) => m.KnockToHole));

export default function HowPage() {
  return <Boundary name="KnockToHole"><KnockToHole /></Boundary>;
}
