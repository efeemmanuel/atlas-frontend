/** /t/<token>: a customer follows one delivery, without signing in. */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PoweredBy } from '@/components/powered-by';
import { TrackPage } from '@/components/shipments/track-page';

// The address itself is the key: keep it out of search engines and out of referrers.
export const metadata: Metadata = { title: 'Your delivery', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function CustomerTrackingPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-6">
      <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}>
        <TrackPage />
      </Suspense>
      <PoweredBy className="mt-10" />
    </main>
  );
}
