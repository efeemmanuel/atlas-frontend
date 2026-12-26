/** Proof of delivery: each handover with its counts, code, signature or photo, and each time it came to the door and left again. Records never change; a correction is added next to them. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button, FormDialog, Notice, Panel, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { clock, num, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Quantities, QuantityRow, useQuantities } from './quantities';

export interface Custody {
  id: string;
  kind: 'loading_confirmed' | 'delivered' | 'correction';
  lines: { shipmentLineId: string; quantity: number; reason?: string | null }[];
  receiverName: string | null;
  proofMethod: 'code' | 'signature' | 'both' | 'photo' | 'wrong_code' | 'none' | null;
  signature: string | null;
  photo: string | null;
  latitude: number | null;
  longitude: number | null;
  correctsId: string | null;
  note: string | null;
  recordedAt: string;
  /** The phone had no network: when it really happened. */
  happenedAt: string | null;
}
/** The goods were at the door, or the rider says so. */
interface Visit { id: string; reason: string; note: string | null; byRider: boolean; metres: number | null; latitude: number | null; photo: string | null; at: string; came: boolean | null }
const KIND = { loading_confirmed: 'Rider confirmed the goods', delivered: 'Delivered', correction: 'Correction' };
const PROOF = { code: 'Proved by code', signature: 'Proved by signature', both: 'Proved by code and signature', photo: 'A photo, without the code', wrong_code: 'The code was wrong, with a photo', none: 'No proof was required' };

/** The rider's last count of the goods, with any correction made to it. */
export function driverCount(records: Custody[]) {
  const last = records.filter((r) => r.kind === 'loading_confirmed').at(-1);
  const count = records.filter((r) => last && r.correctsId === last.id).at(-1) ?? last;
  return count && Object.fromEntries(count.lines.map((l) => [l.shipmentLineId, l.quantity]));
}

export function Proof({ shipmentId, rows, canCorrect }: { shipmentId: string; rows: QuantityRow[]; canCorrect: boolean }) {
  const s = useSession();
  const told = s.branding.tellReceivers ? 'receiver' : 'client';
  const [records, setRecords] = useState<Custody[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [error, setError] = useState('');
  const [fixing, setFixing] = useState<Custody | null>(null);
  const load = useCallback(() => api(`/shipments/${shipmentId}/proof`).then((r) => { setRecords(r.custody); setVisits(r.visits); }, (e) => setError(e.message)), [shipmentId]);
  useEffect(() => {
    load();
  }, [load]);
  if (error) return <Notice>{error}</Notice>;
  if (!records.length && !visits.length) return null;

  return (
    <Panel title="Proof of delivery">
      <ol className="space-y-3 text-sm">
        {visits.map((v) => (
          <li key={v.id} className="space-y-2 rounded-ctl border border-line p-3">
            <p className="font-medium text-fg">Not delivered: {v.reason}<span className="block text-xs font-normal text-muted">{[when(v.at, s.branding.timezone), v.byRider ? 'said by the rider' : 'written by the office', v.metres !== null ? `${v.metres < 1000 ? `${num(v.metres)} m` : `${num(Math.round(v.metres / 100) / 10)} km`} from the address` : v.byRider && (v.latitude === null ? 'their phone gave no place' : 'the address is not on the map')].filter(Boolean).join(' · ')}</span></p>
            {v.note && <p className="text-xs text-muted">{v.note}</p>}
            {/* eslint-disable-next-line @next/next/no-img-element -- a private picture held in this page */}
            {v.photo && <img src={v.photo} alt="Taken by the rider at the door" className="w-full max-w-60 rounded-ctl border border-line" />}
            <p className={`text-xs font-medium ${v.came === false ? 'text-bad' : 'text-muted'}`}>{v.came === null ? `The ${told} was not asked yet, or has not answered.` : v.came ? `The ${told} says the rider came.` : `The ${told} says nobody came.`}</p>
          </li>
        ))}
        {records.map((r) => (
          <li key={r.id} className="space-y-2 rounded-ctl border border-line p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium text-fg">{KIND[r.kind]}<span className="block text-xs font-normal text-muted">{[when(r.happenedAt ?? r.recordedAt, s.branding.timezone), r.happenedAt && `no network, sent ${clock(r.recordedAt, s.branding.timezone)}`, r.receiverName, r.proofMethod && PROOF[r.proofMethod]].filter(Boolean).join(' · ')}</span></p>
              {canCorrect && r.kind !== 'correction' && <Button size="sm" variant="ghost" onClick={() => setFixing(r)}>Correct</Button>}
            </div>
            <ul className="space-y-1 text-xs text-muted">
              {r.lines.map((l) => {
                const row = rows.find((x) => x.id === l.shipmentLineId);
                return <li key={l.shipmentLineId}>{row?.label}: <span className="text-fg">{num(l.quantity)}</span>{l.reason && <span className="text-warn"> · {l.reason}</span>}</li>;
              })}
            </ul>
            {r.note && <p className="text-xs text-muted">{r.note}</p>}
            {/* The signature is a data URL, so next/image has nothing to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.signature && <img src={r.signature} alt={`Signature of ${r.receiverName}`} className="w-full max-w-60 rounded-ctl border border-line" />}
            {/* eslint-disable-next-line @next/next/no-img-element -- a private picture held in this page */}
            {r.photo && <img src={r.photo} alt="Taken at the door, instead of the code" className="w-full max-w-60 rounded-ctl border border-line" />}
            {r.latitude != null && r.longitude != null && <p className="text-xs text-muted">Recorded at {r.latitude}, {r.longitude}</p>}
          </li>
        ))}
      </ol>
      {fixing && <CorrectDialog shipmentId={shipmentId} record={fixing} rows={rows} onClose={() => setFixing(null)} onDone={() => { setFixing(null); load(); }} />}
    </Panel>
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
      <p className="text-sm text-muted">The original stays as it is.</p>
      <Quantities value={q} what="Correct quantity" capped={false} />
      <Textarea label="Why" required minLength={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
