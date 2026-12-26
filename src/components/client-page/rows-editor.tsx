/** Several deliveries on one screen: pasted, typed, or both. Used by the office and by a client on their own page. */
'use client';
import { ClipboardPaste, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Input, Notice, Textarea } from '@/components/ui';
import { readList } from '@/lib/read-list';

export interface Row { key: number; name: string; phone: string; address: string; item: string; collect: string; charge: string; note: string }
let last = 0;
export const newRow = (r: Partial<Row> = {}): Row => ({ name: '', phone: '', address: '', item: '', collect: '', charge: '', note: '', ...r, key: ++last });
const isEmpty = (r: Row) => !(r.name || r.phone || r.address || r.item || r.collect || r.charge || r.note);
/** What the API takes for one row. Nothing said about the goods: a parcel. */
export const toDelivery = (r: Row) => ({
  receiverName: r.name.trim(), ...(r.phone.trim() && { receiverPhone: r.phone.trim() }), address: { line1: r.address.trim() }, items: [{ description: r.item.trim() || 'Parcel', quantity: 1 }],
  ...(Number(r.collect) > 0 && { collectGoods: Number(r.collect) }), ...(r.note.trim() && { note: r.note.trim() }),
});

export function RowsEditor({ rows, onChange, currency, priced, collects = true, phoneNeeded, most }: {
  rows: Row[]; onChange: (rows: Row[]) => void; currency: string;
  /** The price of each delivery too: only the office sets it. */
  priced?: boolean; collects?: boolean; phoneNeeded?: boolean; most: number;
}) {
  const [text, setText] = useState('');
  const [pasting, setPasting] = useState(!!priced);
  const [said, setSaid] = useState('');
  const change = (key: number, c: Partial<Row>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...c } : r)));
  const read = () => {
    const found = readList(text), kept = rows.filter((r) => !isEmpty(r)), room = most - kept.length;
    if (!found.length) return setSaid('Nothing to read yet. Paste the list first.');
    onChange([...kept, ...found.slice(0, room).map((r) => newRow(collects ? r : { ...r, collect: '' }))]);
    setSaid(`${Math.min(found.length, room)} read. Check each one below: Atlas can mistake a name for an address.${found.length > room ? ` At most ${most} at a time, so the rest was left out.` : ''}`);
    setText('');
  };
  return (
    <div className="space-y-4">
      {pasting ? (
        <div className="space-y-3">
          <Textarea label="Paste the list" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Tunde Ade\n0803 111 2222\n4 Admiralty Way, Lekki\nRed shoes\n20,000'} help="From WhatsApp: a blank line between deliveries, or one line each. From Excel: copy the rows." />
          <Button variant="secondary" icon={<ClipboardPaste className="h-4 w-4" />} disabled={!text.trim()} onClick={read}>Read the list</Button>
        </div>
      ) : (
        <Button size="sm" variant="secondary" icon={<ClipboardPaste className="h-3.5 w-3.5" />} onClick={() => setPasting(true)}>Paste a list</Button>
      )}
      {said && <div aria-live="polite"><Notice tone="info">{said}</Notice></div>}
      <ol className="space-y-3">
        {rows.map((r, n) => (
          <li key={r.key} className="rounded-panel border border-line p-4" aria-label={`Delivery ${n + 1}`}>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-fg">Delivery {n + 1}</span>
              {rows.length > 1 && <Button size="icon" variant="ghost" aria-label={`Remove delivery ${n + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => onChange(rows.filter((x) => x.key !== r.key))} />}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Who receives it" required maxLength={150} value={r.name} onChange={(e) => change(r.key, { name: e.target.value })} />
              <Input label="Their phone" type="tel" required={phoneNeeded} maxLength={20} placeholder="0803 123 4567" value={r.phone} onChange={(e) => change(r.key, { phone: e.target.value })} />
              <div className="sm:col-span-2"><Input label="Deliver to" required maxLength={200} placeholder="House number, street and area" value={r.address} onChange={(e) => change(r.key, { address: e.target.value })} /></div>
              <Input label="What it is" maxLength={150} placeholder="Parcel" value={r.item} onChange={(e) => change(r.key, { item: e.target.value })} />
              {collects && <Input label={`Collect for the goods (${currency})`} type="number" inputMode="decimal" min={0} step="0.01" placeholder="Nothing, paid already" value={r.collect} onChange={(e) => change(r.key, { collect: e.target.value })} />}
              {priced && <Input label={`Price of the delivery (${currency})`} type="number" inputMode="decimal" min={0} step="0.01" value={r.charge} onChange={(e) => change(r.key, { charge: e.target.value })} />}
              <Input label="Note" maxLength={1000} value={r.note} onChange={(e) => change(r.key, { note: e.target.value })} />
            </div>
          </li>
        ))}
      </ol>
      {rows.length < most && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => onChange([...rows, newRow()])}>Add another</Button>}
    </div>
  );
}
