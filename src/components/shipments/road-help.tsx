/** On the driver's link: SOS, telling the office about the road, and Atlas's own question when a vehicle stands still or leaves its road. */
'use client';
import { Phone, Siren } from 'lucide-react';
import { useState } from 'react';
import { Button, ChoiceChips, Dialog, FormDialog, Notice, Panel, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useSave } from '@/lib/records';

export interface Ask { id: string; kind: 'stopped' | 'off_route'; minutes: number }
const REASONS = { rest: 'Resting or eating', fuel: 'Buying fuel', traffic: 'Traffic', checkpoint: 'Checkpoint', road_closed: 'Road is closed', customer: 'Waiting for the receiver', other: 'Something else' };
const REPORTS = { breakdown: 'Breakdown', accident: 'Accident', checkpoint: 'Held at a checkpoint', police: 'Stopped by the police', bad_road: 'Bad or closed road', other: 'Something else' };
/** 112 works in Nigeria, Ghana, Kenya, South Africa and Britain. */
const emergency = (country: string) => (country === 'US' ? '911' : '112');

/** Where the phone is, if it says so within a few seconds. Nobody in trouble waits for a satellite. */
export const place = () =>
  new Promise<{ latitude?: number; longitude?: number }>((done) => {
    if (!navigator.geolocation) return done({});
    const late = setTimeout(() => done({}), 4000);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { clearTimeout(late); done({ latitude: Number(coords.latitude.toFixed(6)), longitude: Number(coords.longitude.toFixed(6)) }); },
      () => { clearTimeout(late); done({}); },
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 3500 },
    );
  });

export function Question({ path, ask, onAnswered }: { path: string; ask: Ask; onAnswered: () => void }) {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run } = useSave();
  const send = () => run(async () => {
    await api(`${path}/questions/${ask.id}`, { method: 'POST', body: { reason, note: text(note) ?? undefined } }).catch((e) => { if (e.code !== 'NOTHING_ASKED') throw e; });
    onAnswered();
  });
  return (
    <Panel title={ask.kind === 'stopped' ? 'Why are you standing still?' : 'Why did you take another road?'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy && reason) void send(); }}>
        <p className="text-sm text-muted">Your answer goes to the office, so nobody has to call you.</p>
        <ChoiceChips label="Reason" value={reason} onChange={setReason} items={Object.entries(REASONS).map(([value, label]) => ({ value, label }))} />
        {reason && <Textarea label="Want to add something?" maxLength={300} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}
        {error && <Notice>{error}</Notice>}
        <Button type="submit" size="lg" className="w-full" disabled={!reason} busy={busy}>Send my answer</Button>
      </form>
    </Panel>
  );
}

export function RoadHelp({ path, office }: { path: string; office: { phone: string | null; country: string } }) {
  const [open, setOpen] = useState<'sos' | 'report' | null>(null);
  const [sent, setSent] = useState(false);
  const [kind, setKind] = useState('');
  const [note, setNote] = useState('');
  const [told, setTold] = useState('');
  const { busy, error, setError, run } = useSave();
  const post = async (body: object) => api(`${path}/report`, { method: 'POST', body: { ...body, ...(await place()) } });
  const sos = () => run(async () => { await post({ kind: 'sos' }); setSent(true); });
  const report = () => run(async () => { await post({ kind, note: text(note) ?? undefined }); setTold(REPORTS[kind as keyof typeof REPORTS]); setOpen(null); setKind(''); setNote(''); });
  const start = (what: 'sos' | 'report') => { setError(''); setSent(false); setOpen(what); };
  const calls = [...(office.phone ? [{ to: office.phone, label: 'Call the office' }] : []), { to: emergency(office.country), label: `Call ${emergency(office.country)}` }];
  return (
    <Panel>
      <div className="grid grid-cols-2 gap-3">
        <Button size="lg" variant="danger" icon={<Siren className="h-4 w-4" />} onClick={() => start('sos')}>SOS</Button>
        <Button size="lg" variant="secondary" onClick={() => start('report')}>Problem</Button>
      </div>
      {told && <p role="status" className="mt-3 text-sm font-medium text-fg">The office was told: {told.toLowerCase()}.</p>}
      <Dialog open={open === 'sos'} onClose={() => !busy && setOpen(null)} title={sent ? 'The office was told' : 'Do you need help now?'}>
        <div className="space-y-3">
          {error && <Notice>{error} Call instead.</Notice>}
          <p className="text-sm text-muted">{sent ? 'They know who you are and, if your phone could tell, where you are. If you are in danger, call too.' : 'The office is told at once, with where you are.'}</p>
          {!sent && <Button size="lg" variant="danger" className="w-full" busy={busy} icon={<Siren className="h-4 w-4" />} onClick={sos}>Send SOS</Button>}
          {calls.map((c) => <a key={c.to} href={`tel:${c.to}`} className="flex h-12 items-center justify-center gap-2 rounded-ctl border border-edge bg-surface font-medium text-fg hover:bg-surface-2"><Phone className="h-4 w-4" aria-hidden />{c.label}</a>)}
        </div>
      </Dialog>
      {open === 'report' && (
        <FormDialog title="What is the problem?" onClose={() => setOpen(null)} onSubmit={() => (kind ? void report() : setError('Choose what happened.'))} submitLabel="Tell the office" busy={busy} error={error}>
          <ChoiceChips label="Problem" value={kind} onChange={(k) => { setKind(k); setError(''); }} items={Object.entries(REPORTS).map(([value, label]) => ({ value, label }))} />
          <Textarea label="Want to add something?" maxLength={300} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormDialog>
      )}
    </Panel>
  );
}
