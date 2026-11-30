import type { Metadata } from 'next';
import { Analyse } from '@/components/analyse/Analyse';

export const metadata: Metadata = {
  title: 'Your data',
  description: 'Run NAADI on your own recording or a run-to-failure set: learn normal, punch cards, find the change, forecast, and rank the causes, all in your browser.',
};

export default function AnalysePage() {
  return <Analyse />;
}
