/** Many deliveries of one client at once, from a list somebody sent. All are saved, or none. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FEE_FROM, FeeFrom } from '@/components/cash/types';
import { toBranch, useFirstBranch } from '@/components/fleet/branch-field';
import { useCanCreateDeliveries, useUsual } from '@/components/shipments/delivery-form';
import { FormPage, FormSection, Input, ListSelect, Option, PageNotFound, SearchSelect, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, todayIn } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { newRow, Row, RowsEditor, toDelivery } from './rows-editor';

export function PastePage() {
  return useCanCreateDeliveries() ? <PasteForm /> : <PageNotFound />;
}

function PasteForm() {
  const s = useSession();
  const router = useRouter();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const usual = useUsual();
  const today = todayIn(s.branding.timezone);
  const branches = s.branches.filter((b) => b.status === 'active' && s.canAt('shipments.manage', b.id));
  const first = useFirstBranch();
  const prices = s.can('private.prices');
  const [rows, setRows] = useState<Row[]>(() => [newRow()]);
  const { f, set, bind, dirty } = useForm({
    customer: null as Option | null, branchId: branches.some((b) => b.id === first) ? first : branches.length === 1 ? branches[0].id : '',
    deliverOn: today, pickup: '', price: '', feeFrom: (s.branding.feeFrom ?? 'paid') as FeeFrom,
  });
  const payers = (Object.keys(FEE_FROM) as FeeFrom[]).filter((k) => k !== 'goods' || rows.every((r) => Number(r.collect) > 0));
  const feeFrom = payers.includes(f.feeFrom) ? f.feeFrom : 'client';
  const choose = async (customer: Option | null) => {
    set({ customer });
    const u = customer && (await usual(customer.id));
    if (u) set({ ...(u.feeFrom && { feeFrom: u.feeFrom }), ...(u.pickup && { pickup: addressLine(u.pickup) }) });
  };
  const save = () => {
    if (!f.customer && rows.some((r) => Number(r.collect) > 0)) return setError('Choose the client first, so Atlas knows whose money is collected.');
    return run(async () => {
      const r = await api<{ count: number }>('/deliveries/many', { method: 'POST', body: {
        branchId: f.branchId, ...(f.customer && { customerId: f.customer.id }), ...(f.deliverOn && { deliverOn: f.deliverOn }), ...(f.pickup.trim() && { pickup: { line1: f.pickup.trim().slice(0, 200) } }), ...(prices && { feeFrom }),
        deliveries: rows.map((x) => ({ ...toDelivery(x), ...(prices && Number(x.charge || f.price) > 0 && { charge: Number(x.charge || f.price) }) })),
      } });
      toast(r.count === 1 ? 'Delivery saved.' : `${r.count} deliveries saved. Choose who carries them next.`);
      router.replace(f.deliverOn && f.deliverOn !== today ? `/today?day=${f.deliverOn}` : '/today');
    });
  };
  return (
    <FormPage back={{ href: '/today', label: 'Today' }} title="Many deliveries" submitLabel={rows.length === 1 ? 'Save delivery' : `Save ${rows.length} deliveries`} onClose={() => router.replace('/today')} onSubmit={save} busy={busy} error={error} dirty={dirty || rows.length > 1 || !!rows[0]?.name}>
      <FormSection title="The same for all of them">
        <div className="grid gap-4 sm:grid-cols-2">
          {s.can('partners.view') && <SearchSelect label="Client" none="No saved client" placeholder="Search name, code or phone" value={f.customer} onChange={choose} url={(q) => `/partners?status=active&q=${q}`} toOption={(p) => ({ id: p.id, label: p.name, note: [p.code, p.phone].filter(Boolean).join(' · ') })} />}
          {branches.length > 1 && <ListSelect label="Branch" required options={branches.map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId })} />}
          <Input label="Deliver on" type="date" {...bind('deliverOn')} />
          <Input label="Pick up from" maxLength={200} {...bind('pickup')} />
          {prices && <Input label={`Price of each (${s.branding.currency})`} type="number" inputMode="decimal" min={0} step="0.01" help="A price on a delivery below counts instead of this one." {...bind('price')} />}
          {prices && <Select label="Who pays it" value={feeFrom} onChange={(e) => set({ feeFrom: e.target.value as FeeFrom })}>{payers.map((k) => <option key={k} value={k}>{FEE_FROM[k]}</option>)}</Select>}
        </div>
      </FormSection>
      <FormSection title="The deliveries"><RowsEditor rows={rows} onChange={setRows} currency={s.branding.currency} priced={prices} collects={prices} most={100} /></FormSection>
    </FormPage>
  );
}
