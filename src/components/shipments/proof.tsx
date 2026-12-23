/** Proof of delivery: each handover with its counts, code or signature. Records never change; a correction is added next to them. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button, FormDialog, Notice, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Quantities, QuantityRow, useQuantities } from './quantities';

export interface Custody {
  id: string;
  kind: 'loading_confirmed' | 'delivered' | 'correction';
  lines: { shipmentLineId: string; quantity: number; reason?: string | null }[];
  receiverName: string | null;
  proofMethod: 'code' | 'signature' | 'both' | 'none' | null;
  signature: string | null;
  latitude: number | null;
  longitude: number | null;
  correctsId: string | null;
  note: string | null;
  recordedAt: string;
}
const KIND = { loading_confirmed: 'Driver confirmed the load', delivered: 'Receiver confirmed delivery', correction: 'Correction' };
const PROOF = { code: 'Proved by code', signature: 'Proved by signature', both: 'Proved by code and signature', none: 'No proof was required' };

/** The driver's last count of the load, with any correction made to it. */
export function driverCount(records: Custody[]) {
  const last = records.filter((r) => r.kind === 'loading_confirmed').at(-1);
  const count = records.filter((r) => last && r.correctsId === last.id).at(-1) ?? last;
  return count && Object.fromEntries(count.lines.map((l) => [l.shipmentLineId, l.quantity]));
}

export function Proof({ shipmentId, rows, canCorrect }: { shipmentId: string; rows: QuantityRow[]; canCorrect: boolean }) {
  const s = useSession();
  const [records, setRecords] = useState<Custody[]>([]);
  const [error, setError] = useState('');
  const [fixing, setFixing] = useState<Custody | null>(null);
  const load = useCallback(() => api(`/shipments/${shipmentId}/proof`).then((r) => setRecords(r.custody), (e) => setError(e.message)), [shipmentId]);
  useEffect(() => {
    load();
  }, [load]);
  if (error) return <Notice>{error}</Notice>;
  if (!records.length) return null;

  return (
    <section className="border-t border-line pt-4">
      <h3 className="mb-3 text-sm font-semibold text-fg">Proof of delivery</h3>
      <ol className="space-y-3 text-sm">
        {records.map((r) => (
          <li key={r.id} className="space-y-2 rounded-ctl border border-line p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium text-fg">{KIND[r.kind]}<span className="block text-xs font-normal text-muted">{[when(r.recordedAt, s.branding.timezone), r.receiverName, r.proofMethod && PROOF[r.proofMethod]].filter(Boolean).join(' · ')}</span></p>
              {canCorrect && r.kind !== 'correction' && <Button size="sm" variant="ghost" onClick={() => setFixing(r)}>Correct</Button>}
            </div>
            <ul className="space-y-1 text-xs text-muted">
              {r.lines.map((l) => {
                const row = rows.find((x) => x.id === l.shipmentLineId);
                return <li key={l.shipmentLineId}>{row?.label}: <span className="text-fg">{num(l.quantity)} {row?.unit}</span>{l.reason && <span className="text-warn"> · {l.reason}</span>}</li>;
              })}
            </ul>
            {r.note && <p className="text-xs text-muted">{r.note}</p>}
            {/* The signature is a data URL, so next/image has nothing to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.signature && <img src={r.signature} alt={`Signature of ${r.receiverName}`} className="w-full max-w-60 rounded-ctl border border-line" />}
            {r.latitude != null && r.longitude != null && <p className="text-xs text-muted">Recorded at {r.latitude}, {r.longitude}</p>}
          </li>
        ))}
      </ol>
      {fixing && <CorrectDialog shipmentId={shipmentId} record={fixing} rows={rows} onClose={() => setFixing(null)} onDone={() => { setFixing(null); load(); }} />}
    </section>
  );
}

function CorrectDialog({ shipmentId, record, rows, onClose, onDone }: { shipmentId: string; record: Custody; rows: QuantityRow[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const q = useQuantities(rows.map((r) => ({ ...r, expected: record.lines.find((l) => l.shipmentLineId === r.id)?.quantity ?? r.expected })));
  const [note, setNote] = useState('');
  const save = () =>
    run(async () => {
      await api(`/shipments/${shipmentId}/custody/${record.id}/correct`, { method: 'POST', body: { lines: q.lines(), note } });
      toast('Correction added.');
      onDone();
    });
  return (
    <FormDialog title="Correct this record" submitLabel="Add correction" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">The original stays as it is. Stock and the order don&apos;t change.</p>
      <Quantities value={q} what="Correct quantity" capped={false} />
      <Textarea label="Why" required minLength={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
