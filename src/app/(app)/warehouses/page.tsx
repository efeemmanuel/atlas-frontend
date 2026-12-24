/** Locations: warehouses, stores, factory floors and third-party warehouses, each in one branch. */
'use client';
import { ExportButton } from '@/components/exports/export-button';
import { toBranch } from '@/components/fleet/branch-field';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { StatusAction } from '@/components/status-action';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, FormDrawer, Input, ListSelect, Notice, Option, PageHeader, Pager, Panel, SearchSelect, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { number, text, useDebounced, useForm, useList, useOpenFromAddress, useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

const TYPES = { warehouse: 'Warehouse', store: 'Store', factory_floor: 'Factory floor', third_party_warehouse: 'Third-party warehouse' };

interface Location {
  id: string;
  branchId: string;
  code: string;
  name: string;
  type: keyof typeof TYPES;
  operatorPartnerId: string | null;
  address: { line1?: string | null; city?: string | null; state?: string | null };
  latitude: number | null;
  longitude: number | null;
  contactName: string | null;
  contactPhone: string | null;
  status: 'active' | 'inactive';
}

export default function LocationsPage() {
  const s = useSession();
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<Location | 'new' | null>(null);
  const filters = { q: useDebounced(q).trim(), type, status, branchId: s.branchId };
  const list = useList<Location>('/locations', filters);
  const [openError, setOpenError] = useState('');
  
  const branch = s.branches.find((b) => b.id === s.branchId);
  // A new location needs a branch to belong to, so the user must be able to see one.
  const canAdd = s.can('locations.manage') && s.branches.some((b) => b.status === 'active');
  useOpenFromAddress<Location>('/locations', setOpen, setOpenError, () => canAdd && setOpen('new'));
  const done = () => {
    setOpen(null);
    list.reload();
  };

  return (
    <div>
      <PageHeader title="Warehouses" subtitle={branch ? `Where ${branch.name} keeps stock` : 'Where your business keeps stock'} actions={<><ExportButton list="locations" filters={filters} count={list.total} />{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('new')}>Add warehouse</Button>}</>} />
      {(list.error || openError) && <div className="mb-4"><Notice>{list.error || openError}</Notice></div>}

      <Panel pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <div className="min-w-56 flex-1"><Input type="search" aria-label="Search warehouses" placeholder="Search name or code" maxLength={100} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="w-52">
            <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              {Object.entries(TYPES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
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
          rowKey={(l) => l.id}
          onRowClick={setOpen}
          columns={[
            { key: 'name', header: 'Warehouse', cell: (l) => <><span className="font-medium">{l.name}</span><span className="block text-xs text-muted">{l.code}</span></> },
            { key: 'type', header: 'Type', cell: (l) => TYPES[l.type] },
            ...(s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (l: Location) => s.branches.find((b) => b.id === l.branchId)?.name ?? '—' }] : []),
            { key: 'city', header: 'City', cell: (l) => l.address.city || '—' },
            { key: 'contact', header: 'Contact', cell: (l) => <>{l.contactName ?? '—'}{l.contactPhone && <span className="block text-xs text-muted">{l.contactPhone}</span>}</> },
            { key: 'status', header: 'Status', cell: (l) => <Badge status={l.status} /> },
          ]}
          empty={
            q || type || status ? (
              <EmptyState title="No warehouses match">Try another search or clear the filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="warehouse" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={branch ? `No warehouses in ${branch.name}` : 'No warehouses yet'} action={canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('new')}>Add warehouse</Button>}>{canAdd ? 'Add a warehouse, store or factory floor to keep stock in.' : 'Warehouses appear here once someone adds them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>

      {open && <LocationForm key={open === 'new' ? 'new' : open.id} location={open === 'new' ? null : open} onClose={() => setOpen(null)} onDone={done} />}
    </div>
  );
}

function LocationForm({ location: l, onClose, onDone }: { location: Location | null; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const readOnly = !!l && !s.can('locations.manage');
  const branches = s.branches.filter((b) => b.status === 'active' || b.id === l?.branchId);
  const picked = branches.find((b) => b.id === s.branchId) ?? (branches.length === 1 ? branches[0] : undefined);
  // The company running a third-party warehouse is a customer or supplier record.
  const canPickOperator = s.can('partners.view') && (s.moduleOn('customers') || s.moduleOn('suppliers'));
  const partners = useRecords<{ id: string; name: string }>('/partners', canPickOperator ? [l?.operatorPartnerId] : []);
  const { f, set, bind, dirty } = useForm({
    branchId: l?.branchId ?? picked?.id ?? '',
    name: l?.name ?? '',
    code: l?.code ?? '',
    type: (l?.type ?? 'warehouse') as Location['type'],
    operator: null as Option | null, // set only when a new one is picked
    line1: l?.address.line1 ?? '',
    city: l?.address.city ?? '',
    state: l?.address.state ?? '',
    latitude: l?.latitude?.toString() ?? '',
    longitude: l?.longitude?.toString() ?? '',
    contactName: l?.contactName ?? '',
    contactPhone: l?.contactPhone ?? '',
  });
  const thirdParty = f.type === 'third_party_warehouse';
  const operator = f.operator ?? (l?.operatorPartnerId ? { id: l.operatorPartnerId, label: partners[l.operatorPartnerId]?.name ?? 'Current operator' } : null);

  const save = () =>
    run(async () => {
      const body = {
        ...(f.branchId !== l?.branchId && { branchId: f.branchId }),
        name: f.name,
        code: f.code,
        type: f.type,
        operatorPartnerId: thirdParty ? (operator?.id ?? null) : null,
        address: { line1: text(f.line1), city: text(f.city), state: text(f.state) },
        latitude: number(f.latitude),
        longitude: number(f.longitude),
        contactName: text(f.contactName),
        contactPhone: text(f.contactPhone),
      };
      await api(l ? `/locations/${l.id}` : '/locations', { method: l ? 'PATCH' : 'POST', body });
      toast(l ? `${f.name} saved.` : `${f.name} added.`);
      onDone();
    });

  return (
    <FormDrawer
      title={l ? l.name : 'Add warehouse'}
      submitLabel={l ? 'Save' : 'Add warehouse'}
      onClose={onClose}
      onSubmit={save}
      busy={busy}
      error={error}
      dirty={dirty}
      readOnly={readOnly}
      actions={l && s.can('locations.deactivate') && <StatusAction path={`/locations/${l.id}`} name={l.name} active={l.status === 'active'} explain="It can't receive or send stock while inactive. You can activate it again later." onDone={onDone} />}
    >
      <Input label="Name" required maxLength={150} {...bind('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Code" required minLength={2} maxLength={20} help="Letters, numbers or dashes, e.g. LAG-WH1" {...bind('code')} />
        <Select label="Type" {...bind('type')}>
          {Object.entries(TYPES).filter(([k]) => k !== 'third_party_warehouse' || canPickOperator || l?.type === k).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </Select>
      </div>
      {thirdParty && (
        <SearchSelect
          label="Run by"
          required
          disabled={!canPickOperator}
          help="The customer or supplier that operates it"
          value={operator}
          onChange={(o) => set({ operator: o })}
          url={(q) => `/partners?status=active&q=${q}`}
          toOption={(p) => ({ id: p.id, label: p.name, note: p.code })}
        />
      )}
      {s.moduleOn('branches') && branches.length > 0 && (
        <ListSelect label="Branch" required options={branches.map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId })} />
      )}
      <Input label="Address" maxLength={200} {...bind('line1')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="City" maxLength={100} {...bind('city')} />
        <Input label="State" maxLength={100} {...bind('state')} />
        <Input label="Contact name" maxLength={150} {...bind('contactName')} />
        <Input label="Contact phone" type="tel" maxLength={25} {...bind('contactPhone')} />
        <Input label="Latitude" type="number" min={-90} max={90} step="any" {...bind('latitude')} />
        <Input label="Longitude" type="number" min={-180} max={180} step="any" {...bind('longitude')} />
      </div>
    </FormDrawer>
  );
}
