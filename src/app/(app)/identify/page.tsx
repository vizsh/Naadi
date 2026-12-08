import type { Metadata } from 'next';
import { Identify } from '@/components/identify/Identify';

export const metadata: Metadata = {
  title: 'Name that sound',
  description: 'Hold the phone to a running machine for five seconds and NAADI names the closest fault in its rulebook, with a match score.',
};

export default function IdentifyPage() {
  return <Identify />;
}
