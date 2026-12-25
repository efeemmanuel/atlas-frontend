/**
 * Customers and suppliers share one screen: the API keeps both as "partners", and one can be both.
 * List, search, add and edit, with billing and delivery addresses.
 * Their branch is only a "home" branch for filtering; every branch can use them.
 */
'use client';
import { ClientCash } from '@/components/cash/panels';
import { HirePanel } from '@/components/hires/panels';
import { CustomerMoney } from '@/components/invoices/panels';
import { ExportButton } from '@/components/exports/export-button';
import { toBranch } from '@/components/fleet/branch-field';
import { Layers, Pencil, Plus, Trash2, UserCheck, Users, UserX } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { PhoneChanges } from './phone-changes';
import { useCanWriteOrders } from '@/components/orders/access';
import type { Order } from '@/components/orders/types';
import { RelatedList } from '@/components/related-list';
import { StatusAction } from '@/components/status-action';
import { useCanWriteReceipts } from '@/components/stock/pickers';
import type { Receipt } from '@/components/stock/receipt-types';
import { Model } from '@/components/three/lazy';
import { ImportButton } from '@/components/imports/import-button';
import { ActiveFilters, Avatar, ChoiceChips, FilterButton, FilterDrawer, FilterSection, QuickFilters, SavedViews, SearchBox, SortMenu, StatCard, StatStrip, Toolbar, useSummary, useUrlFilters } from '@/components/ui';
import { Badge, Button, Checkbox, Confirm, DataTable, Dialog, EmptyState, Fact, Facts, FormPage, Input, ListSelect, Notice, PageHeader, PageNotFound, Pager, Panel, RecordPage, Select, Skeleton, Switch, Textarea, TextLink, useToast } from '@/components/ui';
import { GoalPin } from '@/components/map/icons';
import type { Place } from '@/components/map/map-view';
import { PlaceField } from '@/components/map/place-field';
import { AddressSearch } from '@/components/map/address-search';
import { CHANNELS } from '@/components/shipments/customer-updates';
import { api, ApiError } from '@/lib/api';
import { addressLine, day, exactMoney, when, words } from '@/lib/format';
import { text, useForm, useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

const TIERS = { manufacturer: 'Manufacturer', distributor: 'Distributor', wholesaler: 'Wholesaler', retailer: 'Retailer', end_consumer: 'End consumer' };

const KINDS = {
  customer: { one: 'customer', many: 'customers', title: 'Customers', about: 'The people and businesses you sell to', start: 'Add your first customer to start taking orders.', art: 'store' },
  supplier: { one: 'supplier', many: 'suppliers', title: 'Suppliers', about: 'The people and businesses you buy from', start: 'Add your first supplier to record who goods come from.', art: 'van' },
} as const;
type Kind = keyof typeof KINDS;

interface Partner {
  id: string;
  code: string;
  name: string;
  type: 'business' | 'individual';
  isCustomer: boolean;
  isSupplier: boolean;
  tier: keyof typeof TIERS | null;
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

export function PartnersScreen({ kind }: { kind: Kind }) {
  const k = KINDS[kind];
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', status: '', tier: '', sort: 'name', limit: '20' }, k.many);
  const v = F.values;
  const [panel, setPanel] = useState(false);
  const filters = { q: v.q, tier: v.tier, status: v.status, sort: v.sort, branchId: s.branchId };
  const list = useList<Partner>('/partners', { role: kind, ...filters }, Number(v.limit) || 20);
  const summary = useSummary<{ byStatus: Record<string, number>; total: number; byTier: Record<string, number> }>(`/partners/summary?role=${kind}`, '', list.rows);

  const branch = s.branches.find((b) => b.id === s.branchId);
  const canAdd = s.can('partners.create');
  const tierName = (t: string) => TIERS[t as keyof typeof TIERS] ?? 'No tier';
  const tags = v.tier ? [{ key: 'tier', label: `Tier: ${tierName(v.tier)}`, onRemove: () => F.set({ tier: '' }) }] : [];
  const topTier = summary && Object.entries(summary.byTier).filter(([t]) => t !== 'null').sort((x, y) => y[1] - x[1])[0];

  return (
    <div>
      <PageHeader title={k.title} subtitle={branch ? `${k.title} whose home branch is ${branch.name}` : k.about} actions={<><ImportButton kind={k.many} /><ExportButton list={k.many} filters={filters} count={list.total} />{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push(`/${k.many}/new`)}>Add {k.one}</Button>}</>} />
      <StatStrip>
        <StatCard label={`All ${k.many}`} value={summary?.total ?? '—'} hint="Active and inactive" icon={<Users />} />
        <StatCard label="Active" value={summary ? (summary.byStatus.active ?? 0) : '—'} hint={`Can be used on new ${kind === 'customer' ? 'orders' : 'receipts'}`} icon={<UserCheck />} />
        <StatCard label="Inactive" value={summary ? (summary.byStatus.inactive ?? 0) : '—'} hint="Kept for history" icon={<UserX />} />
        <StatCard label="Largest tier" value={topTier ? tierName(topTier[0]) : '—'} hint={topTier ? `${topTier[1]} active` : 'No tiers set'} icon={<Layers />} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}

      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name, code, phone or email" />}>
          <FilterButton count={tags.length} onClick={() => setPanel(true)} />
          <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'name', label: 'Name A–Z' }, { value: 'newest', label: 'Newest first' }, { value: 'code', label: 'Code' }]} />
          <SavedViews list={k.many} values={v} onPick={(vals) => F.set({ ...F.defaults, ...vals })} />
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
        <ActiveFilters items={tags} onClear={() => F.reset(['sort', 'limit', 'status'])} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(c) => c.id}
          rowHref={(c) => `/${k.many}/${c.id}`}
          columns={[
            { key: 'name', header: words(k.one), cell: (c) => <span className="flex items-center gap-3"><Avatar name={c.name} /><span><span className="font-medium">{c.name}</span><span className="block text-xs text-muted">{c.code}</span></span></span> },
            { key: 'contact', header: 'Contact', cell: (c) => c.contactPerson ?? '—' },
            { key: 'phone', header: 'Phone', cell: (c) => c.phone ?? '—' },
            { key: 'email', header: 'Email', cell: (c) => c.email ?? '—' },
            { key: 'tier', header: 'Tier', cell: (c) => (c.tier ? TIERS[c.tier] : '—') },
            { key: 'status', header: 'Status', cell: (c) => <Badge status={c.status} /> },
          ]}
          empty={
            v.q || v.tier || v.status ? (
              <EmptyState title={`No ${k.many} match`} action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
            ) : branch ? (
              <EmptyState title={`No ${k.many} with ${branch.name} as home branch`}>Choose “All my branches” at the top to see every {k.one}.</EmptyState>
            ) : (
              <EmptyState art={<Model kind={k.art} show3d={s.branding.show3d} motion={s.motion} size={120} />} title={`No ${k.many} yet`}>{canAdd ? k.start : `${k.title} appear here once someone adds them.`}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow={k.title} values={v} defaults={F.defaults} onApply={(d) => F.set(d)}>
        {(d, set) => (
          <>
            <FilterSection title="Status">
              <ChoiceChips label="Status" value={d.status} onChange={(status) => set({ status })} items={[{ value: '', label: 'Any status' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
            </FilterSection>
            <FilterSection title="Tier" hint="Where they sit in the supply chain.">
              <ChoiceChips label="Tier" value={d.tier} onChange={(tier) => set({ tier })} items={[{ value: '', label: 'Any tier' }, ...Object.entries(TIERS).map(([t, label]) => ({ value: t, label: `${label}${summary?.byTier[t] ? ` · ${summary.byTier[t]}` : ''}` }))]} />
            </FilterSection>
          </>
        )}
      </FilterDrawer>
    </div>
  );
}

/** One customer or supplier on its own page: contact, addresses, and its orders or deliveries. */
export function PartnerPage({ kind, id }: { kind: Kind; id: string }) {
  const k = KINDS[kind];
  const s = useSession();
  const router = useRouter();
  const canOrder = useCanWriteOrders();
  const canReceive = useCanWriteReceipts();
  const [c, setPartner] = useState<Partner>();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const load = useCallback(() => api<Partner>(`/partners/${id}`).then(setPartner, (e) => setError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  if (c && editing) return <PartnerForm kind={kind} partner={c} onClose={() => setEditing(false)} onDone={() => load().then(() => setEditing(false))} />;
  const canEdit = s.can('partners.edit');
  // The most likely next step: sell to a customer, or receive from a supplier.
  const next =
    c?.status !== 'active' ? null
    : kind === 'customer' ? s.moduleOn('orders') && canOrder && { label: 'New order', href: `/orders/new?${new URLSearchParams({ customer: c.id, name: c.name })}` }
    : s.moduleOn('stock_records') && canReceive && { label: 'Receive goods', href: `/goods-receipts/new?${new URLSearchParams({ supplier: c.id, supplierName: c.name })}` };
  return (
    <RecordPage
      back={{ href: `/${k.many}`, label: k.title }}
      title={c?.name ?? words(k.one)}
      badge={c && <Badge status={c.status}>{words(c.status)}</Badge>}
      subtitle={c && [c.code, words(c.type), c.tier && TIERS[c.tier], c.isCustomer && c.isSupplier && 'Customer and supplier'].filter(Boolean).join(' · ')}
      error={error}
      loading={!c}
      actions={c && (
        <>
          {s.can('partners.deactivate') && <StatusAction path={`/partners/${c.id}`} name={c.name} active={c.status === 'active'} explain="They stay on past records but can't be used on new records. You can activate them again later." onDone={load} />}
          {canEdit && <Button variant={next ? 'secondary' : 'primary'} onClick={() => setEditing(true)}>Edit</Button>}
          {next && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push(next.href)}>{next.label}</Button>}
        </>
      )}
      side={c && <Addresses partnerId={c.id} hint={kind === 'customer' ? 'Orders need a delivery address.' : ''} readOnly={!canEdit} />}
    >
      {c && (
        <>
          {c.isCustomer && <CustomerMoney id={c.id} name={c.name} />}
          {c.isCustomer && <ClientCash id={c.id} />}
          {c.isCustomer && s.moduleOn('hires') && <HirePanel by="customer" id={c.id} name={c.name} empty="No vehicle given to them." stopped={c.status !== 'active'} />}
          {c.isCustomer && <PhoneChanges key={c.phone} partnerId={c.id} name={c.name} />}
          <Panel title="Contact">
            {c.contactPerson || c.phone || c.email || c.taxId || c.notes || c.branchId ? (
              <Facts>
                <Fact label="Contact person">{c.contactPerson}</Fact>
                <Fact label="Delivery updates">{c.updatesBy && (c.updatesBy === 'none' ? 'No messages' : CHANNELS[c.updatesBy])}</Fact>
                <Fact label="News and offers">{c.isCustomer && c.newsAgreedAt && `Agreed, noted ${when(c.newsAgreedAt, s.branding.timezone)}`}</Fact>
                <Fact label="Phone">{c.phone && <TextLink href={`tel:${c.phone}`}>{c.phone}</TextLink>}</Fact>
                <Fact label="Email">{c.email && <TextLink href={`mailto:${c.email}`}>{c.email}</TextLink>}</Fact>
                <Fact label="Tax ID">{c.taxId}</Fact>
                <Fact label="Home branch">{s.moduleOn('branches') && s.branches.find((b) => b.id === c.branchId)?.name}</Fact>
                <Fact label="Notes">{c.notes && <span className="whitespace-pre-line">{c.notes}</span>}</Fact>
              </Facts>
            ) : (
              <p className="text-sm text-muted">No contact details yet.</p>
            )}
          </Panel>
          {c.isCustomer && s.moduleOn('orders') && s.can('orders.view') && (
            <RelatedList<Order>
              title="Orders"
              path="/orders"
              filters={{ customerId: c.id }}
              empty="No orders yet."
              row={(o) => ({ href: `/orders/${o.id}`, title: o.number, note: day(o.orderDate), badge: <Badge status={o.status}>{words(o.status)}</Badge>, value: exactMoney(o.total, o.currency) })}
            />
          )}
          {c.isSupplier && s.moduleOn('stock_records') && s.can('inventory.view') && (
            <RelatedList<Receipt>
              title="Goods received"
              path="/goods-receipts"
              filters={{ supplierPartnerId: c.id }}
              empty="Nothing received from them yet."
              row={(r) => ({ href: `/goods-receipts/${r.id}`, title: r.number, note: day(r.receivedAt), badge: <Badge status={r.status}>{words(r.status)}</Badge> })}
            />
          )}
        </>
      )}
    </RecordPage>
  );
}

export function NewPartnerPage({ kind }: { kind: Kind }) {
  const s = useSession();
  const router = useRouter();
  const list = `/${KINDS[kind].many}`;
  if (!s.can('partners.create')) return <PageNotFound />;
  return <PartnerForm kind={kind} partner={null} onClose={() => router.replace(list)} onDone={(id) => router.replace(`${list}/${id}`)} />;
}

function PartnerForm({ kind, partner: c, onClose, onDone }: { kind: Kind; partner: Partner | null; onClose: () => void; onDone: (id: string) => void }) {
  const s = useSession();
  const k = KINDS[kind];
  const other = kind === 'customer' ? ('supplier' as const) : ('customer' as const);
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [duplicate, setDuplicate] = useState(''); // the API's "already used" message
  const { f, set, bind, dirty } = useForm({
    name: c?.name ?? '',
    type: c?.type ?? 'business',
    tier: c?.tier ?? '',
    contactPerson: c?.contactPerson ?? '',
    phone: c?.phone ?? '',
    email: c?.email ?? '',
    taxId: c?.taxId ?? '',
    updatesBy: c?.updatesBy ?? '',
    newsAgreed: !!c?.newsAgreedAt,
    branchId: c ? (c.branchId ?? '') : (s.branches.find((b) => b.id === s.branchId)?.id ?? ''),
    notes: c?.notes ?? '',
    alsoOther: (kind === 'customer' ? c?.isSupplier : c?.isCustomer) ?? false,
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
        tier: text(f.tier),
        contactPerson: text(f.contactPerson),
        phone: text(f.phone),
        email: text(f.email),
        taxId: text(f.taxId),
        ...(kind === 'customer' && { updatesBy: f.updatesBy || null, newsAgreed: f.newsAgreed }),
        branchId: text(f.branchId),
        notes: text(f.notes),
        [other === 'supplier' ? 'isSupplier' : 'isCustomer']: f.alsoOther,
        ...(!c && { [kind === 'customer' ? 'isCustomer' : 'isSupplier']: true }),
        ...(!c && f.line1.trim() && { addresses: [{ type: kind === 'customer' ? 'delivery' : 'billing', line1: f.line1, city: text(f.city), state: text(f.state), ...(f.place && { latitude: f.place.lat, longitude: f.place.lng }) }] }),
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
        back={{ href: `/${k.many}`, label: k.title }}
        title={c ? `Edit ${c.name}` : `Add ${k.one}`}
        submitLabel={c ? 'Save' : `Add ${k.one}`}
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
          <Select label="Tier" {...bind('tier')}>
            <option value="">Not set</option>
            {Object.entries(TIERS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </Select>
          <Input label="Contact person" maxLength={150} {...bind('contactPerson')} />
          <Input label="Phone" type="tel" maxLength={25} {...bind('phone')} />
          <Input label="Email" type="email" {...bind('email')} />
          <Input label="Tax ID" maxLength={50} {...bind('taxId')} />
          {kind === 'customer' && s.moduleOn('shipments') && (
            <Select label="Delivery updates by" help="Tells them when it leaves, runs late and arrives." {...bind('updatesBy')}>
              <option value="">Your usual way</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
              <option value="email">Email</option>
              <option value="none">No messages</option>
            </Select>
          )}
        </div>
        {kind === 'customer' && <Checkbox label="They agreed to get news and offers by email" help="Tick it only if they said yes. Updates about their own deliveries don't need it." checked={f.newsAgreed} onChange={(e) => set({ newsAgreed: e.target.checked })} />}
        {s.moduleOn('branches') && s.branches.length > 0 && (
          <ListSelect label="Home branch" none="None" help="For filtering only. Every branch can use them." options={s.branches.filter((b) => b.status === 'active' || b.id === c?.branchId).map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId })} />
        )}
        <Textarea label="Notes" maxLength={2000} {...bind('notes')} />
        {(s.moduleOn(KINDS[other].many) || f.alsoOther) && <Switch label={`Also a ${other}`} help={other === 'supplier' ? 'You buy from them too.' : 'You sell to them too.'} checked={f.alsoOther} onChange={(on) => set({ alsoOther: on })} />}
        {!c && (
          <>
            <AddressSearch near={f.place} onPick={(x) => set({ line1: x.line1, city: x.city, state: x.state, place: x.place })} />
            <Input label={kind === 'customer' ? 'Delivery address' : 'Address'} maxLength={200} help={`${kind === 'customer' ? 'Orders need one. ' : ''}You can add more after saving.`} {...bind('line1')} />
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

/** The partner's addresses. Each change saves by itself. */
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
              <Badge dot={false} tone={a.type === 'delivery' ? 'brand' : 'neutral'}>{a.type === 'delivery' ? 'Delivery' : 'Billing'}</Badge>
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
        <p className="mt-1">Past orders keep their own copy.</p>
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
            <option value="delivery">Delivery</option>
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
          <Input label="Contact name" maxLength={150} help="Who receives deliveries here" {...bind('contactName')} />
          <Input label="Contact phone" type="tel" maxLength={25} {...bind('contactPhone')} />
        </div>
        <Switch label="Default address" help={a?.isDefault ? 'To change it, make another address the default.' : 'Used unless another is chosen.'} disabled={a?.isDefault} checked={f.isDefault} onChange={(on) => set({ isDefault: on })} />
      </form>
    </Dialog>
  );
}
