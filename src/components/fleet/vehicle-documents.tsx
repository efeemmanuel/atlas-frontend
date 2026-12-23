/** A vehicle's papers. It can't take a trip without a valid one of each required type. */
'use client';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, FormDialog, Input, Notice, Panel, Select, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { DocumentType, Vehicle, VehicleDocument } from './types';

export function VehicleDocuments({ vehicle, canManage }: { vehicle: Vehicle; canManage: boolean }) {
  const [got, setGot] = useState<{ docs: VehicleDocument[]; types: DocumentType[] }>();
  const [error, setError] = useState('');
  const [open, setOpen] = useState<VehicleDocument | 'new' | null>(null);
  const load = useCallback(
    () => Promise.all([api(`/vehicles/${vehicle.id}/documents`), api('/vehicle-document-types')]).then(([docs, types]) => setGot({ docs, types }), (e) => setError(e.message)),
    [vehicle.id],
  );
  useEffect(() => {
    load();
  }, [load]);
  if (error) return <Notice>{error}</Notice>;
  if (!got) return <Skeleton className="h-24 w-full" />;
  const missing = got.types.filter((t) => t.isRequired && !got.docs.some((d) => d.documentTypeId === t.id && d.status === 'current'));

  return (
    <Panel title="Documents" action={canManage && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setOpen('new')}>Add document</Button>}>
      {missing.length > 0 && vehicle.status !== 'retired' && <Notice tone="warn" title="Can't take trips yet">Missing: {missing.map((t) => t.name).join(', ')}.</Notice>}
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
      {open && <DocumentForm vehicleId={vehicle.id} renew={open === 'new' ? null : open} types={got.types} firstType={missing[0]?.id ?? ''} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); }} />}
    </Panel>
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
