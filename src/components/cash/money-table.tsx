/** The deliveries behind an amount: what was collected, what the business keeps, and what is the client's. */
import { ClientLink } from '@/components/record-links';
import { Column, DataTable } from '@/components/ui';
import { exactMoney } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Collection } from './types';

const cash = (n: number | null, c: Collection) => <span className="tabular-nums">{n === null ? 'Hidden' : exactMoney(n, c.currency)}</span>;
export function MoneyTable({ rows, client }: { rows: Collection[]; /** Whose it is, when that differs per row. */ client?: boolean }) {
  const { clients } = useSession().branding.switches;
  return (
    <DataTable<Collection>
      rows={rows} rowKey={(c) => c.id} rowHref={(c) => `/shipments/${c.shipmentId}`}
      columns={[
        { key: 'shipment', header: 'Delivery', cell: (c) => <><span className="font-medium">{c.shipment}</span><span className="block text-xs text-muted">{c.receiver}</span>{c.note && <span className="block text-xs text-warn">{c.note}</span>}</> },
        ...(client && clients ? [{ key: 'client', header: 'Belongs to', cell: (c: Collection) => (c.client ? <ClientLink id={c.customerPartnerId}>{c.client}</ClientLink> : 'You') }] : []),
        { key: 'got', header: 'Collected', align: 'right', cell: (c) => <>{cash(c.collected, c)}{c.collected !== null && c.expected !== null && c.collected < c.expected && <span className="block text-xs text-muted">of {exactMoney(c.expected, c.currency)}</span>}</> },
        ...(clients ? [
          { key: 'fee', header: 'You keep', align: 'right', cell: (c) => cash(c.feeKept, c) },
          { key: 'for', header: 'For the client', align: 'right', cell: (c) => cash(c.forClient, c) },
        ] as Column<Collection>[] : []),
      ]}
      empty={<p className="p-5 text-sm text-muted">No deliveries.</p>}
    />
  );
}
