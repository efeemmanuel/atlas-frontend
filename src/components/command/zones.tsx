/** Zones on the map: places and danger areas. Atlas notes when a rider gets there or leaves, and tells the office if asked to. */
'use client';
import { MapPin, Plus, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { AddressSearch } from '@/components/map/address-search';
import { PlaceField } from '@/components/map/place-field';
import { toBranch } from '@/components/fleet/branch-field';
import { Badge, Button, Confirm, Drawer, EmptyState, FormDrawer, Input, ListSelect, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

export interface Zone { id: string; name: string; danger: boolean; latitude: number; longitude: number; radiusM: number; tell: 'none' | 'enter' | 'leave' | 'both'; branchId: string | null }
const TELL = { both: 'Arriving and leaving', enter: 'Arriving', leave: 'Leaving', none: 'Nothing, only note it' };

export const ZonePin = ({ danger }: { danger: boolean }) => {
  const I = danger ? ShieldAlert : MapPin;
  return <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-bg shadow ${danger ? 'bg-bad text-white' : 'bg-brand text-brand-fg'}`}><I className="h-3 w-3" /></span>;
};

export function ZonesDrawer({ zones, onClose, onChanged }: { zones: Zone[]; onClose: () => void; onChanged: () => void }) {
  const s = useSession();
  const [edit, setEdit] = useState<Zone | 'new' | null>(null);
  const may = s.can('shipments.dispatch');
  if (edit) return <ZoneForm zone={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); onChanged(); }} />;
  return (
    <Drawer open onClose={onClose} title="Zones" footer={may && zones.length > 0 && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEdit('new')}>Add a zone</Button>}>
      {!zones.length ? (
        <EmptyState title="No zones yet" action={may && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEdit('new')}>Add a zone</Button>}>Mark a junction, a park or a dangerous stretch, and hear when a rider gets there. Your branches and receivers count by themselves.</EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {zones.map((z) => {
            const mine = may && (z.branchId ? s.canAt('shipments.dispatch', z.branchId) : s.canEverywhere('shipments.dispatch'));
            const about = <><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-fg">{z.name}</span><span className="block text-xs text-muted">{num(z.radiusM)} m around. {z.tell === 'none' ? 'Nobody is told' : `Told when ${{ both: 'arriving and leaving', enter: 'arriving', leave: 'leaving' }[z.tell]}`}</span></span>{z.danger && <Badge tone="bad">Danger</Badge>}</>;
            return <li key={z.id}>{mine ? <button type="button" onClick={() => setEdit(z)} className="flex w-full items-center gap-3 py-3 text-left outline-none hover:bg-surface-2 focus-visible:bg-surface-2">{about}</button> : <div className="flex items-center gap-3 py-3">{about}</div>}</li>;
          })}
        </ul>
      )}
    </Drawer>
  );
}

function ZoneForm({ zone, onClose, onDone }: { zone: Zone | null; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const all = s.canEverywhere('shipments.dispatch');
  const branches = s.branches.filter((b) => s.canAt('shipments.dispatch', b.id));
  const [start] = useState(() => ({ name: zone?.name ?? '', danger: zone?.danger ?? false, place: zone ? { lat: zone.latitude, lng: zone.longitude } : null, radius: String(zone?.radiusM ?? 500), tell: zone?.tell ?? ('both' as Zone['tell']), branchId: zone?.branchId ?? (all ? '' : (branches[0]?.id ?? '')) }));
  const [f, setF] = useState(start);
  const [asking, setAsking] = useState(false);
  const set = (x: Partial<typeof f>) => setF((was) => ({ ...was, ...x }));
  const save = () => {
    if (!f.place) return setError('Choose the place on the map.');
    const { lat, lng } = f.place;
    void run(async () => {
      await api(zone ? `/map-zones/${zone.id}` : '/map-zones', { method: zone ? 'PUT' : 'POST', body: { name: f.name, danger: f.danger, latitude: lat, longitude: lng, radiusM: Number(f.radius), tell: f.tell, branchId: f.branchId || null } });
      toast(zone ? 'Zone saved.' : 'Zone added.');
      onDone();
    });
  };
  const remove = () => { setAsking(false); void run(async () => { await api(`/map-zones/${zone!.id}`, { method: 'DELETE' }); toast('Zone removed.'); onDone(); }); };
  return (
    <>
      <FormDrawer title={zone ? zone.name : 'Add a zone'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={JSON.stringify(f) !== JSON.stringify(start)} actions={zone && <Button variant="ghost" onClick={() => setAsking(true)}>Remove</Button>}>
        <Input label="Name" required minLength={2} maxLength={100} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Lokoja junction" />
        <Switch checked={f.danger} onChange={(danger) => set({ danger })} label="Danger area" help="Shown in red. A rider who enters goes on the list of what needs attention." />
        <AddressSearch near={f.place} onPick={(a) => set({ place: a.place, name: f.name || a.line1 })} />
        <PlaceField value={f.place} onChange={(place) => set({ place })} pin={<ZonePin danger={f.danger} />} radiusM={Number(f.radius) || undefined} danger={f.danger} />
        <Input label="How far around it (metres)" type="number" required min={100} max={20000} value={f.radius} onChange={(e) => set({ radius: e.target.value })} />
        <Select label="Tell the office when a rider is" value={f.tell} onChange={(e) => set({ tell: e.target.value as Zone['tell'] })}>{Object.entries(TELL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        {branches.length > 1 && <ListSelect label="For" none={all ? 'All branches' : undefined} required={!all} options={branches.map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId })} />}
      </FormDrawer>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={remove} title={`Remove ${zone?.name}?`} confirmLabel="Remove" danger>Riders are no longer noted there. What was noted before stays.</Confirm>
    </>
  );
}
