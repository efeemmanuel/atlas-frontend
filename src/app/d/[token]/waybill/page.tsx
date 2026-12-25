/** /d/<token>/waybill: the driver shows the waybill of the load at a checkpoint, without signing in. */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DriverWaybill } from '@/components/waybills/waybill-pages';

export const metadata: Metadata = { title: 'Waybill', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function DriverWaybillPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-6">
      <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}><DriverWaybill /></Suspense>
    </main>
  );
}
