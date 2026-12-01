import type { Metadata } from 'next';
import { ErrorView } from '@/components/shell/ErrorView';

export const metadata: Metadata = { title: 'No such page' };

export default function NotFound() {
  return <main id="main" className="page-fail-wrap"><ErrorView /></main>;
}
