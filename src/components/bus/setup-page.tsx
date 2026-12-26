/** Terminals and the fares between them. Third tab of Trips. */
'use client';
import { MapPin, Plus } from 'lucide-react';
import { useState } from 'react';
import { PlaceField } from '@/components/map/place-field';
import { GoalPin } from '@/components/map/icons';
import { useGet } from '@/components/platform/types';
import { Badge, Button, DataTable, EmptyState, FormDrawer, Input, ListSelect, Notice, PageHeader, Panel, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { TripTabs } from './tabs';
import { BusRoute, long, Terminal, useBusRights, way } from './types';

export function BusSetupPage() {
  const s = useSession();
  const may = useBusRights();
  const terminals = useGet<{ data: Terminal[] }>('/terminals'), routes = useGet<{ data: BusRoute[] }>('/bus-routes');
  const [open, setOpen] = useState<{ terminal?: Terminal | 'new'; route?: BusRoute | 'new' }>({});
  const list = terminals.data?.data, enough = (list?.filter((t) => t.active).length ?? 0) > 1;
  const error = terminals.error || routes.error;
  const saved = () => { setOpen({}); terminals.reload(); routes.reload(); };
  const branch = (id: string) => s.branches.find((b) => b.id === id)?.name;
  const off = (on: boolean) => (on ? <Badge tone="ok">In use</Badge> : <Badge>Not in use</Badge>);
  const addTerminal = may.plan && <Button size="sm" variant={enough ? 'secondary' : 'primary'} icon={<Plus className="h-4 w-4" />} onClick={() => setOpen({ terminal: 'new' })}>Add a terminal</Button>;
  const addRoute = may.plan && enough && <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen({ route: 'new' })}>Add a bus route</Button>;
  return (
    <div>
      <PageHeader title="Terminals and fares" subtitle="Where your buses leave and arrive, and what a seat costs" />
      <TripTabs at="setup" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Panel title="Terminals" pad={false} action={!!list?.length && addTerminal}>
          <DataTable<Terminal>
            rows={list} loading={terminals.loading} rowKey={(t) => t.id} onRowClick={may.plan ? (t) => setOpen({ terminal: t }) : undefined}
            columns={[
              { key: 'name', header: 'Terminal', cell: (t) => <><span className="font-medium">{t.name}</span><span className="block text-xs text-muted">{[t.city, s.branches.length > 1 && branch(t.branchId)].filter(Boolean).join(' · ')}</span></> },
              { key: 'address', header: 'Address', cell: (t) => t.address ?? '—' },
              { key: 'status', header: 'Status', cell: (t) => off(t.active) },
            ]}
            empty={<EmptyState title="No terminal yet" action={addTerminal}>Start with the place your buses leave from, then the places they go to.</EmptyState>}
          />
        </Panel>
        <Panel title="Bus routes and fares" pad={false} action={!!routes.data?.data.length && addRoute}>
          <DataTable<BusRoute>
            rows={routes.data?.data} loading={routes.loading} rowKey={(r) => r.id} onRowClick={may.plan ? (r) => setOpen({ route: r }) : undefined}
            columns={[
              { key: 'way', header: 'Bus route', cell: (r) => <><span className="font-medium">{way(r)}</span><span className="block text-xs text-muted">{r.from.city} to {r.to.city} · {long(r.minutes)}</span></> },
              ...(may.prices ? [{ key: 'fare', header: 'Fare', align: 'right' as const, cell: (r: BusRoute) => <span className="tabular-nums">{exactMoney(r.fare, s.branding.currency)}</span> }] : []),
              { key: 'coming', header: 'Trips planned', align: 'right', cell: (r) => <span className="tabular-nums">{r.upcoming || '—'}</span> },
              { key: 'status', header: 'Status', cell: (r) => off(r.active) },
            ]}
            empty={<EmptyState title="No bus route yet" action={addRoute}>{enough ? 'Say from which terminal to which, and what a seat costs.' : 'Add two terminals first. Then say what a seat between them costs.'}</EmptyState>}
          />
        </Panel>
      </div>
      {open.terminal && <TerminalForm of={open.terminal === 'new' ? null : open.terminal} onClose={() => setOpen({})} onSaved={saved} />}
      {open.route && <RouteForm of={open.route === 'new' ? null : open.route} terminals={list ?? []} routes={routes.data?.data ?? []} onClose={() => setOpen({})} onSaved={saved} />}
    </div>
  );
}

function TerminalForm({ of: t, onClose, onSaved }: { of: Terminal | null; onClose: () => void; onSaved: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, set, bind, dirty } = useForm({
    name: t?.name ?? '', city: t?.city ?? '', address: t?.address ?? '', branch: t?.branchId ?? (s.branchId || (s.branches.length === 1 ? s.branches[0].id : '')), active: t?.active ?? true,
    place: t?.latitude != null && t.longitude != null ? { lat: t.latitude, lng: t.longitude } : null,
  });
  const save = () => run(async () => {
    await api(t ? `/terminals/${t.id}` : '/terminals', { method: t ? 'PUT' : 'POST', body: { name: f.name, city: f.city, address: text(f.address), branchId: f.branch, active: f.active, latitude: f.place?.lat ?? null, longitude: f.place?.lng ?? null } });
    toast(t ? 'Saved.' : `${f.name} is added.`);
    onSaved();
  });
  return (
    <FormDrawer title={t ? t.name : 'Add a terminal'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <Input label="Name" required minLength={2} maxLength={80} placeholder="Jibowu" {...bind('name')} />
      <Input label="City" required minLength={2} maxLength={80} placeholder="Lagos" {...bind('city')} />
      {(s.branches.length > 1 || !f.branch) && <ListSelect label="Branch" required help="The people of this branch plan its trips and sell its seats." options={s.branches.map((b) => ({ id: b.id, label: b.name }))} value={f.branch} onChange={(branch) => set({ branch })} />}
      <Input label="Address (optional)" maxLength={200} help="Passengers see it on their ticket." icon={<MapPin className="h-4 w-4" />} {...bind('address')} />
      <PlaceField value={f.place} onChange={(place) => set({ place })} pin={<GoalPin />} />
      {t && <Switch label="In use" help="Switched off, no new trips can be planned here. Planned ones stay." checked={f.active} onChange={(active) => set({ active })} />}
    </FormDrawer>
  );
}

function RouteForm({ of: r, terminals, routes, onClose, onSaved }: { of: BusRoute | null; terminals: Terminal[]; routes: BusRoute[]; onClose: () => void; onSaved: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, set, bind, dirty } = useForm({ from: r?.from.id ?? '', to: r?.to.id ?? '', fare: r ? String(r.fare ?? '') : '', hours: r ? String(Math.floor(r.minutes / 60)) : '', minutes: r ? String(r.minutes % 60) : '0', active: r?.active ?? true, back: true });
  const options = (not: string) => terminals.filter((t) => t.active && t.id !== not).map((t) => ({ id: t.id, label: t.name, note: t.city }));
  const hasBack = !r && routes.some((x) => x.from.id === f.to && x.to.id === f.from);
  const save = () => run(async () => {
    const body = { fare: Number(f.fare), minutes: Number(f.hours || 0) * 60 + Number(f.minutes || 0), active: f.active };
    await api(r ? `/bus-routes/${r.id}` : '/bus-routes', { method: r ? 'PUT' : 'POST', body: { ...body, fromId: f.from, toId: f.to } });
    const both = !r && f.back && !hasBack;
    // The way there is saved already: a problem with the way back must not look as if nothing was.
    const back = both ? await api('/bus-routes', { method: 'POST', body: { ...body, fromId: f.to, toId: f.from } }).then(() => '', (e: Error) => e.message) : '';
    toast(back ? `The way there is saved, the way back isn't: ${back}` : r ? 'Saved.' : both ? 'Both ways are added.' : 'The bus route is added.', back ? 'warn' : undefined);
    onSaved();
  });
  return (
    <FormDrawer title={r ? way(r) : 'Add a bus route'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      {!r && <>
        <ListSelect label="From" required placeholder="Search terminal" options={options(f.to)} value={f.from} onChange={(from) => set({ from })} />
        <ListSelect label="To" required placeholder="Search terminal" options={options(f.from)} value={f.to} onChange={(to) => set({ to })} />
      </>}
      <Input label={`Fare per seat (${s.branding.currency})`} type="number" required min={0} step="0.01" inputMode="decimal" placeholder="15000" help={r ? 'For trips planned from now on.' : undefined} {...bind('fare')} />
      <div className="grid grid-cols-2 gap-4">
        <Input label="Usually takes: hours" type="number" required min={0} max={167} placeholder="9" {...bind('hours')} />
        <Input label="and minutes" type="number" min={0} max={59} {...bind('minutes')} />
      </div>
      {!r && !hasBack && <Switch label="Also the way back" help="Same fare and time. Change them afterwards if they differ." checked={f.back} onChange={(back) => set({ back })} />}
      {r && <Switch label="In use" help="Switched off, no new trips can be planned on it. Planned ones stay." checked={f.active} onChange={(active) => set({ active })} />}
    </FormDrawer>
  );
}
