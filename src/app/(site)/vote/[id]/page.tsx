import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { VotePhone } from '@/components/audience/VotePhone';

export const metadata: Metadata = { title: 'NAADI · vote', robots: { index: false } };

export default async function VotePage({ params }: PageProps<'/vote/[id]'>) {
  const { id } = await params;
  if (!/^[a-z2-9]{6}$/.test(id.toLowerCase())) notFound();
  return <VotePhone id={id.toLowerCase()} />;
}
