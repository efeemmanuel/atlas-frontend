/** Units products are counted in: the standard ones, and the business's own. */
'use client';
import { useState } from 'react';
import { Button, Confirm, DataTable, FormDialog, Input, Notice, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

export interface Unit { code: string; name: string; allowsDecimals: boolean; standard: boolean }

export function UnitsTab({ units, onOpen, onChanged }: { units: Unit[] | undefined; onOpen: (u: Unit) => void; onChanged: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [removing, setRemoving] = useState<Unit | null>(null);
  const canEdit = s.can('products.setup');
  const remove = () =>
    run(async () => {
      await api(`/units/${removing!.code}`, { method: 'DELETE' });
      toast(`${removing!.name} removed.`);
      setRemoving(null);
      onChanged();
    });
  return (
    <>
      <DataTable
        rows={units}
        loading={!units}
        rowKey={(u) => u.code}
        columns={[
          { key: 'name', header: 'Unit', cell: (u) => <><span className="font-medium">{u.name}</span><span className="block text-xs text-muted">{u.code}</span></> },
          { key: 'parts', header: 'Quantities', cell: (u) => (u.allowsDecimals ? 'Parts, e.g. 2.5' : 'Whole only') },
          { key: 'kind', header: '', align: 'right', cell: (u) => u.standard || !canEdit ? <span className="text-xs text-muted">{u.standard ? 'Standard' : 'Yours'}</span> : (
            <span className="-mr-3 flex justify-end">
              <Button size="sm" variant="ghost" aria-label={`Edit ${u.name}`} onClick={() => onOpen(u)}>Edit</Button>
              <Button size="sm" variant="ghost" aria-label={`Remove ${u.name}`} onClick={() => { setError(''); setRemoving(u); }}>Remove</Button>
            </span>
          ) },
        ]}
      />
      <Confirm open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} busy={busy} title={`Remove ${removing?.name}?`} confirmLabel="Remove" danger>
        <p>It can no longer be chosen for products. A unit that products use can&apos;t be removed.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}

export function UnitForm({ unit: u, onClose, onDone }: { unit: Unit | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, set, bind } = useForm({ name: u?.name ?? '', code: u?.code ?? '', allowsDecimals: u?.allowsDecimals ?? false });
  const save = () =>
    run(async () => {
      const body = { name: f.name, allowsDecimals: f.allowsDecimals, ...(!u && { code: f.code }) };
      await api(u ? `/units/${u.code}` : '/units', { method: u ? 'PATCH' : 'POST', body });
      toast(u ? `${f.name} saved.` : `${f.name} added.`);
      onDone();
    });
  return (
    <FormDialog title={u ? `Edit ${u.name}` : 'Add a unit'} submitLabel={u ? 'Save' : 'Add unit'} onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <Input label="Name" required maxLength={50} placeholder="Bag (50kg)" {...bind('name')} />
      <Input label="Code" required maxLength={10} placeholder="BAG50" disabled={!!u} help={u ? "The code can't be changed" : "Up to 10 letters or numbers. It can't be changed later."} {...bind('code')} />
      <Switch label="Allow part quantities" help="Turn on for things you measure, such as 2.5 metres. Leave off for things you count." checked={f.allowsDecimals} onChange={(allowsDecimals) => set({ allowsDecimals })} />
    </FormDialog>
  );
}
