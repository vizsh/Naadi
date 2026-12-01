'use client';
// Error boundaries must be client components; this one catches the landing and anything outside the app shell.
import { ErrorView } from '@/components/shell/ErrorView';

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <main id="main" className="page-fail-wrap"><ErrorView error={error} retry={retry} /></main>;
}
