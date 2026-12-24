/** One report of damage, loss or goods found: what, the photos, who looked, who decides. */
'use client';
import { useEffect, useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Confirm, Dialog, Fact, Facts, FormDialog, Notice, Panel, RecordPage, Skeleton, Steps, Textarea, TextLink, useToast } from '@/components/ui';
import { api, fileUrl } from '@/lib/api';
import { num, when } from '@/lib/format';
import { text, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Loss, LOSS_TONES, LOSS_TYPES, LOSS_WORDS } from './types';

const list = (names: string[]) => (names.length > 3 ? `${names.slice(0, 3).join(', ')} or ${names.length - 3} more` : new Intl.ListFormat('en', { type: 'disjunction' }).format(names));

export function LossDetail({ id }: { id: string }) {
  const s = useSession();
  const { data: r, error, set } = useGet<Loss>(`/losses/${id}`);
  const [open, setOpen] = useState<'agree' | 'disagree' | 'approve' | 'refuse' | 'cancel' | null>(null);
  const tz = s.branding.timezone;
  const done = (next: Loss) => { set(next); setOpen(null); };
  const isOpen = r?.status === 'to_confirm' || r?.status === 'to_approve';
  const signed = (n: number) => `${n > 0 ? '+' : '−'}${num(Math.abs(n))}`;
  const waiting = r && (r.waitingFor.length ? list(r.waitingFor) : r.status === 'to_confirm' ? 'somebody who may confirm it' : 'somebody who may approve it');
  const second = r && (r.needsWitness || r.witness);

  return (
    <>
      <RecordPage
        back={{ href: '/losses', label: 'Damage & losses' }}
        title={r?.number ?? 'Report'}
        badge={r && <Badge tone={LOSS_TONES[r.status]}>{LOSS_WORDS[r.status]}</Badge>}
        subtitle={r && `${LOSS_TYPES[r.type]}, ${r.location.name}`}
        error={error}
        loading={!r}
        steps={r && r.status !== 'cancelled' && (
          <Steps label="How far this report is" current={r.status === 'to_confirm' ? 1 : r.status === 'to_approve' ? (second ? 2 : 1) : second ? 3 : 2} finished={r.status === 'approved'} failed={r.status === 'rejected'} items={[
            { label: 'Reported', at: when(r.createdAt, tz) },
            ...(second ? [{ label: r.nobodyToConfirm ? 'Nobody to look' : r.witnessAgrees === false ? "Second person didn't agree" : 'Second person looked', at: r.witnessedAt ? when(r.witnessedAt, tz) : undefined }] : []),
            { label: r.status === 'rejected' ? 'Refused' : 'Decided', at: r.decidedAt ? when(r.decidedAt, tz) : undefined },
            { label: 'Stock put right', at: r.adjustment?.number },
          ]} />
        )}
        actions={r && (
          <>
            {r.you.cancel && <Button variant="ghost" onClick={() => setOpen('cancel')}>Take back</Button>}
            {r.you.confirm && <><Button variant="secondary" onClick={() => setOpen('disagree')}>It isn&apos;t so</Button><Button onClick={() => setOpen('agree')}>I looked, it&apos;s true</Button></>}
            {r.you.decide && <><Button variant="secondary" onClick={() => setOpen('refuse')}>Refuse</Button><Button onClick={() => setOpen('approve')}>Approve</Button></>}
          </>
        )}
        side={r && (
          <Panel title="Who did what">
            <ul className="space-y-4 text-sm">
              <Person name={r.reportedBy} did="Reported it" at={when(r.createdAt, tz)} note={r.note} />
              {r.witnessedAt && <Person name={r.witness} did={r.witnessAgrees ? 'Looked, and it is true' : "Looked, and doesn't agree"} at={when(r.witnessedAt, tz)} note={r.witnessNote} />}
              {r.decidedAt && r.status !== 'cancelled' && <Person name={r.decidedBy} did={r.status === 'approved' ? 'Approved it' : 'Refused it'} at={when(r.decidedAt, tz)} note={r.decisionNote} />}
              {r.status === 'cancelled' && <Person name={r.decidedBy} did="Took it back" at={when(r.decidedAt!, tz)} />}
            </ul>
          </Panel>
        )}
      >
        {r && (
          <>
            {r.witnessAgrees === false && <Notice tone="bad" title={`${r.witness ?? 'The second person'} doesn't agree`}>{r.witnessNote}</Notice>}
            {r.nobodyToConfirm && <Notice tone="warn">Nobody else at this branch could look at the goods, so it went straight to approval.</Notice>}
            {isOpen && r.you.confirm && <Notice tone="info">Go and look at the goods yourself, then say whether this is true.</Notice>}
            {isOpen && r.you.decide && <Notice tone={r.you.alone ? 'warn' : 'info'}>{r.you.alone ? 'You had a hand in this report. You can decide only because nobody else may. Give somebody else the permission “Approve damage and losses” so two people always look.' : 'Approve only what you believe. Stock changes when you do.'}</Notice>}
            {isOpen && !r.you.confirm && !r.you.decide && <Notice tone="info">Waiting for {waiting}{r.status === 'to_approve' && r.needsOutside && ', from outside this branch'}. {r.type !== 'found' && 'The goods are held meanwhile, so nobody can send them.'}</Notice>}
            {r.status === 'approved' && <Notice tone="ok" title="The stock is put right">{r.adjustment && <>See {s.can('inventory.view') ? <TextLink href={`/stock-adjustments?open=${r.adjustment.id}`}>{r.adjustment.number}</TextLink> : r.adjustment.number}.</>}</Notice>}
            {r.status === 'rejected' && <Notice tone="neutral" title="Refused">Stock stays as it was.</Notice>}
            <Panel title="Goods">
              <ul className="divide-y divide-line text-sm">
                {r.lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-4 py-3">
                    <div className="min-w-0"><p className="font-medium text-fg">{l.product}</p><p className="text-xs text-muted">{l.sku}{l.batch && ` · batch ${l.batch}`}{l.counted !== null && ` · counted ${num(l.counted)} ${l.unit}`}</p></div>
                    <span className={`shrink-0 font-medium tabular-nums ${l.change < 0 ? 'text-bad' : l.change ? 'text-ok' : 'text-muted'}`}>{l.change ? signed(l.change) : 'No change'}{l.change !== 0 && ` ${l.unit}`}</span>
                  </li>
                ))}
              </ul>
            </Panel>
            {r.photos.length > 0 && <Panel title={r.photos.length === 1 ? 'Photo' : 'Photos'}><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{r.photos.map((p, i) => <ReportPhoto key={p} path={`/losses/${r.id}/photos/${p}`} label={`Photo ${i + 1} of ${r.number}`} />)}</div></Panel>}
            <Panel title="Details"><Facts><Fact label="Reason">{r.reason}</Fact><Fact label="Warehouse">{r.location.name}</Fact><Fact label="Note">{r.note}</Fact></Facts></Panel>
          </>
        )}
      </RecordPage>
      {r && open && <StepDialog report={r} step={open} onClose={() => setOpen(null)} onDone={done} />}
    </>
  );
}

const Person = ({ name, did, at, note }: { name: string | null; did: string; at: string; note?: string | null }) => (
  <li>
    <p className="font-medium text-fg">{name ?? 'Somebody from Atlas'}</p>
    <p className="text-xs text-muted">{did} · {at}</p>
    {note && <p className="mt-1 text-fg">{note}</p>}
  </li>
);

/** Only signed-in people may fetch it, so it can't be an ordinary picture address. */
function ReportPhoto({ path, label }: { path: string; label: string }) {
  const [src, setSrc] = useState<string>();
  const [error, setError] = useState('');
  const [big, setBig] = useState(false);
  useEffect(() => {
    let made: string | undefined, live = true;
    fileUrl(path).then((u) => { made = u; if (live) setSrc(u); else URL.revokeObjectURL(u); }, (e) => live && setError(e.message));
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [path]);
  if (error) return <Notice>{error}</Notice>;
  if (!src) return <Skeleton className="aspect-square w-full" />;
  // eslint-disable-next-line @next/next/no-img-element -- a private picture held in this page, nothing to optimise
  const image = (className: string) => <img src={src} alt={label} className={className} />;
  return (
    <>
      <button type="button" onClick={() => setBig(true)} className="overflow-hidden rounded-ctl border border-line focus-visible:outline-2 focus-visible:outline-brand">{image('aspect-square w-full object-cover transition hover:scale-105')}</button>
      <Dialog open={big} onClose={() => setBig(false)} title={label} width="max-w-3xl">{image('max-h-[70vh] w-full rounded-ctl object-contain')}</Dialog>
    </>
  );
}

const STEPS = {
  agree: { title: 'Did you see the goods yourself?', button: 'Yes, it is true', path: 'confirm', body: { agrees: true }, help: 'Your name goes on this report. Somebody else decides after you.', said: 'confirmed', must: false },
  disagree: { title: "What isn't right?", button: 'Send', path: 'confirm', body: { agrees: false }, help: 'The report still goes on, with what you write. The owners of the business are told.', said: 'sent on with your note', must: true },
  approve: { title: 'Approve this report?', button: 'Approve', path: 'decide', body: { approve: true }, help: "Stock changes now. This can't be undone.", said: 'approved. Stock is updated', must: false },
  refuse: { title: 'Refuse this report?', button: 'Refuse', path: 'decide', body: { approve: false }, help: 'Stock stays as it is, and the goods are free to sell again.', said: 'refused', must: true },
};

function StepDialog({ report: r, step, onClose, onDone }: { report: Loss; step: keyof typeof STEPS | 'cancel'; onClose: () => void; onDone: (r: Loss) => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [note, setNote] = useState('');
  const send = (path: string, body: object | undefined, said: string) => run(async () => {
    const next = await api<Loss>(`/losses/${r.id}/${path}`, { method: 'POST', body });
    toast(`${r.number} ${said}.`);
    onDone(next);
  });
  if (step === 'cancel') return <Confirm open onClose={onClose} busy={busy} title={`Take back ${r.number}?`} confirmLabel="Take back" onConfirm={() => send('cancel', undefined, 'taken back')}>{error && <Notice>{error}</Notice>}Nothing changes in stock, and the goods are free again.</Confirm>;
  const x = STEPS[step];
  return (
    <FormDialog title={x.title} submitLabel={x.button} danger={step === 'refuse'} onClose={onClose} onSubmit={() => send(x.path, { ...x.body, note: text(note) ?? undefined }, x.said)} busy={busy} error={error}>
      <p className="text-sm text-muted">{x.help}</p>
      <Textarea label={x.must ? 'Why' : 'Note'} required={x.must} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
