/**
 * One handover's page. Two people count without seeing each other's figures; when they agree the step happens,
 * when they differ both count again. The checker isn't linked to the source record, which shows the planned amounts.
 */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Fact, Facts, FormDialog, Notice, Panel, RecordPage, Steps, Textarea, TextLink, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { day, num, when, words } from '@/lib/format';
import { useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CountDialog } from './count-dialog';
import { usePeople } from './people';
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
  const [open, setOpen] = useState<'count' | 'cancel' | null>(null);
  const load = useCallback(() => api(`/handovers/${id}`).then(setHandover, (e) => setLoadError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  const person = usePeople([h?.makerId, h?.checkerId]);
  const products = useRecords<{ id: string; name: string; unitCode: string }>('/products', s.can('products.view') ? (h?.lines ?? []).map((l) => l.productId) : []);
  const locations = useRecords<{ id: string; name: string }>('/locations', s.can('locations.view') ? [h?.locationId] : []);
  const source = h && SOURCE[h.stage];
  const maker = h?.makerId === s.user.id;
  const showsSource = !!h && (maker || h.status === 'confirmed') && s.moduleOn(source!.module) && s.can(source!.permission);
  const sourceId = h && (h.sourceId ?? h.resultId);
  const sources = useRecords<{ id: string; number: string }>(source?.path ?? '/transfers', showsSource ? [sourceId] : []);

  const isOpen = h?.status === 'awaiting_check' || h?.status === 'recount';
  const counted = (role: string) => h?.counts.some((c) => c.round === h.round && c.role === role);
  const myTurn = !!h && isOpen && (maker ? !counted('maker') && s.canAt('handovers.make', h.branchId) : (!h.checkerId || h.checkerId === s.user.id) && !counted('checker') && s.canAt('handovers.check', h.branchId));
  const nameOf = (l: { productId: string | null; description?: string | null; lineNumber: number }) => (l.productId && products[l.productId]?.name) || l.description || `Line ${l.lineNumber}`;
  const waitingOn = h && (counted('maker') ? (h.checkerId ? person(h.checkerId) : 'someone else') : person(h.makerId));

  return (
    <>
      <RecordPage
        back={{ href: '/handovers', label: 'Handovers' }}
        title={h?.number ?? 'Handover'}
        badge={h && <Badge status={h.status}>{words(h.status)}</Badge>}
        subtitle={h && STAGES[h.stage]}
        error={loadError}
        loading={!h}
        steps={h && h.status !== 'cancelled' && <Steps label="Handover progress" current={isOpen ? 1 : 2} finished={!isOpen} items={[{ label: 'First count', at: when(h.createdAt, s.branding.timezone) }, { label: h.status === 'recount' ? `Recount, round ${h.round}` : 'Second count' }, { label: 'Agreed', at: h.confirmedAt ? when(h.confirmedAt, s.branding.timezone) : undefined }]} />}
        actions={
          <>
            {h && isOpen && s.canAt('handovers.make', h.branchId) && <Button variant="ghost" onClick={() => setOpen('cancel')}>Cancel handover</Button>}
            {myTurn && <Button onClick={() => setOpen('count')}>{h.status === 'recount' ? 'Count again' : 'Enter your count'}</Button>}
          </>
        }
        side={h && (
          <Panel title="Counts">
            <ul className="space-y-4 text-sm">
              {h.counts.map((c) => (
                <li key={`${c.round}${c.role}`}>
                  <p className="font-medium text-fg">{person(c.userId)}</p>
                  <p className="text-xs text-muted">Round {c.round} · {when(c.countedAt, s.branding.timezone)}</p>
                  {c.lines ? c.lines.map((l) => {
                    const line = h.lines.find((x) => x.key === l.key)!;
                    return <p key={l.key} className="mt-1 text-xs text-muted"><span className="tabular-nums text-fg">{num(l.quantity)} {products[line.productId ?? '']?.unitCode}</span> {nameOf(line)}{l.reason && `: ${l.reason}`}</p>;
                  }) : <p className="mt-1 text-xs text-muted">Hidden until the counts agree</p>}
                </li>
              ))}
            </ul>
          </Panel>
        )}
      >
        {h && (
          <>
            {h.status === 'recount' && <Notice tone="warn" title="The counts didn't match">{h.mismatchedLines.map((n) => nameOf(h.lines.find((l) => l.lineNumber === n)!)).join(', ')}. Both people count again. Nothing has moved.</Notice>}
            {isOpen && !myTurn && <Notice tone="info">Waiting for {waitingOn === 'You' ? 'your count' : `${waitingOn} to count`}. Nothing moves until both counts agree.</Notice>}
            {isOpen && myTurn && <Notice tone="info">It&apos;s your turn. Count the goods yourself and enter what you find.</Notice>}
            {h.status === 'confirmed' && <Notice tone="ok" title="Both counts agree">{DONE[h.stage]}</Notice>}
            {h.cancelReason && <Notice tone="neutral" title="Cancelled">{h.cancelReason}</Notice>}
            <Panel title="Details">
              <Facts>
                <Fact label="Where">{h.locationId && locations[h.locationId]?.name}</Fact>
                <Fact label={source!.label}>{sourceId && sources[sourceId] ? <TextLink href={`${source!.page}/${sourceId}`}>{sources[sourceId]!.number}</TextLink> : null}</Fact>
                <Fact label="First count by">{person(h.makerId)}</Fact>
                <Fact label="Second count by">{h.checkerId && person(h.checkerId)}</Fact>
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
          intro="Count the goods yourself. Don't ask what the other person counted."
          submitLabel="Save my count"
          stage={h.stage}
          rows={h.lines.map((l) => ({ key: l.key, label: nameOf(l), unit: products[l.productId ?? '']?.unitCode ?? '' }))}
          onClose={() => setOpen(null)}
          send={async (lines) => {
            try {
              const next = await api<FullHandover>(`/handovers/${h.id}/${maker ? 'recount' : 'check'}`, { method: 'POST', body: { lines } });
              setHandover(next);
              toast(next.status === 'confirmed' ? `Both counts agree. ${DONE[h.stage]}` : 'Your count is saved.');
            } catch (e) {
              // The API saves the count, then answers that the two differ: the page shows what happens next.
              if (!(e instanceof ApiError && e.code === 'COUNTS_DIFFER')) throw e;
              await load();
            }
            setOpen(null);
          }}
        />
      )}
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
