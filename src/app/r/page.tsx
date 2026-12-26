/** /r/<token>: a rider's own page with everything they carry, without signing in. Works without network (public/sw.js). */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PoweredBy } from '@/components/powered-by';
import { RiderPage } from '@/components/rider-page/rider-page';

// The address itself is the key: keep it out of search engines and out of referrers.
export const metadata: Metadata = { title: 'Your deliveries', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-lg px-4 py-6">
      <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}>
        <RiderPage />
      </Suspense>
      <PoweredBy className="mt-10" />
    </main>
  );
}
