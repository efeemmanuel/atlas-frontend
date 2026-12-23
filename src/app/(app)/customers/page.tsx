/**
 * Customers: list, search, add and edit, with their billing and delivery addresses.
 * A customer's branch is only a "home" branch for filtering; every branch can sell to them.
 */
'use client';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StatusAction } from '@/components/status-action';
import { Model } from '@/components/three/lazy';
import { Badge, Button, Confirm, DataTable, Dialog, EmptyState, FormDrawer, Input, Notice, PageHeader, Pager, Panel, Select, Skeleton, Switch, Textarea, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { addressLine } from '@/lib/format';
import { text, useDebounced, useForm, useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

const TIERS = { manufacturer: 'Manufacturer', distributor: 'Distributor', wholesaler: 'Wholesaler', retailer: 'Retailer', end_consumer: 'End consumer' };

interface Customer {
  id: string;
  code: string;
  name: string;
  type: 'business' | 'individual';
  isSupplier: boolean;
  tier: keyof typeof TIERS | null;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  taxId: string | null;
  branchId: string | null;
  notes: string | null;
  status: 'active' | 'inactive';
}
interface Address {
  id: string;
  type: 'billing' | 'delivery';
  label: string | null;
  line1: string;
  line2: string | null;
  city: string | null;
  state: string | null;
  contactName: string | null;
  contactPhone: string | null;
  isDefault: boolean;
}

export default function CustomersPage() {
  const s = useSession();
  const [q, setQ] = useState('');
  const [tier, setTier] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<Customer | 'new' | null>(null);
  const list = useList<Customer>('/partners', { role: 'customer', q: useDebounced(q).trim(), tier, status, branchId: s.branchId });

  const branch = s.branches.find((b) => b.id === s.branchId);
  const canAdd = s.can('partners.create');
  const done = () => {
    setOpen(null);
    list.reload();
  };

  return (
    <div>
      <PageHeader title="Customers" subtitle={branch ? `Customers whose home branch is ${branch.name}` : 'The people and businesses you sell to'} actions={canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('new')}>Add customer</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}

      <Panel pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <div className="min-w-56 flex-1"><Input type="search" aria-label="Search customers" placeholder="Search name, code, phone or email" maxLength={100} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="w-44">
            <Select aria-label="Tier" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="">All tiers</option>
              {Object.entries(TIERS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </Select>
          </div>
          <div className="w-36">
            <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Any status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        </div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(c) => c.id}
          onRowClick={setOpen}
          columns={[
            { key: 'name', header: 'Customer', cell: (c) => <><span className="font-medium">{c.name}</span><span className="block text-xs text-muted">{c.code}</span></> },
            { key: 'contact', header: 'Contact', cell: (c) => c.contactPerson ?? '—' },
            { key: 'phone', header: 'Phone', cell: (c) => c.phone ?? '—' },
            { key: 'email', header: 'Email', cell: (c) => c.email ?? '—' },
            { key: 'tier', header: 'Tier', cell: (c) => (c.tier ? TIERS[c.tier] : '—') },
            { key: 'status', header: 'Status', cell: (c) => <Badge status={c.status} /> },
          ]}
          empty={
            q || tier || status ? (
              <EmptyState title="No customers match">Try another search or clear the filters.</EmptyState>
            ) : branch ? (
              <EmptyState title={`No customers with ${branch.name} as home branch`}>Choose “All my branches” at the top to see every customer.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="store" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No customers yet">{canAdd ? 'Add your first customer to start taking orders.' : 'Customers appear here once someone adds them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>

      {open && <CustomerForm key={open === 'new' ? 'new' : open.id} customer={open === 'new' ? null : open} onClose={() => setOpen(null)} onDone={done} />}
    </div>
  );
}

function CustomerForm({ customer: c, onClose, onDone }: { customer: Customer | null; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [duplicate, setDuplicate] = useState(''); // the API's "already used" message
  const readOnly = !!c && !s.can('partners.edit');
  const { f, set, bind, dirty } = useForm({
    name: c?.name ?? '',
    type: c?.type ?? 'business',
    tier: c?.tier ?? '',
    contactPerson: c?.contactPerson ?? '',
    phone: c?.phone ?? '',
    email: c?.email ?? '',
    taxId: c?.taxId ?? '',
    branchId: c ? (c.branchId ?? '') : (s.branches.find((b) => b.id === s.branchId)?.id ?? ''),
    notes: c?.notes ?? '',
    isSupplier: c?.isSupplier ?? false,
    line1: '',
    city: '',
    state: '',
  });

  const save = (confirmDuplicate = false) =>
    run(async () => {
      const body = {
        name: f.name,
        type: f.type,
        tier: text(f.tier),
        contactPerson: text(f.contactPerson),
        phone: text(f.phone),
        email: text(f.email),
        taxId: text(f.taxId),
        branchId: text(f.branchId),
        notes: text(f.notes),
        isSupplier: f.isSupplier,
        ...(!c && { isCustomer: true }),
        ...(!c && f.line1.trim() && { addresses: [{ type: 'delivery', line1: f.line1, city: text(f.city), state: text(f.state) }] }),
        ...(confirmDuplicate && { confirmDuplicate }),
      };
      try {
        await api(c ? `/partners/${c.id}` : '/partners', { method: c ? 'PATCH' : 'POST', body });
      } catch (e) {
        if (e instanceof ApiError && e.code === 'PARTNER_POSSIBLE_DUPLICATE') return setDuplicate(e.message);
        setDuplicate('');
        throw e;
      }
      toast(c ? `${f.name} saved.` : `${f.name} added.`);
      onDone();
    });

  return (
    <>
      <FormDrawer
        title={c ? c.name : 'Add customer'}
        submitLabel={c ? 'Save' : 'Add customer'}
        onClose={onClose}
        onSubmit={() => save()}
        busy={busy}
        error={error}
        dirty={dirty}
        readOnly={readOnly}
        actions={c && !readOnly && <StatusAction path={`/partners/${c.id}`} name={c.name} active={c.status === 'active'} explain="They stay on past records but can't be used on new orders. You can activate them again later." onDone={onDone} />}
        after={c && <Addresses customerId={c.id} readOnly={readOnly} />}
      >
        <Input label="Name" required maxLength={200} {...bind('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Type" {...bind('type')}>
            <option value="business">Business</option>
            <option value="individual">Individual</option>
          </Select>
          <Select label="Tier" {...bind('tier')}>
            <option value="">Not set</option>
            {Object.entries(TIERS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </Select>
          <Input label="Contact person" maxLength={150} {...bind('contactPerson')} />
          <Input label="Phone" type="tel" maxLength={25} {...bind('phone')} />
          <Input label="Email" type="email" {...bind('email')} />
          <Input label="Tax ID" maxLength={50} {...bind('taxId')} />
        </div>
        {s.branches.length > 0 && (
          <Select label="Home branch" help="For filtering only. Every branch can sell to them." {...bind('branchId')}>
            <option value="">None</option>
            {s.branches.filter((b) => b.status === 'active' || b.id === c?.branchId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        )}
        <Textarea label="Notes" maxLength={2000} {...bind('notes')} />
        {(s.moduleOn('suppliers') || c?.isSupplier) && <Switch label="Also a supplier" help="You buy from them too." disabled={readOnly} checked={f.isSupplier} onChange={(on) => set({ isSupplier: on })} />}
        {!c && (
          <>
            <Input label="Delivery address" maxLength={200} help="Orders need one. You can add more after saving." {...bind('line1')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="City" maxLength={100} disabled={!f.line1.trim()} {...bind('city')} />
              <Input label="State" maxLength={100} disabled={!f.line1.trim()} {...bind('state')} />
            </div>
          </>
        )}
      </FormDrawer>
      <Confirm open={!!duplicate} onClose={() => { setDuplicate(''); setError(''); }} onConfirm={() => save(true)} title="Possible duplicate" confirmLabel="Save anyway" busy={busy}>
        {duplicate}
      </Confirm>
    </>
  );
}

/** The customer's addresses. Each change saves by itself. */
function Addresses({ customerId, readOnly }: { customerId: string; readOnly: boolean }) {
  const toast = useToast();
  const [list, setList] = useState<Address[]>();
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [removing, setRemoving] = useState<Address | null>(null);
  const { busy, error, setError, run } = useSave();

  const load = useCallback(
    () => api(`/partners/${customerId}`).then((c) => { setList(c.addresses); setLoadError(''); }, (e) => setLoadError(e.message)),
    [customerId],
  );
  useEffect(() => {
    load();
  }, [load]);

  const remove = () =>
    run(async () => {
      await api(`/partners/${customerId}/addresses/${removing!.id}`, { method: 'DELETE' });
      toast('Address removed.');
      setRemoving(null);
      load();
    });

  return (
    <section className="space-y-3 border-t border-line pt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-fg">Addresses</h3>
        {!readOnly && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setEditing('new')}>Add address</Button>}
      </div>
      {loadError && <Notice>{loadError}</Notice>}
      {!list && !loadError && <Skeleton className="h-16 w-full" />}
      {list?.length === 0 && <p className="text-sm text-muted">No addresses yet. Orders need a delivery address.</p>}
      {list?.map((a) => (
        <div key={a.id} className="flex items-start gap-2 rounded-ctl border border-line p-3 text-sm">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <Badge dot={false} tone={a.type === 'delivery' ? 'brand' : 'neutral'}>{a.type === 'delivery' ? 'Delivery' : 'Billing'}</Badge>
              {a.isDefault && <Badge dot={false}>Default</Badge>}
            </div>
            <p className="text-fg">{addressLine(a)}</p>
            {(a.contactName || a.contactPhone) && <p className="text-xs text-muted">{[a.contactName, a.contactPhone].filter(Boolean).join(' · ')}</p>}
          </div>
          {!readOnly && (
            <>
              <Button size="icon" variant="ghost" aria-label={`Edit address ${a.label ?? a.line1}`} icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(a)} />
              <Button size="icon" variant="ghost" aria-label={`Remove address ${a.label ?? a.line1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => { setError(''); setRemoving(a); }} />
            </>
          )}
        </div>
      ))}
      {editing && <AddressForm customerId={customerId} address={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); load(); }} />}
      <Confirm open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} title="Remove this address?" confirmLabel="Remove" danger busy={busy}>
        <p>{removing && addressLine(removing)}</p>
        <p className="mt-1">Past orders keep their own copy.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </section>
  );
}

function AddressForm({ customerId, address: a, onClose, onDone }: { customerId: string; address: Address | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, set, bind } = useForm({
    type: a?.type ?? 'delivery',
    label: a?.label ?? '',
    line1: a?.line1 ?? '',
    line2: a?.line2 ?? '',
    city: a?.city ?? '',
    state: a?.state ?? '',
    contactName: a?.contactName ?? '',
    contactPhone: a?.contactPhone ?? '',
    isDefault: a?.isDefault ?? false,
  });
  const save = () =>
    run(async () => {
      const body = {
        ...(!a && { type: f.type }), // the type can't change later
        label: text(f.label),
        line1: f.line1,
        line2: text(f.line2),
        city: text(f.city),
        state: text(f.state),
        contactName: text(f.contactName),
        contactPhone: text(f.contactPhone),
        isDefault: f.isDefault,
      };
      await api(`/partners/${customerId}/addresses${a ? `/${a.id}` : ''}`, { method: a ? 'PATCH' : 'POST', body });
      toast(a ? 'Address saved.' : 'Address added.');
      onDone();
    });

  return (
    <Dialog open onClose={onClose} title={a ? 'Edit address' : 'Add address'} width="max-w-lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="address-form" busy={busy}>{a ? 'Save' : 'Add address'}</Button></>}>
      {error && <Notice>{error}</Notice>}
      <form id="address-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Used for" disabled={!!a} {...bind('type')}>
            <option value="delivery">Delivery</option>
            <option value="billing">Billing</option>
          </Select>
          <Input label="Label" maxLength={100} placeholder="e.g. Main shop" {...bind('label')} />
        </div>
        <Input label="Address" required maxLength={200} {...bind('line1')} />
        <Input label="Address line 2" maxLength={200} {...bind('line2')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="City" maxLength={100} {...bind('city')} />
          <Input label="State" maxLength={100} {...bind('state')} />
          <Input label="Contact name" maxLength={150} {...bind('contactName')} />
          <Input label="Contact phone" type="tel" maxLength={25} {...bind('contactPhone')} />
        </div>
        <Switch label="Default address" help={a?.isDefault ? 'To change it, make another address the default.' : 'Used unless another is chosen.'} disabled={a?.isDefault} checked={f.isDefault} onChange={(on) => set({ isDefault: on })} />
      </form>
    </Dialog>
  );
}
