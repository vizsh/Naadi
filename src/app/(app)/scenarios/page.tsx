import type { Metadata } from 'next';
import { Scenarios } from '@/components/scenario/Scenarios';

export const metadata: Metadata = {
  title: 'Scenarios',
  description: 'Three days in three small factories, played by the app itself: narrated, captioned, with every number NAADI computes shown beside the story, and what was averted at the end.',
};

export default function ScenariosPage() {
  return <Scenarios />;
}
