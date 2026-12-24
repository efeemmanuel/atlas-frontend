/**
 * One handover's page. Two people count without seeing each other's figures; when they agree the step happens,
 * when they differ both count again, and if it stays that way a supervisor's own count settles it. The checker isn't linked to the source record, which shows the planned amounts.
 */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Fact, Facts, FormDialog, Notice, Panel, RecordPage, Steps, Textarea, TextLink, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { day, num, when, words } from '@/lib/format';
import { useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CountDialog } from './count-dialog';
import { FullHandover, STAGES } from './types';

const DONE = { production: 'The goods are in stock.', transfer_dispatch: 'The transfer is on its way.', transfer_receive: 'The transfer is received.', shipment_loading: 'The shipment is dispatched.' };
const SOURCE = {
  production: { path: '/production-receipts', page: '/production', label: 'Production record', permission: 'production.view', module: 'production' },
  transfer_dispatch: { path: '/transfers', page: '/transfers', label: 'Transfer', permission: 'transfers.view', module: 'transfers' },
  transfer_receive: { path: '/transfers', page: '/transfers', label: 'Transfer', permission: 'transfers.view', module: 'transfers' },
  shipment_loading: { path: '/shipments', page: '/shipments', label: 'Shipment', permission: 'shipments.view', module: 'shipments' },
};

export function HandoverDetail({ id }: { id: string }) {
  const s = useSession();
  const toast = useToast();
  const [h, setHandover] = useState<FullHandover>();
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState<'count' | 'cancel' | 'swap' | null>(null);
  const load = useCallback(() => api(`/handovers/${id}`).then(setHandover, (e) => setLoadError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  const person = (id: string | null) => (!id ? 'Picked by Atlas' : id === s.user.id ? 'You' : (h?.people[id] ?? 'A colleague'));
  const products = useRecords<{ id: string; name: string; unitCode: string }>('/products', s.can('products.view') ? (h?.lines ?? []).map((l) => l.productId) : []);
  const locations = useRecords<{ id: string; name: string }>('/locations', s.can('locations.view') ? [h?.locationId] : []);
  const source = h && SOURCE[h.stage];
  const maker = h?.makerId === s.user.id;
  const showsSource = !!h && (maker || h.status === 'confirmed') && s.moduleOn(source!.module) && s.can(source!.permission);
  const sourceId = h && (h.sourceId ?? h.resultId);
  const sources = useRecords<{ id: string; number: string }>(source?.path ?? '/transfers', showsSource ? [sourceId] : []);

  const settling = h?.status === 'needs_supervisor';
  const isOpen = h?.status === 'awaiting_check' || h?.status === 'recount' || settling;
  const counted = (role: string) => h?.counts.some((c) => c.round === h.round && c.role === role);
  const myTurn = h?.you.count;
  const nameOf = (l: { productId: string | null; description?: string | null; lineNumber: number }) => (l.productId && products[l.productId]?.name) || l.description || `Line ${l.lineNumber}`;
  const checker = h && (h.checkerId ?? h.pickedId);
  const waitingOn = h && (settling ? 'a supervisor' : counted('maker') ? (checker ? person(checker) : h.picked ? 'the person Atlas picked' : 'someone else') : person(h.makerId));

  return (
    <>
      <RecordPage
        back={{ href: '/handovers', label: 'Handovers' }}
        title={h?.number ?? 'Handover'}
        badge={h && <Badge status={h.status}>{words(h.status)}</Badge>}
        subtitle={h && STAGES[h.stage]}
        error={loadError}
        loading={!h}
        steps={h && h.status !== 'cancelled' && <Steps label="Handover progress" current={isOpen ? 1 : 2} finished={!isOpen} items={[{ label: 'First count', at: when(h.createdAt, s.branding.timezone) }, { label: settling ? 'A supervisor counts' : h.status === 'recount' ? `Recount, round ${h.round}` : 'Second count' }, { label: h.supervisorId ? 'Settled' : 'Agreed', at: h.confirmedAt ? when(h.confirmedAt, s.branding.timezone) : undefined }]} />}
        actions={
          <>
            {h?.you.swap && <Button variant="ghost" onClick={() => setOpen('swap')}>{h.pickedId === s.user.id ? "I can't come" : 'Pick somebody else'}</Button>}
            {h?.you.cancel && <Button variant="ghost" onClick={() => setOpen('cancel')}>Cancel handover</Button>}
            {myTurn && <Button onClick={() => setOpen('count')}>{settling ? 'Count and settle' : h!.status === 'recount' ? 'Count again' : 'Enter your count'}</Button>}
          </>
        }
        side={h && (
          <>
          <Panel title="Counts">
            <ul className="space-y-4 text-sm">
              {h.counts.map((c) => (
                <li key={`${c.round}${c.role}`}>
                  <p className="font-medium text-fg">{person(c.userId)}{c.role === 'supervisor' && <span className="font-normal text-muted">, supervisor</span>}</p>
                  <p className="text-xs text-muted">Round {c.round} · {when(c.countedAt, s.branding.timezone)}</p>
                  {c.lines ? c.lines.map((l) => {
                    const line = h.lines.find((x) => x.key === l.key)!;
                    return <p key={l.key} className="mt-1 text-xs text-muted"><span className="tabular-nums text-fg">{num(l.quantity)} {products[line.productId ?? '']?.unitCode}</span> {nameOf(line)}{l.reason && `: ${l.reason}`}</p>;
                  }) : <p className="mt-1 text-xs text-muted">Hidden until the counts agree</p>}
                </li>
              ))}
            </ul>
          </Panel>
          {h.picks.length > 0 && (
            <Panel title="Picked to check">
              <ul className="space-y-3 text-sm">
                {h.picks.map((p, i) => (
                  <li key={p.at}>
                    <p className="font-medium text-fg">{person(p.userId)}</p>
                    <p className="text-xs text-muted">{when(p.at, s.branding.timezone)}{p.why === 'late' && `, ${person(h.picks[i - 1].userId)} didn't come`}{p.why === 'asked' && `, asked for by ${person(p.by ?? null)}: ${p.note}`}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          </>
        )}
      >
        {h && (
          <>
            {h.status === 'recount' && <Notice tone="warn" title="The counts didn't match">{h.mismatchedLines.map((n) => nameOf(h.lines.find((l) => l.lineNumber === n)!)).join(', ')}. Both people count again. Nothing has moved.</Notice>}
            {settling && <Notice tone="warn" title="The counts stayed different">{h.mismatchedLines.map((n) => nameOf(h.lines.find((l) => l.lineNumber === n)!)).join(', ')}. A supervisor counts now, and that count decides. Nothing has moved.</Notice>}
            {h.you.why && <Notice tone="neutral">{h.you.why}</Notice>}
            {isOpen && !settling && !myTurn && <Notice tone="info">Waiting for {waitingOn === 'You' ? 'your count' : `${waitingOn} to count`}. Nothing moves until both counts agree.</Notice>}
            {isOpen && myTurn && <Notice tone="info">{h.pickedId === s.user.id && !h.checkerId ? 'Atlas picked you for this. ' : "It's your turn. "}Count the goods yourself and enter what you find.</Notice>}
            {h.status === 'confirmed' && h.supervisorId && <Notice tone="warn" title={`Settled by ${person(h.supervisorId).replace(/^You$/, 'you')}`}>{DONE[h.stage]} What they found: {h.supervisorNote}</Notice>}
            {h.status === 'confirmed' && !h.supervisorId && <Notice tone="ok" title="Both counts agree">{DONE[h.stage]}</Notice>}
            {h.cancelReason && <Notice tone="neutral" title="Cancelled">{h.cancelReason}</Notice>}
            <Panel title="Details">
              <Facts>
                <Fact label="Where">{h.locationId && locations[h.locationId]?.name}</Fact>
                <Fact label={source!.label}>{sourceId && sources[sourceId] ? <TextLink href={`${source!.page}/${sourceId}`}>{sources[sourceId]!.number}</TextLink> : null}</Fact>
                <Fact label="First count by">{person(h.makerId)}</Fact>
                <Fact label="Second count by">{h.checkerId ? person(h.checkerId) : isOpen && h.picked ? (h.pickedId ? `${person(h.pickedId)}, picked by Atlas` : 'Picked by Atlas') : null}</Fact>
                <Fact label="Settled by">{h.supervisorId && person(h.supervisorId)}</Fact>
                <Fact label="Batch">{h.payload?.batchNumber}</Fact>
                <Fact label="Made on">{h.payload?.manufacturedAt && day(h.payload.manufacturedAt)}</Fact>
                <Fact label="Expires on">{h.payload?.expiresAt && day(h.payload.expiresAt)}</Fact>
                <Fact label="Produced">{h.payload?.producedAt && day(h.payload.producedAt)}</Fact>
                <Fact label="Shift">{h.payload?.shift}</Fact>
                <Fact label="Production line">{h.payload?.productionLine}</Fact>
                <Fact label="Note">{h.payload?.note}</Fact>
              </Facts>
            </Panel>
            <Panel title="Goods">
              <ul className="divide-y divide-line text-sm">
                {h.lines.map((l) => (
                  <li key={l.key} className="flex justify-between gap-3 py-3">
                    <span className="min-w-0 text-fg">{nameOf(l)}</span>
                    {l.agreed !== undefined && <span className="shrink-0 tabular-nums text-fg">{num(l.agreed)} {products[l.productId ?? '']?.unitCode}</span>}
                  </li>
                ))}
              </ul>
            </Panel>
          </>
        )}
      </RecordPage>
      {h && open === 'count' && (
        <CountDialog
          title={`Your count for ${h.number}`}
          intro={settling ? 'Count the goods yourself. Your figure decides, and the owners of the business see all three.' : "Count the goods yourself. Don't ask what the other person counted."}
          note={settling}
          submitLabel={settling ? 'Settle it' : 'Save my count'}
          stage={h.stage}
          rows={h.lines.map((l) => ({ key: l.key, label: nameOf(l), unit: products[l.productId ?? '']?.unitCode ?? '' }))}
          onClose={() => setOpen(null)}
          send={async (lines, note) => {
            try {
              const next = await api<FullHandover>(`/handovers/${h.id}/${settling ? 'settle' : maker ? 'recount' : 'check'}`, { method: 'POST', body: { lines, ...(settling && { note }) } });
              setHandover(next);
              toast(next.status === 'confirmed' ? `${settling ? 'Settled.' : 'Both counts agree.'} ${DONE[h.stage]}` : 'Your count is saved.');
            } catch (e) {
              // The API saves the count, then answers that the two differ: the page shows what happens next.
              if (!(e instanceof ApiError && e.code === 'COUNTS_DIFFER')) throw e;
              await load();
            }
            setOpen(null);
          }}
        />
      )}
      {h && open === 'swap' && <SwapDialog handover={h} mine={h.pickedId === s.user.id} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); }} />}
      {h && open === 'cancel' && <CancelDialog handover={h} onClose={() => setOpen(null)} onDone={(next) => { setHandover(next); setOpen(null); }} />}
    </>
  );
}

function CancelDialog({ handover: h, onClose, onDone }: { handover: FullHandover; onClose: () => void; onDone: (h: FullHandover) => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [reason, setReason] = useState('');
  const save = () =>
    run(async () => {
      const next = await api<FullHandover>(`/handovers/${h.id}/cancel`, { method: 'POST', body: { reason } });
      toast(`${h.number} cancelled.`);
      onDone(next);
    });
  return (
    <FormDialog title={`Cancel ${h.number}?`} submitLabel="Cancel handover" danger onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">Nothing moves, and both counts are set aside. A new handover can be started.</p>
      <Textarea label="Reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
    </FormDialog>
  );
}

function SwapDialog({ handover: h, mine, onClose, onDone }: { handover: FullHandover; mine: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [reason, setReason] = useState('');
  const save = () =>
    run(async () => {
      await api(`/handovers/${h.id}/swap`, { method: 'POST', body: { reason } });
      toast('Atlas has picked somebody else.');
      onDone();
    });
  return (
    <FormDialog title={mine ? "You can't come?" : 'Pick somebody else?'} submitLabel="Pick somebody else" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">Atlas picks again by chance. The reason is kept with the handover.</p>
      <Textarea label="Why?" required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
    </FormDialog>
  );
}
