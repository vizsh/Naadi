import { Boundary } from '@/components/shell/Boundary';
import type { Metadata } from 'next';
import { Cluster } from '@/components/cluster/Cluster';

export const metadata: Metadata = {
  title: 'Cluster',
  description: 'Every shed around a town, each run through NAADI, on a map, with the technician’s week ranked by what waiting would cost.',
};

export default function ClusterPage() {
  return <Boundary name="Cluster"><Cluster /></Boundary>;
}
