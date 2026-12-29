/** Branches: the offices or regions a business runs. Vehicles, riders and deliveries belong to one. */
'use client';
import { Plus, Search, Store } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AddressSearch } from '@/components/map/address-search';
import { PlacePin } from '@/components/map/icons';
import type { Place } from '@/components/map/map-view';
import { PlaceField } from '@/components/map/place-field';
import { StatusAction } from '@/components/status-action';
import { Badge, Button, DataTable, EmptyState, FormDrawer, Input, Notice, PageHeader, Pager, Panel, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { words } from '@/lib/format';
import { text, useDebounced, useForm, useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Branch {
  id: string;
  code: string;
  name: string;
  address: { line1?: string | null; city?: string | null; state?: string | null; latitude?: number | null; longitude?: number | null };
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  isDefault: boolean;
  status: 'active' | 'inactive';
}

export default function BranchesPage() {
  const s = useSession();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [picked, setOpen] = useState<Branch | 'new' | null>(null);
  // "Get started" opens the main branch, to put in its address.
  const [main, setMain] = useState(useSearchParams().get('open') === 'main');
  const list = useList<Branch>('/branches', { search: useDebounced(q).trim(), status });
  const open = picked ?? (main ? (list.rows?.find((b) => b.isDefault) ?? null) : null);
  const close = () => { setOpen(null); setMain(false); };
  // A new branch is outside every limited role, so adding one needs the permission for all branches.
  const canAdd = s.canEverywhere('settings.manage');
  const done = () => {
    close();
    list.reload();
    s.reloadBranches().catch(() => null); // the branch picker and forms
  };

  return (
    <div>
      <PageHeader title="Branches" subtitle="The offices or regions your business runs" actions={canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('new')}>Add branch</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <div className="min-w-56 flex-1"><Input type="search" aria-label="Search branches" placeholder="Search name or code" maxLength={100} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} /></div>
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
          rowKey={(b) => b.id}
          onRowClick={setOpen}
          columns={[
            { key: 'name', header: 'Branch', cell: (b) => <><span className="font-medium">{b.name}</span><span className="block text-xs text-muted">{b.code}</span></> },
            { key: 'city', header: 'City', cell: (b) => b.address.city || '—' },
            { key: 'contact', header: 'Contact', cell: (b) => <>{b.contactName ?? '—'}{b.contactPhone && <span className="block text-xs text-muted">{b.contactPhone}</span>}</> },
            { key: 'status', header: 'Status', cell: (b) => <span className="flex flex-wrap gap-1.5"><Badge status={b.status}>{words(b.status)}</Badge>{b.isDefault && <Badge tone="brand" dot={false}>Main</Badge>}</span> },
          ]}
          empty={
            q || status ? (
              <EmptyState title="No branches match">Try another search or clear the filters.</EmptyState>
            ) : (
              <EmptyState icon={<Store />} title="No branches yet">Branches appear here once someone adds them.</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
      {open && <BranchForm key={open === 'new' ? 'new' : open.id} branch={open === 'new' ? null : open} onClose={close} onDone={done} />}
    </div>
  );
}

function BranchForm({ branch: b, onClose, onDone }: { branch: Branch | null; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const readOnly = !!b && !s.can('settings.manage');
  const { f, set, bind, dirty } = useForm({
    name: b?.name ?? '',
    code: b?.code ?? '',
    line1: b?.address.line1 ?? '',
    city: b?.address.city ?? '',
    state: b?.address.state ?? '',
    place: b?.address.latitude != null && b.address.longitude != null ? { lat: b.address.latitude, lng: b.address.longitude } : (null as Place | null),
    contactName: b?.contactName ?? '',
    contactPhone: b?.contactPhone ?? '',
    contactEmail: b?.contactEmail ?? '',
  });
  const save = () =>
    run(async () => {
      const body = {
        name: f.name,
        code: f.code,
        address: { line1: text(f.line1), city: text(f.city), state: text(f.state), ...(f.place && { latitude: f.place.lat, longitude: f.place.lng }) },
        contactName: text(f.contactName),
        contactPhone: f.contactPhone, // a blank one clears it
        contactEmail: text(f.contactEmail),
      };
      await api(b ? `/branches/${b.id}` : '/branches', { method: b ? 'PATCH' : 'POST', body });
      toast(b ? `${f.name} saved.` : `${f.name} added.`);
      onDone();
    });
  return (
    <FormDrawer
      title={b ? b.name : 'Add branch'}
      submitLabel={b ? 'Save' : 'Add branch'}
      onClose={onClose}
      onSubmit={save}
      busy={busy}
      error={error}
      dirty={dirty}
      readOnly={readOnly}
      actions={b && s.can('settings.manage') && !b.isDefault && <StatusAction path={`/branches/${b.id}`} name={b.name} active={b.status === 'active'} explain="Nothing new can be added to it while inactive. Its past records stay, and you can activate it again later." onDone={onDone} />}
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Input label="Name" required maxLength={150} {...bind('name')} />
        <Input label="Code" required minLength={2} maxLength={10} placeholder="LAG" {...bind('code')} />
      </div>
      {!readOnly && <AddressSearch near={f.place} help="Fills in the address and the map pin. Routes start here." onPick={(x) => set({ line1: x.line1, city: x.city ?? '', state: x.state ?? '', place: x.place })} />}
      <Input label="Address" maxLength={200} {...bind('line1')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="City" maxLength={100} {...bind('city')} />
        <Input label="State" maxLength={100} {...bind('state')} />
        <Input label="Contact name" maxLength={150} {...bind('contactName')} />
        <Input label="Contact phone" type="tel" maxLength={25} {...bind('contactPhone')} />
      </div>
      <PlaceField value={f.place} readOnly={readOnly} onChange={(place) => set({ place })} pin={<PlacePin />} />
      <Input label="Contact email" type="email" maxLength={254} {...bind('contactEmail')} />
    </FormDrawer>
  );
}
