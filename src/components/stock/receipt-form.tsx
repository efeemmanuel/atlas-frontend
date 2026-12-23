/** Record a delivery, or edit a draft. Saving always leaves a draft; posting happens on the receipt itself. */
'use client';
import { FormPage, FormSection, Input, Option, SearchSelect, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { daysBack, todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { blankLine, incomingBody, IncomingLines } from './incoming-lines';
import { activeSuppliersUrl, locationsUrl, ProductOption, toPlace } from './pickers';
import { FullReceipt } from './receipt-types';

export function ReceiptForm({ receipt: r, products = {}, location, supplier = null, onClose, onSaved }: { receipt?: FullReceipt; products?: Record<string, ProductOption>; location: Option | null; supplier?: Option | null; onClose: () => void; onSaved: (receipt: FullReceipt) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const seesSuppliers = s.moduleOn('suppliers') && s.can('partners.view');
  // The API refuses dates after today in UTC, which can be a day behind the business's own date.
  const latest = [todayIn(s.branding.timezone), daysBack(0)].sort()[0];
  const { f, set, bind, dirty } = useForm({
    location,
    supplier,
    receivedAt: r?.receivedAt ?? latest,
    reference: r?.reference ?? '',
    note: r?.note ?? '',
    lines: r?.lines.map((l) => ({ key: l.lineNumber, product: products[l.productId] ?? null, quantity: String(l.quantity), batchNumber: l.batchNumber ?? '', manufacturedAt: l.manufacturedAt ?? '', expiresAt: l.expiresAt ?? '' })) ?? [blankLine()],
  });

  const save = () =>
    run(async () => {
      const body = {
        locationId: f.location?.id,
        ...(seesSuppliers && { supplierPartnerId: f.supplier?.id ?? null }),
        receivedAt: f.receivedAt,
        reference: text(f.reference),
        note: text(f.note),
        lines: incomingBody(f.lines),
      };
      const saved = await api<FullReceipt>(r ? `/goods-receipts/${r.id}` : '/goods-receipts', { method: r ? 'PATCH' : 'POST', body });
      toast(r ? `${saved.number} saved.` : `${saved.number} created as a draft.`);
      onSaved(saved);
    });

  return (
    <FormPage back={{ href: '/goods-receipts', label: 'Goods receipts' }} title={r ? `Edit ${r.number}` : 'Receive goods'} submitLabel={r ? 'Save' : 'Save draft'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <FormSection title="Delivery" hint="This saves a draft. The stock goes in when you post it on the next page.">
      <SearchSelect label="Location" required placeholder="Where the goods arrived" value={f.location} onChange={(l) => set({ location: l })} url={locationsUrl(s.branchId, true)} toOption={toPlace} />
      {seesSuppliers && <SearchSelect label="Supplier" none="No supplier" placeholder="Search suppliers" value={f.supplier} onChange={(p) => set({ supplier: p })} url={activeSuppliersUrl} toOption={toPlace} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Received on" type="date" required max={latest} {...bind('receivedAt')} />
        <Input label="Reference" maxLength={100} placeholder="Delivery note or invoice" {...bind('reference')} />
      </div>
      </FormSection>
      <IncomingLines lines={f.lines} onChange={(lines) => set({ lines })} />
      <Textarea label="Note" maxLength={1000} {...bind('note')} />
    </FormPage>
  );
}
