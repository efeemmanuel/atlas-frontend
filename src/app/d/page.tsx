/** /d/<token>: a driver or receiver opens one shipment from a link, without signing in. */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PoweredBy } from '@/components/powered-by';
import { DeliveryLink } from '@/components/shipments/delivery-link';

// The address itself is the key: keep it out of search engines and out of referrers.
export const metadata: Metadata = { title: 'Delivery', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function DeliveryLinkPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-lg px-4 py-6">
      <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}>
        <DeliveryLink />
      </Suspense>
      <PoweredBy className="mt-10" />
    </main>
  );
}
