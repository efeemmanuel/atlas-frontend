/** /bus/<token>: a bus driver runs one trip from a phone, without signing in. */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DriverPage } from '@/components/bus/driver-page';

// The address itself is the key: keep it out of search engines and out of referrers.
export const metadata: Metadata = { title: 'Your trip', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function BusDriverPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-lg px-4 py-6">
      <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}>
        <DriverPage />
      </Suspense>
    </main>
  );
}
