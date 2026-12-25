/** One count of a process, as its own page: whoever counts fills in what is there without being told what should be; whoever approves sees both. */
'use client';
import { EyeOff, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { activeProductsUrl, toProduct } from '@/components/stock/pickers';
import { Badge, Button, Confirm, DataTable, Dialog, Fact, Facts, FormDialog, FormPage, FormSection, Input, Notice, Panel, RecordPage, SearchSelect, Select, Skeleton, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, exactMoney, num, when } from '@/lib/format';
import { number, text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { amount, Gap } from './goods-parts';
import { PAYER, Payer, Plan, RECORDS, RecordType, Sheet, SHEET_TITLE, SheetLine } from './types';

export function CountPage({ runId, countId }: { runId: string; countId: string }) {
  const { data: j, error } = useGet<Plan>(`/process-runs/${runId}`);
  const c = j?.counting?.sheets.find((x) => x.id === countId);
  if (error) return <Notice>{error}</Notice>;
  if (!j) return <Panel><Skeleton className="h-60 w-full" /></Panel>;
  if (!c) return <Notice tone="info" title="This count is no longer there">It was dropped, or the process went on without it. <TextLink href={`/plans/${runId}`}>Back to {j.title}</TextLink></Notice>;
  return j.status === 'running' && c.you.count ? <CountForm j={j} c={c} /> : <CountRecord j={j} c={c} />;
}

const placeOf = (c: Sheet) => (c.kind === 'send' ? `${c.place} to ${c.other}` : c.kind === 'arrive' ? `${c.place}, from ${c.other}` : c.order ? `${c.place}, for ${c.order.number} (${c.order.customer})` : c.place);

// ------------------------------------------------------------------------ counting

interface Row { key: number; line: Omit<SheetLine, 'gap' | 'counted' | 'expected'>; quantity: string; batch: string; expires: string; extra?: boolean }
function CountForm({ j, c }: { j: Plan; c: Sheet }) {
  const everything = useSession().branding.approvals === 'all';
  const router = useRouter();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const back = `/plans/${j.id}`;
  const comesIn = c.kind === 'in';
  const blank = (key: number, line: Row['line'], extra?: boolean): Row => ({ key, line, quantity: '', batch: '', expires: '', extra });
  const { f, set, bind, dirty } = useForm({ rows: c.lines.map((l, i) => blank(i, l)), note: '' });
  const [adding, setAdding] = useState(false);
  const next = () => Math.max(-1, ...f.rows.map((r) => r.key)) + 1;
  const change = (key: number, x: Partial<Row>) => set({ rows: f.rows.map((r) => (r.key === key ? { ...r, ...x } : r)) });
  const batches = (r: Row) => comesIn && j.counting?.comesFrom !== 'stock' && r.line.batched;
  const products = [...new Set(f.rows.map((r) => r.line.productId))];

  const save = () => run(async () => {
    const next = await api<Plan>(`/process-runs/${j.id}/counts/${c.id}/count`, { method: 'POST', body: {
      note: text(f.note), lines: f.rows.map((r) => ({ productId: r.line.productId, quantity: Number(r.quantity), ...(batches(r) && Number(r.quantity) > 0 && { batchNumber: text(r.batch) ?? undefined, expiresAt: r.expires || undefined }) })),
    } });
    const now = next.counting?.sheets.find((x) => x.id === c.id);
    toast(now?.matched ? 'Everything is there. This count is closed.' : now?.you.approve ? 'Saved. Look at it and approve it.' : 'Sent. Somebody else looks at it now.');
    router.push(back);
  });

  return (
    <FormPage back={{ href: back, label: j.title }} title={`Count: ${SHEET_TITLE[c.kind].toLowerCase()}`} submitLabel="Send count" onClose={() => router.push(back)} onSubmit={save} busy={busy} error={error} dirty={dirty}
      summary={<Panel title="How this works"><ol className="list-decimal space-y-2 pl-4 text-sm text-muted"><li>Count what is really there.</li><li>Write it down here. You are not told how many there should be, so nobody can just agree with the system.</li><li>{everything ? 'Somebody else compares and approves. Only then does stock change.' : 'If it is what should be there, the count closes by itself. If not, somebody looks at it first.'}</li></ol></Panel>}
    >
      <Notice tone="info"><span className="flex flex-wrap items-center gap-1.5"><EyeOff aria-hidden className="h-4 w-4 lg:hidden" /><b className="font-medium">{placeOf(c)}.</b> Count everything of these products there. If there is none, write 0.</span></Notice>
      {c.rounds.length > 0 && <Notice tone="warn" title={`${c.rounds.at(-1)!.sentBackBy ?? 'Somebody'} asks for a new count`}>{c.rounds.at(-1)!.why}</Notice>}
      <FormSection title="What you counted">
        <ul className="space-y-4">
          {products.map((id) => {
            const rows = f.rows.filter((r) => r.line.productId === id), { line } = rows[0];
            return (
              <li key={id} className="space-y-3 rounded-ctl border border-line p-4">
                <p className="flex items-center justify-between gap-3 text-sm font-medium text-fg">{line.name}{rows[0].extra && <Button size="icon" variant="ghost" aria-label={`Remove ${line.name}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ rows: f.rows.filter((r) => r.line.productId !== id) })} />}</p>
                {rows.map((r, i) => (
                  <div key={r.key} className="flex flex-wrap items-end gap-3">
                    <div className="w-36"><Input label={`How many (${line.unit})`} aria-label={`How many ${line.name} (${line.unit})${rows.length > 1 ? `, batch ${i + 1}` : ''}`} type="number" inputMode="decimal" required min={0} step="0.001" value={r.quantity} onChange={(e) => change(r.key, { quantity: e.target.value })} /></div>
                    {batches(r) && <div className="w-40"><Input label="Batch number" required={Number(r.quantity) > 0} maxLength={50} value={r.batch} onChange={(e) => change(r.key, { batch: e.target.value })} /></div>}
                    {batches(r) && line.expires && <div className="w-44"><Input label="Expires on" type="date" required={Number(r.quantity) > 0} value={r.expires} onChange={(e) => change(r.key, { expires: e.target.value })} /></div>}
                    {rows.length > 1 && <Button size="icon" variant="ghost" aria-label={`Remove batch ${i + 1} of ${line.name}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ rows: f.rows.filter((x) => x.key !== r.key) })} />}
                  </div>
                ))}
                {batches(rows[0]) && <Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { const at = f.rows.findLastIndex((r) => r.line.productId === id); set({ rows: [...f.rows.slice(0, at + 1), blank(next(), line, rows[0].extra), ...f.rows.slice(at + 1)] }); }}>Another batch</Button>}
              </li>
            );
          })}
        </ul>
        {comesIn && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setAdding(true)}>Something else came too</Button>}
        <Textarea label="Note" rows={2} maxLength={500} placeholder="Two cartons were wet" {...bind('note')} />
      </FormSection>
      <Dialog open={adding} onClose={() => setAdding(false)} title="What else came in?">
        <SearchSelect label="Product" placeholder="Search products" value={null} url={activeProductsUrl} toOption={toProduct} onChange={(p) => {
          setAdding(false);
          if (p && !products.includes(p.id)) set({ rows: [...f.rows, blank(next(), { productId: p.id, name: p.label, unit: p.unitCode, batched: p.isBatchTracked, expires: p.hasExpiry }, true)] });
        }} />
      </Dialog>
    </FormPage>
  );
}

// ------------------------------------------------------------ looking and approving

function CountRecord({ j, c: first }: { j: Plan; c: Sheet }) {
  const s = useSession();
  const router = useRouter();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [c, setC] = useState(first);
  const [box, setBox] = useState<'approve' | 'back' | 'drop' | null>(null);
  const [why, setWhy] = useState('');
  const { currency, timezone: zone } = s.branding;
  const back = `/plans/${j.id}`;
  const live = j.status === 'running';
  const open = (b: typeof box) => { setError(''); setBox(b); };
  const send = (path: string, said: string, body?: object) => run(async () => {
    const next = await api<Plan>(`/process-runs/${j.id}/counts/${c.id}/${path}`, { method: 'POST', body: body ?? {} });
    toast(said);
    setBox(null);
    if (path === 'paid') setC(next.counting!.sheets.find((x) => x.id === c.id)!);
    else router.push(back);
  });
  const record = c.record && (RECORDS as Record<string, (typeof RECORDS)[RecordType] | undefined>)[c.record.type];
  return (
    <>
      <RecordPage back={{ href: back, label: j.title }} title={SHEET_TITLE[c.kind]} subtitle={`${c.step} · ${placeOf(c)}`}
        badge={<Badge tone={c.status === 'approved' ? 'ok' : 'warn'}>{{ open: 'To count', counted: 'To approve', approved: c.matched ? 'Matched' : 'Approved' }[c.status]}</Badge>}
        actions={live && (
          <>
            {c.you.drop && <Button variant="secondary" onClick={() => open('drop')}>Drop this count</Button>}
            {c.you.approve && <Button variant="secondary" onClick={() => { setWhy(''); open('back'); }}>Count again</Button>}
            {c.you.approve && <Button onClick={() => open('approve')}>Approve</Button>}
          </>
        )}
      >
        {error && !box && <Notice>{error}</Notice>}
        {c.you.knows && <Notice tone="info">{c.kind === 'in' ? 'You wrote down how many should come' : 'You counted these goods when they left'}, so somebody else has to count.</Notice>}
        {c.you.own && <Notice tone="info">This is your own count, so somebody else has to approve it.</Notice>}
        {c.status !== 'open' && c.lines.some((l) => l.gap === null) && <Notice tone="info">Some numbers are hidden because you count these goods.</Notice>}
        <Panel title="Expected and counted" pad={false}>
          <DataTable rows={c.lines} rowKey={(l) => l.productId} columns={[
            { key: 'name', header: 'Product', cell: (l) => <><span className="font-medium">{l.name}</span>{l.entries?.some((e) => e.batchNumber) && <span className="block text-xs text-muted">{l.entries.filter((e) => e.quantity > 0).map((e) => `${e.batchNumber}: ${num(e.quantity)}${e.expiresAt ? `, expires ${day(e.expiresAt)}` : ''}`).join(' · ')}</span>}</> },
            { key: 'expected', header: 'Expected', align: 'right', cell: (l) => (l.expected === null ? 'Hidden' : amount(l.expected, l.unit)) },
            { key: 'counted', header: 'Counted', align: 'right', cell: (l) => (l.counted === null ? (c.status === 'open' ? '—' : 'Hidden') : amount(l.counted, l.unit)) },
            { key: 'gap', header: 'Difference', align: 'right', cell: (l) => (l.gap === null && c.status !== 'open' ? 'Hidden' : <Gap gap={l.gap} unit={l.unit} />) },
          ]} />
        </Panel>
        <Panel title="Who and when">
          <Facts>
            <Fact label="Counted by">{c.countedAt && `${c.countedBy ?? 'Someone who left'}, ${when(c.countedAt, zone)}`}</Fact>
            <Fact label="Approved by">{c.matched ? 'Nobody had to: the count matched' : c.approvedAt && `${c.approvedBy ?? 'Someone who left'}, ${when(c.approvedAt, zone)}`}</Fact>
            <Fact label="Note of whoever counted">{c.note}</Fact>
            <Fact label="Why it differs">{c.gapReason}</Fact>
            <Fact label="Who pays">{c.payer && (c.payer === 'business' ? 'The business' : [c.payerName, c.payAmount && exactMoney(c.payAmount, currency), c.paidAt ? `paid ${when(c.paidAt, zone)}` : 'not paid yet'].filter(Boolean).join(', '))}</Fact>
            <Fact label="Worth of what is missing">{c.worth ? exactMoney(c.worth, currency) : null}</Fact>
            <Fact label="Record">{c.record?.number && (record && s.moduleOn(record.module) && s.can(record.permission) ? <TextLink href={record.href(c.record.id)}>{c.record.number}</TextLink> : c.record.number)}</Fact>
          </Facts>
          {c.you.pay && <div className="mt-5"><Button variant="secondary" size="sm" busy={busy} onClick={() => send('paid', c.paidAt ? 'Marked as not paid.' : 'Marked as paid.', { paid: !c.paidAt })}>{c.paidAt ? 'Not paid after all' : 'It was paid'}</Button></div>}
        </Panel>
        {c.rounds.length > 0 && (
          <Panel title="Counted before">
            <ul className="space-y-3 text-sm">
              {c.rounds.map((r) => (
                <li key={r.at}>
                  <p className="font-medium text-fg">{r.lines.map((x) => { const l = c.lines.find((y) => y.productId === x.productId); return `${num(x.counted ?? 0)} ${l?.unit ?? ''} ${l?.name ?? 'something not expected'}`; }).join(', ') || 'Another count'}</p>
                  <p className="text-xs text-muted">{r.by ?? 'Someone who left'}, {when(r.at, zone)}. Sent back by {r.sentBackBy ?? 'someone who left'}: {r.why}</p>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </RecordPage>
      {box === 'approve' && <ApproveDialog c={c} busy={busy} error={error} onClose={() => setBox(null)} onSend={(body) => send('approve', 'Approved.', body)} />}
      {box === 'back' && (
        <FormDialog title="Ask for a new count" submitLabel="Send back" onClose={() => setBox(null)} onSubmit={() => send('send-back', 'Sent back to be counted again.', { why })} busy={busy} error={error}>
          <Textarea label="Why" required minLength={2} maxLength={500} rows={3} placeholder="Please look behind the door too" value={why} onChange={(e) => setWhy(e.target.value)} />
          <p className="text-xs text-muted">Whoever counts reads this. Don&apos;t write how many there should be.</p>
        </FormDialog>
      )}
      <Confirm open={box === 'drop'} onClose={() => setBox(null)} onConfirm={() => send('drop', 'Dropped.')} title="Drop this count?" confirmLabel="Drop it" danger busy={busy}>
        Nothing moves and nothing is counted. {c.kind === 'out' ? 'The order stays as it is.' : 'You can ask for the move again.'}
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}

const DOES: Record<Sheet['kind'], string> = {
  in: 'The counted goods go into stock now.', count: 'Stock is set to what was counted.', send: 'The counted goods leave stock now, and are counted again when they arrive.', arrive: 'The counted goods go into stock here now.', out: 'The counted goods leave now.',
};
function ApproveDialog({ c, busy, error, onClose, onSend }: { c: Sheet; busy: boolean; error: string; onClose: () => void; onSend: (body: object) => void }) {
  const { currency } = useSession().branding;
  const { f, set, bind } = useForm({ gapReason: '', payer: '' as Payer | '', payerName: '', payAmount: '' });
  const gaps = c.lines.filter((l) => l.gap);
  // Fewer going out than asked for stay in the warehouse: nothing is lost.
  const lost = gaps.some((l) => l.gap! < 0) && c.kind !== 'out' && c.kind !== 'send';
  const named = !!f.payer && f.payer !== 'business';
  return (
    <FormDialog title="Approve this count?" submitLabel="Approve" onClose={onClose} busy={busy} error={error}
      onSubmit={() => onSend({ ...(gaps.length && { gapReason: text(f.gapReason) }), ...(lost && { payer: f.payer, ...(named && { payerName: text(f.payerName), payAmount: number(f.payAmount) }) }) })}
    >
      <p className="text-sm text-muted">{DOES[c.kind]} This can&apos;t be undone.</p>
      {gaps.length > 0 && (
        <>
          <ul className="space-y-1 rounded-ctl bg-surface-2 p-3 text-sm">{gaps.map((l) => <li key={l.productId} className="flex justify-between gap-3"><span className="text-fg">{l.name}</span><Gap gap={l.gap} unit={l.unit} /></li>)}</ul>
          <Textarea label="Why does it differ?" required minLength={2} maxLength={500} rows={2} {...bind('gapReason')} />
        </>
      )}
      {lost && (
        <>
          <Select label="Who pays for what is missing?" required value={f.payer} onChange={(e) => set({ payer: e.target.value as Payer })}><option value="">Choose</option>{(Object.keys(PAYER) as Payer[]).map((p) => <option key={p} value={p}>{PAYER[p]}</option>)}</Select>
          {named && <div className="grid gap-4 sm:grid-cols-2"><Input label="Name" required maxLength={150} {...bind('payerName')} /><Input label={`Amount (${currency})`} type="number" min={0} step="0.01" {...bind('payAmount')} /></div>}
        </>
      )}
    </FormDialog>
  );
}
