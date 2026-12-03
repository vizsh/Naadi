import type { Metadata } from 'next';
import { KitGuide } from '@/components/kit/KitGuide';
import { Boundary } from '@/components/shell/Boundary';

export const metadata: Metadata = {
  title: 'Where the kit goes',
  description: 'Where to clip the NAADI kit (or rest the phone) on a motor: on the drive-end housing, facing the bearing, never on the fan cowl. In AR on Android.',
};

export default function KitPage() {
  return <Boundary name="KitGuide"><KitGuide /></Boundary>;
}
