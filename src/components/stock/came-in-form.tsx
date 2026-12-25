/** Goods came in: straight into stock, for a business that keeps no processes and no separate receipts. */
'use client';
import { FormPage, FormSection, Input, Option, SearchSelect, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { daysBack, todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { blankLine, incomingBody, IncomingLines } from './incoming-lines';
import { activeSuppliersUrl, locationsUrl, toPlace } from './pickers';

export function CameInForm({ location, onClose, onDone }: { location: Option | null; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const suppliers = s.moduleOn('suppliers') && s.can('partners.view');
  // The API refuses dates after today in UTC, which can be a day behind the business's own date.
  const latest = [todayIn(s.branding.timezone), daysBack(0)].sort()[0];
  const { f, set, bind, dirty } = useForm({ location, supplier: null as Option | null, receivedAt: latest, note: '', lines: [blankLine()] });
  const save = () => run(async () => {
    await api('/stock/came-in', { method: 'POST', body: { locationId: f.location?.id, ...(f.supplier && { supplierPartnerId: f.supplier.id }), receivedAt: f.receivedAt, note: text(f.note) ?? undefined, lines: incomingBody(f.lines) } });
    toast('The goods are in your stock.');
    onDone();
  });
  return (
    <FormPage back={{ href: '/stock', label: 'Stock levels' }} title="Goods came in" submitLabel="Put into stock" onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <FormSection title="Where and when">
        <SearchSelect label="Warehouse" required placeholder="Where the goods are now" value={f.location} onChange={(l) => set({ location: l })} url={locationsUrl(s.branchId, true)} toOption={toPlace} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Came in on" type="date" required max={latest} {...bind('receivedAt')} />
          {suppliers && <SearchSelect label="Supplier" none="No supplier" placeholder="Search suppliers" value={f.supplier} onChange={(p) => set({ supplier: p })} url={activeSuppliersUrl} toOption={toPlace} />}
        </div>
      </FormSection>
      <IncomingLines lines={f.lines} onChange={(lines) => set({ lines })} />
      <Textarea label="Note" rows={2} maxLength={1000} {...bind('note')} />
    </FormPage>
  );
}
