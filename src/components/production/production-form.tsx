/** Record what was made. It goes into stock at once, or after a second person's count where the business wants one. */
'use client';
import { useState } from 'react';
import { FullHandover } from '@/components/handovers/types';
import { blankLine, incomingBody, IncomingFields, IncomingLine } from '@/components/stock/incoming-lines';
import { activeProductsUrl, locationsUrl, toPlace, toProduct } from '@/components/stock/pickers';
import { Confirm, FormPage, FormSection, Input, Notice, Option, SearchSelect, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { daysBack, num, todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Materials, materialsBody, Typed, useNeeds } from './materials';
import { Production } from './types';

export function ProductionForm({ location, start, onClose, onSaved }: { location: Option | null; start?: IncomingLine; onClose: () => void; onSaved: (page: string, made: { type: 'production' | 'handover'; id: string }) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [asking, setAsking] = useState(false);
  const checked = s.branding.checks.production;
  // The API refuses dates after today in UTC, which can be a day behind the business's own date.
  const latest = [todayIn(s.branding.timezone), daysBack(0)].sort()[0];
  const { f, set, bind, dirty } = useForm({ from: null as Option | null, typed: {} as Typed, location, line: start ?? blankLine(), producedAt: latest, shift: '', productionLine: '', note: '' });
  const source = f.from ?? f.location;
  const { needs, error: needsError, fresh } = useNeeds(f.line.product?.id, f.line.quantity, source?.id);
  const takes = needs?.recipe ? needs : undefined;

  const save = () => {
    setAsking(false);
    run(async () => {
      const production = { ...incomingBody([f.line])[0], locationId: f.location?.id, producedAt: f.producedAt, shift: text(f.shift), productionLine: text(f.productionLine), note: text(f.note), ...(takes && { materials: materialsBody(takes, f.typed), materialsLocationId: source?.id }) };
      if (checked) {
        const h = await api<FullHandover>('/handovers', { method: 'POST', body: { stage: 'production', production, lines: [{ key: 'main', quantity: production.quantity }] } });
        toast(`${h.number} started. ${s.branding.counting.pick ? 'Atlas has picked somebody to check it.' : 'Now someone else must count.'}`);
        onSaved(`/handovers/${h.id}`, { type: 'handover', id: h.id });
        return;
      }
      const r = await api<Production>('/production-receipts', { method: 'POST', body: production });
      toast(`${r.number} recorded. The goods are in stock.`);
      onSaved(`/production/${r.id}`, { type: 'production', id: r.id });
    });
  };

  return (
    <>
      <FormPage back={{ href: '/production', label: 'Production' }} title="Record production" submitLabel={checked ? 'Save my count' : 'Record production'} onClose={onClose} onSubmit={() => { if (fresh) { if (checked) save(); else setAsking(true); } }} busy={busy} error={error} dirty={dirty}>
        {checked && <Notice tone="info">This needs two people. Your quantity is the first count; the goods go into stock when someone else counts the same.</Notice>}
        <FormSection title="What was made">
          <SearchSelect label="Product" required placeholder="Search name, SKU or barcode" value={f.line.product} onChange={(product) => set({ line: { ...f.line, product }, typed: {} })} url={activeProductsUrl} toOption={toProduct} />
          <IncomingFields line={f.line} onChange={(c) => set({ line: { ...f.line, ...c } })} />
        </FormSection>
        <FormSection title="Where and when">
          <SearchSelect label="Warehouse" required placeholder="Where the goods are kept" value={f.location} onChange={(l) => set({ location: l })} url={locationsUrl(s.branchId, true)} toOption={toPlace} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Produced on" type="date" required max={latest} {...bind('producedAt')} />
            <Input label="Shift" maxLength={50} placeholder="Night" {...bind('shift')} />
            <Input label="Production line" maxLength={50} placeholder="Line 2" {...bind('productionLine')} />
          </div>
        </FormSection>
        {f.line.product && <Materials needs={needs} error={needsError} made={Number(f.line.quantity) > 0} typed={f.typed} onChange={(typed) => set({ typed })} />}
        {takes && <SearchSelect label="Materials taken from" none="The same warehouse" placeholder="Search warehouses" value={f.from} onChange={(from) => set({ from })} url={locationsUrl(s.branchId, true)} toOption={toPlace} />}
        <Textarea label="Note" maxLength={1000} {...bind('note')} />
      </FormPage>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={save} title={`Add ${num(Number(f.line.quantity))} ${f.line.product?.unitCode} of ${f.line.product?.label} to stock?`} confirmLabel="Record production">
        It goes into stock at {f.location?.label} straight away{takes && `, and its materials leave ${source?.label}`}. It can&apos;t be edited. To correct a mistake, void it and record it again.
      </Confirm>
    </>
  );
}
