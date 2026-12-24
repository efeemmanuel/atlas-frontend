/** Invoices and the payments for them are one place with two tabs. */
'use client';
import { useRouter } from 'next/navigation';
import { Tabs } from '@/components/ui';

export function InvoiceTabs({ at }: { at: 'invoices' | 'payments' }) {
  const router = useRouter();
  return <div className="mb-4"><Tabs value={at} onChange={(to) => router.push(to === 'payments' ? '/invoices/payments' : '/invoices')} items={[{ value: 'invoices', label: 'Invoices' }, { value: 'payments', label: 'Payments' }]} /></div>;
}
