import type { Metadata } from 'next';
import { Overview } from '@/components/home/Overview';

export const metadata: Metadata = { title: 'A fortnight, card by card', description: 'Loom 03’s fortnight in one scroll: every chapter computed as of the card being read.' };

export default function StoryPage() {
  return <Overview />;
}
