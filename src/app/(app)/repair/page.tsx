import { Boundary } from '@/components/shell/Boundary';
import type { Metadata } from 'next';
import { RepairBench } from '@/components/repair/RepairBench';

export const metadata: Metadata = {
  title: 'Repair',
  description: 'The repair, step by step: the hero machine’s motor taken apart on a 3D bench, with what to do, the tools and the time, and a sealed record of what the repair found.',
};

export default function RepairPage() {
  return <Boundary name="RepairBench"><RepairBench /></Boundary>;
}
