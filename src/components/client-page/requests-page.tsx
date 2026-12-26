/** Today, Requests: deliveries clients sent from their own page. The office sets the price and accepts, or says why not. */
'use client';
import { Inbox } from 'lucide-react';
import { useState } from 'react';
import { TodayTabs } from '@/components/cash/panels';
import { FEE_FROM, FeeFrom } from '@/components/cash/types';
import { useLive, withQuery } from '@/components/command/data';
import { toBranch } from '@/components/fleet/branch-field';
import { Button, EmptyState, Fact, Facts, FormDialog, Input, ListSelect, Notice, PageHeader, Panel, Select, Skeleton, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, ago, day, exactMoney, num, todayIn } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Request } from './types';

export function RequestsPage() {
  const s = useSession();
  const [version, setVersion] = useState(0);
  const { data, error } = useLive<{ data: Request[] }>(withQuery('/delivery-requests', { branchId: s.branchId }), 30, version);
  const [accepting, setAccepting] = useState<Request[] | null>(null);
  const [refusing, setRefusing] = useState<Request | null>(null);
  const done = () => { setAccepting(null); setRefusing(null); setVersion((v) => v + 1); };
  const clients = Object.values(Object.groupBy(data?.data ?? [], (r) => r.clientId)) as Request[][];
  const today = todayIn(s.branding.timezone);
  return (
    <div>
      <PageHeader title="Requests" subtitle="Deliveries clients sent you, waiting for your answer" />
      <TodayTabs at="requests" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      {!data && !error && <Panel><Skeleton className="h-40 w-full" /></Panel>}
      {data && !clients.length && <Panel><EmptyState icon={<Inbox />} title="No requests waiting">Give a client the link to their own page: open the client and press “Get the link”. What they send shows here.</EmptyState></Panel>}
      <div className="space-y-4">
        {clients.map((rows) => {
          const mine = rows.filter((r) => s.canAt('shipments.manage', r.branchId));
          return (
            <Panel key={rows[0].clientId} title={<TextLink href={`/customers/${rows[0].clientId}`}>{rows[0].client}</TextLink>} action={mine.length > 1 && <Button size="sm" onClick={() => setAccepting(mine)}>Accept all {mine.length}</Button>}>
              <ul className="divide-y divide-line">
                {rows.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1 basis-80">
                      <Facts>
                        <Fact label="Receiver">{[r.details.receiverName, r.details.receiverPhone].filter(Boolean).join(' · ')}</Fact>
                        <Fact label="Deliver to">{addressLine(r.details.address)}</Fact>
                        <Fact label="Pick up from">{r.details.pickup && addressLine(r.details.pickup)}</Fact>
                        <Fact label="Items">{r.details.items.map((i) => `${num(i.quantity)} ${i.description}`).join(', ')}</Fact>
                        <Fact label="Deliver on">{r.details.deliverOn && (r.details.deliverOn === today ? 'Today' : day(r.details.deliverOn))}</Fact>
                        <Fact label="Collect for the goods">{!!r.details.collectGoods && exactMoney(r.details.collectGoods, s.branding.currency)}</Fact>
                        <Fact label="Who pays the delivery">{r.details.feeFrom && (r.details.feeFrom === 'paid' ? 'They say they pay now' : FEE_FROM[r.details.feeFrom])}</Fact>
                        <Fact label="Note">{r.details.note}</Fact>
                      </Facts>
                      <p className="mt-2 text-xs text-muted">Sent {ago(r.at)}</p>
                    </div>
                    {mine.includes(r) && <div className="flex gap-2"><Button size="sm" variant="ghost" aria-label={`Refuse the delivery to ${r.details.receiverName}`} onClick={() => setRefusing(r)}>Refuse</Button><Button size="sm" variant="secondary" aria-label={`Accept the delivery to ${r.details.receiverName}`} onClick={() => setAccepting([r])}>Accept</Button></div>}
                  </li>
                ))}
              </ul>
            </Panel>
          );
        })}
      </div>
      {accepting && <AcceptDialog rows={accepting} onClose={() => setAccepting(null)} onDone={done} />}
      {refusing && <RefuseDialog row={refusing} onClose={() => setRefusing(null)} onDone={done} />}
    </div>
  );
}

function AcceptDialog({ rows, onClose, onDone }: { rows: Request[]; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const prices = s.can('private.prices');
  const branches = s.branches.filter((b) => b.status === 'active' && s.canAt('shipments.manage', b.id));
  const asked = new Set(rows.map((r) => r.details.feeFrom ?? 'paid'));
  const one = asked.size === 1 ? [...asked][0] : null;
  const { f, set, bind } = useForm({ charge: '', feeFrom: (one ?? '') as FeeFrom | '', branchId: branches.some((b) => b.id === rows[0].branchId) ? rows[0].branchId : (branches[0]?.id ?? '') });
  const payers = (Object.keys(FEE_FROM) as FeeFrom[]).filter((k) => k !== 'goods' || rows.every((r) => r.details.collectGoods));
  const atDoor = ['receiver', 'goods'].includes(f.feeFrom) || (!f.feeFrom && rows.some((r) => ['receiver', 'goods'].includes(r.details.feeFrom ?? '')));
  const save = () => run(async () => {
    const r = await api<{ count: number; deliveries: { number: string }[] }>('/delivery-requests/accept', { method: 'POST', body: { ids: rows.map((x) => x.id), branchId: f.branchId, ...(prices && Number(f.charge) > 0 && { charge: Number(f.charge) }), ...(prices && f.feeFrom && { feeFrom: f.feeFrom }) } });
    toast(r.count === 1 ? `${r.deliveries[0].number} is on today's list. Choose who carries it next.` : `${r.count} deliveries accepted. Choose who carries them next.`);
    onDone();
  });
  return (
    <FormDialog title={rows.length === 1 ? `Accept the delivery to ${rows[0].details.receiverName}` : `Accept ${rows.length} deliveries of ${rows[0].client}`} onClose={onClose} onSubmit={save} submitLabel="Accept" busy={busy} error={error}>
      {prices ? (
        <>
          <Input label={`Price of ${rows.length === 1 ? 'the delivery' : 'each delivery'} (${s.branding.currency})`} type="number" inputMode="decimal" min={0} step="0.01" required={atDoor} help={atDoor ? undefined : 'You can also set it later.'} {...bind('charge')} />
          <Select label="Who pays it" value={f.feeFrom} onChange={(e) => set({ feeFrom: e.target.value as FeeFrom })}>{!one && <option value="">As they asked for each</option>}{payers.map((k) => <option key={k} value={k}>{FEE_FROM[k]}</option>)}</Select>
          {f.feeFrom === 'paid' && <Notice tone="warn">Check that the money came in first. Atlas will not ask {rows[0].client} for it again.</Notice>}
        </>
      ) : <p className="text-sm text-muted">Somebody who sees prices can add the price later.</p>}
      {branches.length > 1 && <ListSelect label="Branch that delivers" required options={branches.map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId })} />}
    </FormDialog>
  );
}

function RefuseDialog({ row, onClose, onDone }: { row: Request; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, bind } = useForm({ reason: '' });
  const save = () => run(async () => { await api(`/delivery-requests/${row.id}/refuse`, { method: 'POST', body: { reason: f.reason.trim() } }); toast('Refused. They see your reason on their page.'); onDone(); });
  return (
    <FormDialog title={`Refuse the delivery to ${row.details.receiverName}?`} onClose={onClose} onSubmit={save} submitLabel="Refuse" danger busy={busy} error={error}>
      <Textarea label="Why" required rows={2} maxLength={300} help={`${row.client} reads this.`} {...bind('reason')} />
    </FormDialog>
  );
}
