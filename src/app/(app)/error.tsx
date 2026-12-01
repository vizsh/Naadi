'use client';
// Inside the app shell the header and bottom nav stay; only the page body is replaced.
import { ErrorView } from '@/components/shell/ErrorView';

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorView error={error} retry={retry} />;
}
