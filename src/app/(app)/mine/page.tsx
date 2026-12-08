import type { Metadata } from 'next';
import { MyMachine } from '@/components/mine/MyMachine';

export const metadata: Metadata = {
  title: 'Your machine',
  description: 'Teach NAADI the normal of a machine you have from a few phone recordings, then check in: every recording becomes a card, read by the full NAADI pipeline.',
};

export default function MinePage() {
  return <MyMachine />;
}
