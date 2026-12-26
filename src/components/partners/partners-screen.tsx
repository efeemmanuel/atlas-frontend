/**
 * Clients: whoever sends goods with us and pays for it (the API calls them "partners").
 * List, search, add and edit, with the addresses we pick up from.
 * Their branch is only a "home" branch for filtering; every branch can use them.
 */
'use client';
import { ClientCash } from '@/components/cash/panels';
import { CustomerMoney } from '@/components/invoices/panels';
import { ExportButton } from '@/components/exports/export-button';
import { toBranch } from '@/components/fleet/branch-field';
import { Pencil, Plus, Trash2, Store, UserCheck, Users, UserX } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { RelatedShipments } from '@/components/related-list';
import { StatusAction } from '@/components/status-action';
import { ImportButton } from '@/components/imports/import-button';
import { Avatar, QuickFilters, SavedViews, SearchBox, SortMenu, StatCard, StatStrip, Toolbar, useSummary, useUrlFilters } from '@/components/ui';
import { Badge, Button, Checkbox, Confirm, DataTable, Dialog, EmptyState, Fact, Facts, FormPage, Input, ListSelect, Notice, PageHeader, PageNotFound, Pager, Panel, RecordPage, Select, Skeleton, Switch, Textarea, TextLink, useToast } from '@/components/ui';
import { GoalPin } from '@/components/map/icons';
import type { Place } from '@/components/map/map-view';
import { PlaceField } from '@/components/map/place-field';
import { ClientPageLink } from '@/components/client-page/share-page';
import { AddressSearch } from '@/components/map/address-search';
import { CHANNELS } from '@/components/shipments/customer-updates';
import { useCanCreateDeliveries } from '@/components/shipments/delivery-form';
import { api, ApiError } from '@/lib/api';
import { addressLine, when, words } from '@/lib/format';
import { text, useForm, useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Partner {
  id: string;
  code: string;
  name: string;
  type: 'business' | 'individual';
  contactPerson: string | null;
  updatesBy: 'email' | 'sms' | 'whatsapp' | 'none' | null;
  newsAgreedAt: string | null;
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
  latitude: number | null;
  longitude: number | null;
  line2: string | null;
  city: string | null;
  state: string | null;
  contactName: string | null;
  contactPhone: string | null;
  isDefault: boolean;
}

export function ClientsScreen() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', status: '', sort: 'name', limit: '20' }, 'customers');
  const v = F.values;
  const filters = { q: v.q, status: v.status, sort: v.sort, branchId: s.branchId };
  const list = useList<Partner>('/partners', filters, Number(v.limit) || 20);
  const summary = useSummary<{ byStatus: Record<string, number>; total: number }>('/partners/summary', '', list.rows);

  const branch = s.branches.find((b) => b.id === s.branchId);
  const canAdd = s.can('partners.create');

  return (
    <div>
      <PageHeader title="Clients" subtitle={branch ? `Clients whose home branch is ${branch.name}` : 'Whoever sends goods with you, and pays for it'} actions={<><ImportButton kind="customers" /><ExportButton list="customers" filters={filters} count={list.total} />{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/customers/new')}>Add client</Button>}</>} />
      <StatStrip>
        <StatCard label="All clients" value={summary?.total ?? '—'} hint="Active and inactive" icon={<Users />} />
        <StatCard label="Active" value={summary ? (summary.byStatus.active ?? 0) : '—'} hint="Can be chosen for new deliveries" icon={<UserCheck />} />
        <StatCard label="Inactive" value={summary ? (summary.byStatus.inactive ?? 0) : '—'} hint="Kept for history" icon={<UserX />} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}

      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name, code, phone or email" />}>
          <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'name', label: 'Name A–Z' }, { value: 'newest', label: 'Newest first' }, { value: 'code', label: 'Code' }]} />
          <SavedViews list="customers" values={v} onPick={(vals) => F.set({ ...F.defaults, ...vals })} />
        </Toolbar>
        <QuickFilters
          value={v.status}
          onChange={(status) => F.set({ status })}
          items={[
            { value: '', label: 'All', count: summary?.total },
            { value: 'active', label: 'Active', count: summary ? (summary.byStatus.active ?? 0) : null },
            { value: 'inactive', label: 'Inactive', count: summary ? (summary.byStatus.inactive ?? 0) : null },
          ]}
        />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(c) => c.id}
          rowHref={(c) => `/customers/${c.id}`}
          columns={[
            { key: 'name', header: 'Client', cell: (c) => <span className="flex items-center gap-3"><Avatar name={c.name} /><span><span className="font-medium">{c.name}</span><span className="block text-xs text-muted">{c.code}</span></span></span> },
            { key: 'contact', header: 'Contact', cell: (c) => c.contactPerson ?? '—' },
            { key: 'phone', header: 'Phone', cell: (c) => c.phone ?? '—' },
            { key: 'email', header: 'Email', cell: (c) => c.email ?? '—' },
            { key: 'status', header: 'Status', cell: (c) => <Badge status={c.status} /> },
          ]}
          empty={
            v.q || v.status ? (
              <EmptyState title="No clients match" action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
            ) : branch ? (
              <EmptyState title={`No clients with ${branch.name} as home branch`}>Choose “All my branches” at the top to see every client.</EmptyState>
            ) : (
              <EmptyState icon={<Store />} title="No clients yet">{canAdd ? 'Add the first one: a shop or a seller whose goods you deliver.' : 'Clients appear here once someone adds them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
    </div>
  );
}

/** One client: contact, addresses, their money and their deliveries. */
export function ClientPage({ id }: { id: string }) {
  const s = useSession();
  const router = useRouter();
  const canCreate = useCanCreateDeliveries();
  const [c, setPartner] = useState<Partner>();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const load = useCallback(() => api<Partner>(`/partners/${id}`).then(setPartner, (e) => setError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  if (c && editing) return <PartnerForm partner={c} onClose={() => setEditing(false)} onDone={() => load().then(() => setEditing(false))} />;
  const canEdit = s.can('partners.edit');
  const next = c?.status === 'active' && canCreate;
  return (
    <RecordPage
      back={{ href: '/customers', label: 'Clients' }}
      title={c?.name ?? 'Client'}
      badge={c && <Badge status={c.status}>{words(c.status)}</Badge>}
      subtitle={c && `${c.code} · ${words(c.type)}`}
      error={error}
      loading={!c}
      actions={c && (
        <>
          {s.can('partners.deactivate') && <StatusAction path={`/partners/${c.id}`} name={c.name} active={c.status === 'active'} explain="They stay on past records but can't be chosen for new deliveries. You can activate them again later." onDone={load} />}
          {canEdit && <Button variant={next ? 'secondary' : 'primary'} onClick={() => setEditing(true)}>Edit</Button>}
          {next && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push(`/today/new?${new URLSearchParams({ client: c.id, name: c.name })}`)}>New delivery</Button>}
        </>
      )}
      side={c && <>{c.status === 'active' && <ClientPageLink id={c.id} name={c.name} phone={c.phone} />}<Addresses partnerId={c.id} hint="With one, a pickup is one tap." readOnly={!canEdit} /></>}
    >
      {c && (
        <>
          <CustomerMoney id={c.id} name={c.name} />
          <ClientCash id={c.id} />
          <Panel title="Contact">
            {c.contactPerson || c.phone || c.email || c.taxId || c.notes || c.branchId ? (
              <Facts>
                <Fact label="Contact person">{c.contactPerson}</Fact>
                <Fact label="Delivery updates">{c.updatesBy && (c.updatesBy === 'none' ? 'No messages' : CHANNELS[c.updatesBy])}</Fact>
                <Fact label="News and offers">{c.newsAgreedAt && `Agreed, noted ${when(c.newsAgreedAt, s.branding.timezone)}`}</Fact>
                <Fact label="Phone">{c.phone && <TextLink href={`tel:${c.phone}`}>{c.phone}</TextLink>}</Fact>
                <Fact label="Email">{c.email && <TextLink href={`mailto:${c.email}`}>{c.email}</TextLink>}</Fact>
                <Fact label="Tax ID">{c.taxId}</Fact>
                <Fact label="Home branch">{s.branches.length > 1 && s.branches.find((b) => b.id === c.branchId)?.name}</Fact>
                <Fact label="Notes">{c.notes && <span className="whitespace-pre-line">{c.notes}</span>}</Fact>
              </Facts>
            ) : (
              <p className="text-sm text-muted">No contact details yet.</p>
            )}
          </Panel>
          <RelatedShipments filters={{ customerId: c.id }} />
        </>
      )}
    </RecordPage>
  );
}

export function NewClientPage() {
  const s = useSession();
  const router = useRouter();
  if (!s.can('partners.create')) return <PageNotFound />;
  return <PartnerForm partner={null} onClose={() => router.replace('/customers')} onDone={(id) => router.replace(`/customers/${id}`)} />;
}

function PartnerForm({ partner: c, onClose, onDone }: { partner: Partner | null; onClose: () => void; onDone: (id: string) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [duplicate, setDuplicate] = useState(''); // the API's "already used" message
  const { f, set, bind, dirty } = useForm({
    name: c?.name ?? '',
    type: c?.type ?? 'business',
    contactPerson: c?.contactPerson ?? '',
    phone: c?.phone ?? '',
    email: c?.email ?? '',
    taxId: c?.taxId ?? '',
    updatesBy: c?.updatesBy ?? '',
    newsAgreed: !!c?.newsAgreedAt,
    branchId: c ? (c.branchId ?? '') : (s.branches.find((b) => b.id === s.branchId)?.id ?? ''),
    notes: c?.notes ?? '',
    line1: '',
    city: '',
    state: '',
    place: null as Place | null,
  });

  const save = (confirmDuplicate = false) =>
    run(async () => {
      const body = {
        name: f.name,
        type: f.type,
        contactPerson: text(f.contactPerson),
        phone: text(f.phone),
        email: text(f.email),
        taxId: text(f.taxId),
        updatesBy: f.updatesBy || null,
        newsAgreed: f.newsAgreed,
        branchId: text(f.branchId),
        notes: text(f.notes),
        ...(!c && f.line1.trim() && { addresses: [{ type: 'delivery', line1: f.line1, city: text(f.city), state: text(f.state), ...(f.place && { latitude: f.place.lat, longitude: f.place.lng }) }] }),
        ...(confirmDuplicate && { confirmDuplicate }),
      };
      let saved: Partner;
      try {
        saved = await api<Partner>(c ? `/partners/${c.id}` : '/partners', { method: c ? 'PATCH' : 'POST', body });
      } catch (e) {
        if (e instanceof ApiError && e.code === 'PARTNER_POSSIBLE_DUPLICATE') return setDuplicate(e.message);
        setDuplicate('');
        throw e;
      }
      setDuplicate('');
      toast(c ? `${f.name} saved.` : `${f.name} added.`);
      onDone(saved.id);
    });

  return (
    <>
      <FormPage
        back={{ href: '/customers', label: 'Clients' }}
        title={c ? `Edit ${c.name}` : 'Add client'}
        submitLabel={c ? 'Save' : 'Add client'}
        onClose={onClose}
        onSubmit={() => save()}
        busy={busy}
        error={error}
        dirty={dirty}
      >
        <Input label="Name" required maxLength={200} {...bind('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Type" {...bind('type')}>
            <option value="business">Business</option>
            <option value="individual">Individual</option>
          </Select>
          <Input label="Contact person" maxLength={150} {...bind('contactPerson')} />
          <Input label="Phone" type="tel" maxLength={25} {...bind('phone')} />
          <Input label="Email" type="email" {...bind('email')} />
          <Input label="Tax ID" maxLength={50} {...bind('taxId')} />
          <Select label="Delivery updates by" help="Tells them when it leaves, runs late and arrives." {...bind('updatesBy')}>
            <option value="">Your usual way</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="sms">SMS</option>
            <option value="email">Email</option>
            <option value="none">No messages</option>
          </Select>
        </div>
        <Checkbox label="They agreed to get news and offers by email" help="Tick it only if they said yes. Updates about their own deliveries don't need it." checked={f.newsAgreed} onChange={(e) => set({ newsAgreed: e.target.checked })} />
        {s.branches.length > 1 && (
          <ListSelect label="Home branch" none="None" help="For filtering only. Every branch can use them." options={s.branches.filter((b) => b.status === 'active' || b.id === c?.branchId).map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId })} />
        )}
        <Textarea label="Notes" maxLength={2000} {...bind('notes')} />
        {!c && (
          <>
            <AddressSearch near={f.place} onPick={(x) => set({ line1: x.line1, city: x.city, state: x.state, place: x.place })} />
            <Input label="Where you pick up their goods" maxLength={200} help="You can add more after saving." {...bind('line1')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="City" maxLength={100} disabled={!f.line1.trim()} {...bind('city')} />
              <Input label="State" maxLength={100} disabled={!f.line1.trim()} {...bind('state')} />
            </div>
            {f.line1.trim() && <PlaceField value={f.place} onChange={(place) => set({ place })} pin={<GoalPin />} />}
          </>
        )}
      </FormPage>
      <Confirm open={!!duplicate} onClose={() => { setDuplicate(''); setError(''); }} onConfirm={() => save(true)} title="Possible duplicate" confirmLabel="Save anyway" busy={busy}>
        {duplicate}
      </Confirm>
    </>
  );
}

/** Their addresses. Each change saves by itself. */
function Addresses({ partnerId, hint, readOnly }: { partnerId: string; hint: string; readOnly: boolean }) {
  const toast = useToast();
  const [list, setList] = useState<Address[]>();
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [removing, setRemoving] = useState<Address | null>(null);
  const { busy, error, setError, run } = useSave();

  const load = useCallback(
    () => api(`/partners/${partnerId}`).then((c) => { setList(c.addresses); setLoadError(''); }, (e) => setLoadError(e.message)),
    [partnerId],
  );
  useEffect(() => {
    load();
  }, [load]);

  const remove = () =>
    run(async () => {
      await api(`/partners/${partnerId}/addresses/${removing!.id}`, { method: 'DELETE' });
      toast('Address removed.');
      setRemoving(null);
      load();
    });

  return (
    <Panel title="Addresses" action={!readOnly && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setEditing('new')}>Add address</Button>}>
      <div className="space-y-3">
      {loadError && <Notice>{loadError}</Notice>}
      {!list && !loadError && <Skeleton className="h-16 w-full" />}
      {list?.length === 0 && <p className="text-sm text-muted">No addresses yet. {hint}</p>}
      {list?.map((a) => (
        <div key={a.id} className="flex items-start gap-2 rounded-ctl border border-line p-3 text-sm">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <Badge dot={false} tone={a.type === 'delivery' ? 'brand' : 'neutral'}>{a.type === 'delivery' ? 'Pickup or delivery' : 'Billing'}</Badge>
              {a.isDefault && <Badge dot={false}>Default</Badge>}
            </div>
            <p className="text-fg">{addressLine(a)}</p>
            {a.type === 'delivery' && a.latitude == null && <p className="text-xs text-warn">Not on the map yet, so arrival times can&apos;t be worked out for it.</p>}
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
      {editing && <AddressForm partnerId={partnerId} address={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); load(); }} />}
      <Confirm open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} title="Remove this address?" confirmLabel="Remove" danger busy={busy}>
        <p>{removing && addressLine(removing)}</p>
        <p className="mt-1">Past deliveries keep their own copy.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      </div>
    </Panel>
  );
}

function AddressForm({ partnerId, address: a, onClose, onDone }: { partnerId: string; address: Address | null; onClose: () => void; onDone: () => void }) {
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
    place: a?.latitude != null && a.longitude != null ? { lat: a.latitude, lng: a.longitude } : (null as Place | null),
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
        latitude: f.place?.lat ?? null,
        longitude: f.place?.lng ?? null,
      };
      await api(`/partners/${partnerId}/addresses${a ? `/${a.id}` : ''}`, { method: a ? 'PATCH' : 'POST', body });
      toast(a ? 'Address saved.' : 'Address added.');
      onDone();
    });

  return (
    <Dialog open onClose={onClose} title={a ? 'Edit address' : 'Add address'} width="max-w-lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="address-form" busy={busy}>{a ? 'Save' : 'Add address'}</Button></>}>
      {error && <Notice>{error}</Notice>}
      <form id="address-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Used for" disabled={!!a} {...bind('type')}>
            <option value="delivery">Pickup or delivery</option>
            <option value="billing">Billing</option>
          </Select>
          <Input label="Label" maxLength={100} placeholder="e.g. Main shop" {...bind('label')} />
        </div>
        <AddressSearch near={f.place} onPick={(x) => set({ line1: x.line1, city: x.city, state: x.state, place: x.place })} />
        <Input label="Address" required maxLength={200} {...bind('line1')} />
        <Input label="Address line 2" maxLength={200} {...bind('line2')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="City" maxLength={100} {...bind('city')} />
          <Input label="State" maxLength={100} {...bind('state')} />
        </div>
        <PlaceField value={f.place} onChange={(place) => set({ place })} pin={<GoalPin />} />
        <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
          <Input label="Contact name" maxLength={150} help="Who is there" {...bind('contactName')} />
          <Input label="Contact phone" type="tel" maxLength={25} {...bind('contactPhone')} />
        </div>
        <Switch label="Default address" help={a?.isDefault ? 'To change it, make another address the default.' : 'Used unless another is chosen.'} disabled={a?.isDefault} checked={f.isDefault} onChange={(on) => set({ isDefault: on })} />
      </form>
    </Dialog>
  );
}
