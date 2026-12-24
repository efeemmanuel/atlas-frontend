/** One message that was read: check it and save the order, or see what became of it. */
'use client';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CaptureBadge, DiscardButton, SourceLink } from '@/components/captures/parts';
import { OrderCapture, readingOf, readingOfLine } from '@/components/captures/types';
import { usePeople } from '@/components/handovers/people';
import { useCanWriteOrders } from '@/components/orders/access';
import { OrderForm } from '@/components/orders/order-form';
import { Fact, Facts, FormSection, Notice, Panel, RecordPage, TextLink } from '@/components/ui';
import { api } from '@/lib/api';
import { day, when } from '@/lib/format';
import { useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

const BACK = { href: '/ai-orders', label: 'AI orders' };

export default function AiOrderRoute() {
  const s = useSession();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const canWrite = useCanWriteOrders();
  const [c, setCapture] = useState<OrderCapture>();
  const [error, setError] = useState('');
  const load = useCallback(() => api(`/order-captures/${id}`).then(setCapture, (e) => setError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);
  const person = usePeople([c?.createdBy]);

  const d = c?.draft;
  const checking = c?.status === 'review' && !!d && canWrite;
  // Names of what was matched; the form waits for them, because it fills itself in only once.
  const productIds = checking ? d.lines.flatMap((l) => l.productId ?? []) : [];
  const customerId = checking ? d.customer.id : null;
  const products = useRecords<{ id: string; name: string }>('/products', productIds);
  const customers = useRecords<{ id: string; name: string }>('/partners', [customerId]);
  const named = productIds.every((p) => p in products) && (!customerId || customerId in customers);

  if (!c || !d || !checking || !named) {
    const loading = !c || (checking && !named);
    return (
      <RecordPage back={BACK} title={d?.customer.text ?? 'Customer message'} badge={c && <CaptureBadge status={c.status} />} subtitle={c && `Read ${when(c.createdAt, s.branding.timezone)} by ${c.createdBy === s.user.id ? 'you' : person(c.createdBy)}`} error={error} loading={loading} actions={c?.status === 'review' && <DiscardButton path={`/order-captures/${id}`} onDone={load} />}>
        {c?.status === 'review' && <Notice tone="info">Your role can&apos;t create orders, so someone else needs to check and save this one.</Notice>}
        {c?.status === 'unreadable' && <Notice tone="warn">No order could be read from this message. Create the order by hand.</Notice>}
        {c && <Panel title="What the customer sent"><Source c={c} /></Panel>}
        {d && (
          <Panel title="What was read">
            <Facts>
              <Fact label="Customer">{d.customer.text}</Fact>
              <Fact label="Deliver to">{d.deliveryAddress.text}</Fact>
              <Fact label="Deliver by">{d.deliveryDate && day(d.deliveryDate)}</Fact>
              <Fact label="Reference">{d.reference}</Fact>
            </Facts>
            <ul className="mt-4 space-y-1 border-t border-line pt-4 text-sm text-fg">{d.lines.map((l) => <li key={l.lineNumber}>{readingOfLine(l).text}</li>)}</ul>
          </Panel>
        )}
        {c?.orderId && s.moduleOn('orders') && s.can('orders.view') && <p className="text-sm"><TextLink href={`/orders/${c.orderId}`}>Open the order made from it</TextLink></p>}
      </RecordPage>
    );
  }

  const known = (from: Record<string, { name: string } | null>, x: string | null) => (x && from[x] ? { id: x, label: from[x].name } : null);
  const address = d.deliveryAddress;
  return (
    <OrderForm
      key={router.bfcacheId}
      onClose={() => router.replace('/ai-orders')}
      onSaved={(o) => router.replace(`/orders/${o.id}`)}
      start={{
        path: `/order-captures/${id}/save`,
        source: <FormSection title="What the customer sent" hint="Compare it with the fields below. Prices and warehouses usually need filling in."><Source c={c} /></FormSection>,
        actions: <DiscardButton path={`/order-captures/${id}`} onDone={load} />,
        customer: known(customers, customerId),
        customerRead: readingOf(d.customer),
        addressId: address.id ?? '',
        addressRead: { text: address.text, suggestions: [], warnings: address.text && address.status !== 'matched' ? ['Check that the address chosen above is the right one'] : [] },
        contactName: d.contactName ?? '',
        contactPhone: d.contactPhone ?? '',
        to: d.deliveryDate ?? '',
        reference: d.reference ?? '',
        note: d.notes ?? '',
        lines: d.lines.map((l) => ({ key: l.lineNumber, product: known(products, l.productId), from: null, quantity: l.quantity?.toString() ?? '', unitPrice: l.unitPrice?.toString() ?? '', read: readingOfLine(l) })),
      }}
    />
  );
}

function Source({ c }: { c: OrderCapture }) {
  return (
    <div className="space-y-2 text-sm">
      {c.sourceText && <p className="whitespace-pre-wrap break-words rounded-ctl bg-surface-2 p-3 text-fg">{c.sourceText}</p>}
      {c.hadImage && (c.sourceFileId ? <SourceLink fileId={c.sourceFileId} label="Open the screenshot" /> : <p className="text-muted">It came as a screenshot, which wasn&apos;t kept because file storage isn&apos;t set up.</p>)}
    </div>
  );
}
