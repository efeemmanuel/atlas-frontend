/** What a warehouse already holds on the first day. Asks first: it takes effect at once, and only once per warehouse. */
'use client';
import { useState } from 'react';
import { Confirm, FormPage, Notice, Option, SearchSelect, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { blankLine, incomingBody, IncomingLines } from './incoming-lines';
import { locationsUrl, toPlace } from './pickers';

export function OpeningForm({ location, onClose, onDone }: { location: Option | null; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [asking, setAsking] = useState(false);
  const { f, set, bind, dirty } = useForm({ location, note: '', lines: [blankLine()] });
  const save = () => {
    setAsking(false);
    run(async () => {
      const saved = await api<{ number: string }>('/stock/opening-balances', { method: 'POST', body: { locationId: f.location?.id, note: text(f.note), lines: incomingBody(f.lines) } });
      toast(`${saved.number} saved. The opening stock is in.`);
      onDone();
    });
  };
  return (
    <>
      <FormPage back={{ href: '/stock', label: 'Stock levels' }} title="Opening stock" submitLabel="Save opening stock" onClose={onClose} onSubmit={() => setAsking(true)} busy={busy} error={error} dirty={dirty}>
        <Notice tone="info">What a warehouse already holds when you start using Atlas. It can be entered once per warehouse, so list every product.</Notice>
        <SearchSelect label="Warehouse" required placeholder="Search warehouses" value={f.location} onChange={(l) => set({ location: l })} url={locationsUrl(s.branchId, true)} toOption={toPlace} />
        <IncomingLines lines={f.lines} onChange={(lines) => set({ lines })} />
        <Textarea label="Note" maxLength={1000} {...bind('note')} />
      </FormPage>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={save} title={`Save opening stock for ${f.location?.label}?`} confirmLabel="Save opening stock">
        This can only be done once for this warehouse.
      </Confirm>
    </>
  );
}
