/** /i/<token>: a customer sees their invoice, and later the receipt, without signing in. */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CustomerInvoicePage } from '@/components/invoices/invoice-page';

// The address itself is the key: keep it out of search engines and out of referrers.
export const metadata: Metadata = { title: 'Invoice', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function InvoiceForCustomerPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-4 py-6">
      <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}>
        <CustomerInvoicePage />
      </Suspense>
    </main>
  );
}
