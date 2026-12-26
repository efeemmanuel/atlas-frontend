/** /b/<token>: a passenger sees their bus ticket without signing in. */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TicketPage } from '@/components/bus/ticket-page';

// The address itself is the key: keep it out of search engines and out of referrers.
export const metadata: Metadata = { title: 'Your ticket', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function TicketForPassengerPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-6">
      <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}>
        <TicketPage />
      </Suspense>
    </main>
  );
}
