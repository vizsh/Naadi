import type { Metadata } from 'next';
import { BreakIt } from '@/components/break/BreakIt';

export const metadata: Metadata = {
  title: 'Break it yourself',
  description: 'Tape a coin to a blade, back off a bolt, shim a foot, grit the bearing: break a small machine and watch NAADI punch a card and name the cause.',
};

export default function BreakPage() {
  return <BreakIt />;
}
