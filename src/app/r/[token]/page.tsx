/** /r/<token>: a customer follows a plan the business shared, without signing in. */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FollowPage } from '@/components/processes/follow-page';

// The address itself is the key: keep it out of search engines and out of referrers.
export const metadata: Metadata = { title: 'Progress', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function CustomerFollowPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-6">
      <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}>
        <FollowPage />
      </Suspense>
    </main>
  );
}
