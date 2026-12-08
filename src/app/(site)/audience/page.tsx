import type { Metadata } from 'next';
import { AudienceHost } from '@/components/audience/AudienceHost';

export const metadata: Metadata = {
  title: 'NAADI · audience vote',
  description: 'The room decides for the owner: scan, vote approve or keep running, and watch the fortnight play out the way the room chose.',
};

export default function AudiencePage() {
  return <AudienceHost />;
}
