/** A vehicle's papers. It can't take a trip without a valid one of each required type; for the others there is only a warning. */
'use client';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Checkbox, FormDialog, Input, Notice, Panel, Select, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { DocumentType, Vehicle, VehicleDocument } from './types';

export function VehicleDocuments({ vehicle, canManage }: { vehicle: Vehicle; canManage: boolean }) {
  const [got, setGot] = useState<{ docs: VehicleDocument[]; types: DocumentType[] }>();
  const [error, setError] = useState('');
  const [open, setOpen] = useState<VehicleDocument | 'new' | null>(null);
  const [choosing, setChoosing] = useState(false);
  const canChoose = useSession().can('settings.manage');
  const load = useCallback(
    () => Promise.all([api(`/vehicles/${vehicle.id}/documents`), api('/vehicle-document-types')]).then(([docs, types]) => setGot({ docs, types }), (e) => setError(e.message)),
    [vehicle.id],
  );
  useEffect(() => {
    load();
  }, [load]);
  if (error) return <Notice>{error}</Notice>;
  if (!got) return <Skeleton className="h-24 w-full" />;
  // A bicycle has no papers; the API lets it go out without.
  const current = (t: DocumentType) => got.docs.find((d) => d.documentTypeId === t.id && d.status === 'current');
  const wrong = vehicle.type === 'bicycle' ? [] : got.types.filter((t) => !current(t) || current(t)!.expired);
  const missing = wrong.filter((t) => !current(t));
  const said = (required: boolean) => {
    const names = (expired: boolean) => wrong.filter((t) => t.isRequired === required && !!current(t) === expired).map((t) => t.name).join(', ');
    return [names(false) && `Missing: ${names(false)}.`, names(true) && `Expired: ${names(true)}.`].filter(Boolean).join(' ');
  };
  const stops = said(true), warns = said(false);

  return (
    <Panel title="Documents" action={
      <span className="flex flex-wrap items-center gap-2">
        {canChoose && <Button size="sm" variant="ghost" onClick={() => setChoosing(true)}>What is required</Button>}
        {canManage && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setOpen('new')}>Add document</Button>}
      </span>
    }>
      {vehicle.status !== 'retired' && (stops || warns) && (
        <div className="space-y-3">
          {stops && <Notice tone="warn" title="Can't take trips">{stops}</Notice>}
          {warns && <Notice tone="warn" title="Papers to sort out">{warns} It can still take trips.</Notice>}
        </div>
      )}
      <ul className="divide-y divide-line text-sm">
        {got.docs.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0 text-fg">
              {d.typeName ?? 'Document'}
              <span className="block text-xs text-muted">{[d.documentNumber, `${d.expired ? 'expired' : 'expires'} ${day(d.expiresAt)}`].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {d.status === 'replaced' ? <Badge>Replaced</Badge> : d.expired ? <Badge status="expired">Expired</Badge> : <Badge tone="ok">Valid</Badge>}
              {canManage && d.status === 'current' && <Button size="sm" variant="ghost" aria-label={`Renew ${d.typeName}`} onClick={() => setOpen(d)}>Renew</Button>}
            </span>
          </li>
        ))}
      </ul>
      {!got.docs.length && <p className="pt-3 text-sm text-muted">No documents yet.</p>}
      {choosing && <RequiredPapers types={got.types} onClose={() => setChoosing(false)} onDone={() => { setChoosing(false); load(); }} />}
      {open && <DocumentForm vehicleId={vehicle.id} renew={open === 'new' ? null : open} types={got.types} firstType={(missing.find((t) => t.isRequired) ?? missing[0])?.id ?? ''} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); }} />}
    </Panel>
  );
}

/** Which papers every vehicle of the business must have before it goes out. */
function RequiredPapers({ types, onClose, onDone }: { types: DocumentType[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [on, setOn] = useState(() => new Set(types.filter((t) => t.isRequired).map((t) => t.id)));
  const [another, setAnother] = useState('');
  const save = () =>
    run(async () => {
      for (const t of types.filter((x) => x.isRequired !== on.has(x.id))) await api(`/vehicle-document-types/${t.id}`, { method: 'PATCH', body: { isRequired: on.has(t.id) } });
      if (another.trim()) await api('/vehicle-document-types', { method: 'POST', body: { name: another, isRequired: true } });
      toast('Saved.');
      onDone();
    });
  return (
    <FormDialog title="Papers a vehicle needs" submitLabel="Save" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">This counts for all your vehicles. One without a valid paper ticked here can&apos;t go out. For the others you only get a warning. Bicycles need none.</p>
      {types.map((t) => (
        <Checkbox key={t.id} label={t.name} checked={on.has(t.id)} onChange={(e) => { const next = new Set(on); if (e.target.checked) next.add(t.id); else next.delete(t.id); setOn(next); }} />
      ))}
      <Input label="Another one" maxLength={80} placeholder="Hackney permit" help="Leave empty if you don't need it" value={another} onChange={(e) => setAnother(e.target.value)} />
    </FormDialog>
  );
}

function DocumentForm({ vehicleId, renew, types, firstType, onClose, onDone }: { vehicleId: string; renew: VehicleDocument | null; types: DocumentType[]; firstType: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, bind } = useForm({ documentTypeId: firstType, documentNumber: renew?.documentNumber ?? '', issuedAt: '', expiresAt: '' });
  const save = () =>
    run(async () => {
      const body = { documentNumber: text(f.documentNumber), issuedAt: text(f.issuedAt), expiresAt: f.expiresAt };
      if (renew) await api(`/vehicles/${vehicleId}/documents/${renew.id}/replace`, { method: 'POST', body });
      else await api(`/vehicles/${vehicleId}/documents`, { method: 'POST', body: { ...body, documentTypeId: f.documentTypeId } });
      toast(renew ? `${renew.typeName} renewed.` : 'Document added.');
      onDone();
    });
  return (
    <FormDialog title={renew ? `Renew ${renew.typeName}` : 'Add document'} submitLabel={renew ? 'Renew' : 'Add document'} onClose={onClose} onSubmit={save} busy={busy} error={error}>
      {!renew && (
        <Select label="Type" required help="A document of the same type already on file is replaced" {...bind('documentTypeId')}>
          <option value="" disabled>Choose…</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}{t.isRequired ? ' (required)' : ''}</option>)}
        </Select>
      )}
      <Input label="Number" maxLength={60} {...bind('documentNumber')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Issued on" type="date" {...bind('issuedAt')} />
        <Input label="Expires on" type="date" required {...bind('expiresAt')} />
      </div>
    </FormDialog>
  );
}
