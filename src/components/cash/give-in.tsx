/** A driver is back with cash: which deliveries it is for, and what was counted. Where the business wants it, somebody else counts it again afterwards. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Checkbox, Fact, Facts, FormPage, FormSection, Input, Notice, Panel, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, when } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Collection, FullCashHandover } from './types';

export function GiveInForm({ driver, carrier, name, onClose, onSaved }: { driver?: string; carrier?: string; name: string; onClose: () => void; onSaved: (id: string) => void }) {
  const s = useSession();
  const toast = useToast();
  const who = driver ? { driverId: driver } : { carrier: carrier ?? '' };
  const { data, error: failed } = useGet<{ data: Collection[] }>(`/cash/collections?${new URLSearchParams({ show: 'driver', limit: '300', ...(driver ? { driverId: driver } : { carrier: carrier ?? '' }), ...(s.branchId && { branchId: s.branchId }) })}`);
  const [off, setOff] = useState<string[]>([]);
  const { f, bind, dirty } = useForm({ counted: '', note: '' });
  const { busy, error, run } = useSave();
  const rows = data?.data ?? [];
  // One branch at a time: each looks after its own cash.
  const branch = rows[0]?.branchId, mine = rows.filter((c) => c.branchId === branch);
  const chosen = mine.filter((c) => !off.includes(c.id));
  const cur = rows[0]?.currency ?? s.branding.currency;
  const total = Math.round(chosen.reduce((n, c) => n + (c.collected ?? 0) * 100, 0)) / 100;
  const counted = Number(f.counted), diff = f.counted === '' ? 0 : Math.round((counted - total) * 100) / 100;

  const save = () => run(async () => {
    const h = await api<FullCashHandover>('/cash/handovers', { method: 'POST', body: { ...who, collections: chosen.map((c) => c.id), counted, ...(f.note.trim() && { note: f.note.trim() }) } });
    toast(h.status === 'confirmed' ? `${h.number} is in the office.` : h.you.confirm ? `${h.number} saved. Count it once more.` : `${h.number} saved. Somebody else counts it now.`);
    onSaved(h.id);
  });
  const summary = (
    <Panel title="This hand-over">
      <Facts>
        <Fact label="From">{name}</Fact>
        <Fact label="Deliveries">{chosen.length}</Fact>
        <Fact label="Should be">{exactMoney(total, cur)}</Fact>
        <Fact label="Counted">{f.counted !== '' && exactMoney(counted, cur)}</Fact>
        <Fact label={diff < 0 ? 'Missing' : 'Too much'}>{diff !== 0 && exactMoney(Math.abs(diff), cur)}</Fact>
      </Facts>
    </Panel>
  );
  return (
    <FormPage back={{ href: '/today/cash', label: 'Cash' }} title={`Take cash from ${name}`} submitLabel="Save my count" onClose={onClose} onSubmit={save} busy={busy || !chosen.length} error={error || failed} dirty={dirty} summary={summary}>
      <FormSection title="Which deliveries" hint="Take away the tick from those they keep for later.">
        {!data && !failed && <Skeleton className="h-24 w-full" />}
        {data && !mine.length && <Notice tone="info">{name} holds no cash any more.</Notice>}
        {mine.length < rows.length && <Notice tone="info">They also hold cash from another branch. Take that separately.</Notice>}
        <ul className="divide-y divide-line">
          {mine.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-4 py-3">
              <Checkbox label={c.receiver ?? c.shipment} help={[c.shipment, when(c.at, s.branding.timezone), c.note].filter(Boolean).join(' · ')} checked={!off.includes(c.id)} onChange={(e) => setOff(e.target.checked ? off.filter((o) => o !== c.id) : [...off, c.id])} />
              <span className="shrink-0 text-sm tabular-nums text-fg">{exactMoney(c.collected ?? 0, c.currency)}</span>
            </li>
          ))}
        </ul>
      </FormSection>
      <FormSection title="Count the money" hint="With the driver beside you.">
        <div className="grid gap-4 sm:grid-cols-2"><Input label={`You counted (${cur})`} type="number" required min={0} step="0.01" inputMode="decimal" {...bind('counted')} /></div>
        {diff < 0 && <Notice tone="warn" title={`${exactMoney(-diff, cur)} is missing.`}>It stays on {name} until they bring it.</Notice>}
        {diff > 0 && <Notice tone="warn" title={`${exactMoney(diff, cur)} too much.`}>Count again, or look whether a delivery has a wrong amount.</Notice>}
        <Textarea label="Note (optional)" rows={2} maxLength={500} {...bind('note')} />
      </FormSection>
      <div className="lg:hidden">{summary}</div>
    </FormPage>
  );
}
