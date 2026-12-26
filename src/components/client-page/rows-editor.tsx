/** Several deliveries on one screen: pasted, typed, or both. Used by the office and by a client on their own page. */
'use client';
import { ClipboardPaste, Plus, Trash2 } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { KnownPlace, placeQuery, PlaceNote, useKnownPlaces } from '@/components/shipments/known-place';
import { Button, Input, Notice, Textarea } from '@/components/ui';
import { readList } from '@/lib/read-list';

type Field = 'name' | 'phone' | 'address' | 'item' | 'quantity' | 'collect' | 'note';
export interface Row {
  key: number; name: string; phone: string; address: string; item: string; quantity: string; collect: string; charge: string; note: string;
  /** From a place Atlas knows. Null: somebody took it off. */
  pin?: Pick<KnownPlace, 'city' | 'state' | 'latitude' | 'longitude'> | null;
  /** What to look at, when an AI read it. */
  check?: Partial<Record<Field, string>>;
}
let last = 0;
export const newRow = (r: Partial<Row> = {}): Row => ({ name: '', phone: '', address: '', item: '', quantity: '1', collect: '', charge: '', note: '', ...r, key: ++last });
const isEmpty = (r: Row) => !(r.name || r.phone || r.address || r.item || r.collect || r.charge || r.note);
/** What the API takes for one row. Nothing said about the goods: a parcel. */
export const toDelivery = (r: Row) => ({
  receiverName: r.name.trim(), ...(r.phone.trim() && { receiverPhone: r.phone.trim() }), items: [{ description: r.item.trim() || 'Parcel', quantity: Number(r.quantity) || 1 }],
  address: { line1: r.address.trim(), ...(r.pin && { latitude: r.pin.latitude, longitude: r.pin.longitude, ...(r.pin.city && { city: r.pin.city }), ...(r.pin.state && { state: r.pin.state }) }) },
  ...(Number(r.collect) > 0 && { collectGoods: Number(r.collect) }), ...(r.note.trim() && { note: r.note.trim() }),
});

export function RowsEditor({ rows, onChange, currency, priced, collects = true, phoneNeeded, most, places, reader }: {
  rows: Row[]; onChange: (rows: Row[] | ((now: Row[]) => Row[])) => void; currency: string;
  /** Look addresses up in what the business knows. Only for people who sign in. */
  places?: boolean;
  /** Another way to read the text than the simple rules here, and what goes with it. */
  reader?: { read: (text: string) => Promise<{ rows: Partial<Row>[]; said: string }>; speak: (add: (text: string) => void) => ReactNode; note?: ReactNode };
  /** The price of each delivery too: only the office sets it. */
  priced?: boolean; collects?: boolean; phoneNeeded?: boolean; most: number;
}) {
  const [text, setText] = useState('');
  const [pasting, setPasting] = useState(!!priced);
  const [said, setSaid] = useState('');
  const [reading, setReading] = useState(false);
  const change = (key: number, c: Partial<Row>) => onChange((now) => now.map((r) => (r.key === key ? { ...r, ...c, check: r.check && Object.fromEntries(Object.entries(r.check).filter(([k]) => !(k in c))) } : r)));
  const type = (r: Row, k: Field) => (e: { target: { value: string } }) => change(r.key, { [k]: e.target.value, ...(k === 'address' && { pin: undefined }) });
  const queryOf = (r: Row) => (places && !r.pin ? placeQuery({ line1: r.address, phone: r.phone }) : null);
  const known = useKnownPlaces(rows.map(queryOf), (q, p) => {
    // The same words, and Atlas is sure: on the map by itself. Everything else waits for a tap.
    if (p.sure) onChange((now) => now.map((r) => (r.pin === undefined && r.address.trim() === q.line1 ? { ...r, pin: p } : r)));
  });
  const noteOf = (r: Row) => known(placeQuery({ line1: r.address, phone: r.phone }));
  const read = async () => {
    setReading(true);
    const { rows: found, said: more } = reader ? await reader.read(text) : { rows: readList(text) as Partial<Row>[], said: '' };
    setReading(false);
    const kept = rows.filter((r) => !isEmpty(r)), room = most - kept.length;
    if (!found.length) return setSaid(`${more} No delivery was found in it.`.trim());
    onChange([...kept, ...found.slice(0, room).map((r) => newRow(collects ? r : { ...r, collect: '' }))]);
    setSaid(`${Math.min(found.length, room)} read. Check each one below before you save.${more && ` ${more}`}${found.length > room ? ` At most ${most} at a time, so the rest was left out.` : ''}`);
    setText('');
  };
  return (
    <div className="space-y-4">
      {pasting ? (
        <div className="space-y-3">
          <Textarea label={reader ? 'Paste a message or a list' : 'Paste the list'} rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Tunde Ade\n0803 111 2222\n4 Admiralty Way, Lekki\nRed shoes\n20,000'} help="From WhatsApp: a blank line between deliveries, or one line each. From Excel: copy the rows." />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" busy={reading} icon={<ClipboardPaste className="h-4 w-4" />} disabled={!text.trim()} onClick={read}>{reader ? 'Read it' : 'Read the list'}</Button>
            {reader?.speak((more) => setText((t) => `${t}${t.trim() ? '\n\n' : ''}${more}`))}
          </div>
          {reader?.note}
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
              <Input label="Who receives it" required maxLength={150} error={r.check?.name} value={r.name} onChange={type(r, 'name')} />
              <Input label="Their phone" type="tel" required={phoneNeeded} maxLength={20} placeholder="0803 123 4567" error={r.check?.phone} value={r.phone} onChange={type(r, 'phone')} />
              <div className="sm:col-span-2"><Input label="Deliver to" required maxLength={200} placeholder="House number, street and area" error={r.check?.address} value={r.address} onChange={type(r, 'address')} />
                {places && <PlaceNote place={noteOf(r)} used={!!r.pin} onLeave={() => change(r.key, { pin: null })} onUse={(p) => change(r.key, { pin: p, ...(p.by === 'receiver' && { address: p.line1 }) })} />}
              </div>
              <div className="flex gap-3">
                <div className="min-w-0 flex-1"><Input label="What it is" maxLength={150} placeholder="Parcel" error={r.check?.item} value={r.item} onChange={type(r, 'item')} /></div>
                <div className="w-24 shrink-0"><Input label="How many" type="number" required min={1} step={1} error={r.check?.quantity} value={r.quantity} onChange={type(r, 'quantity')} /></div>
              </div>
              {collects && <Input label={`Collect for the goods (${currency})`} type="number" inputMode="decimal" min={0} step="0.01" placeholder="Nothing, paid already" error={r.check?.collect} value={r.collect} onChange={type(r, 'collect')} />}
              {priced && <Input label={`Price of the delivery (${currency})`} type="number" inputMode="decimal" min={0} step="0.01" value={r.charge} onChange={(e) => change(r.key, { charge: e.target.value })} />}
              <Input label="Note" maxLength={1000} value={r.note} onChange={type(r, 'note')} />
            </div>
          </li>
        ))}
      </ol>
      {rows.length < most && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => onChange([...rows, newRow()])}>Add another</Button>}
    </div>
  );
}
