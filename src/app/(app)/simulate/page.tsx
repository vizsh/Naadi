import type { Metadata } from 'next';
import { Simulator } from '@/components/sim/Simulator';

export const metadata: Metadata = {
  title: 'Fault simulator',
  description: 'Inject a bearing or drive fault, drag its severity and the shaft speed, and watch and hear NAADI catch it.',
};

export default function SimulatePage() {
  return <Simulator />;
}
