/** Early warnings: what Atlas noticed in the records, why, and what to do about it. Fixed rules find them, people close them. */
'use client';
import { ArrowRight, CircleCheckBig, OctagonAlert, RefreshCw, ShieldAlert, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { withQuery } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { Model } from '@/components/three/lazy';
import { Badge, Button, EmptyState, FormDialog, Notice, PageHeader, Panel, Segmented, Skeleton, StatCard, StatStrip, Textarea, useToast, useUrlFilters } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Area, AREAS, useAssistantRights, Warning, Warnings } from './types';

export function WarningsPage() {
  const s = useSession();
  const rights = useAssistantRights();
  const toast = useToast();
  const F = useUrlFilters({ show: 'open', area: '' });
  const show = F.values.show === 'closed' ? 'closed' : 'open';
  const { data: d, error, reload } = useGet<Warnings>(withQuery('/warnings', { status: show, branchId: s.branchId }));
  const look = useSave();
  // Each pack watches its own part; the switch shows only when there is more than one.
  const areas = (Object.keys(AREAS) as Area[]).filter((a) => a === 'logistics' ? s.moduleOn('shipments') : a === 'supply_chain' ? s.moduleOn('inventory') : s.moduleOn('analytics') || s.moduleOn('invoices'));
  const area = areas.find((a) => a === F.values.area);
  const rows = d?.data.filter((w) => !area || w.area === area) ?? [];
  const [closing, setClosing] = useState<Warning>();
  return (
    <div>
      <PageHeader title="Early warnings" subtitle={d?.lookedAt ? `Atlas looks through your records every morning. Last time: ${ago(d.lookedAt)}` : 'Atlas looks through your records every morning'}
        actions={rights.close && <Button variant="secondary" busy={look.busy} icon={<RefreshCw className="h-4 w-4" />} onClick={() => look.run(async () => { await api('/warnings/look', { method: 'POST' }); reload(); toast('Looked through everything again.'); })}>Look again now</Button>} />
      <StatStrip>
        <StatCard label="To look at" value={d?.counts.open ?? '—'} icon={<ShieldAlert />} hint="Open now" />
        <StatCard label="Serious" value={d?.counts.bad ?? '—'} icon={<OctagonAlert />} tone={d?.counts.bad ? 'bad' : undefined} hint="Of those" />
        <StatCard label="Closed by people" value={d?.counts.handled ?? '—'} icon={<CircleCheckBig />} hint="In the last 30 days" />
      </StatStrip>
      <div className="mb-4 flex flex-wrap gap-3"><Segmented label="Which warnings" value={show} onChange={(x) => F.set({ show: x })} items={[{ value: 'open', label: 'To look at' }, { value: 'closed', label: 'Closed' }]} />
        {areas.length > 1 && <Segmented label="Part of the business" value={area ?? ''} onChange={(x) => F.set({ area: x })} items={[{ value: '', label: 'All' }, ...areas.map((a) => ({ value: a, label: AREAS[a] }))]} />}
      </div>
      {(error || look.error) && <div className="mb-4"><Notice>{error || look.error}</Notice></div>}
      {!d && !error && <div className="space-y-3">{[0, 1, 2].map((i) => <Panel key={i}><Skeleton className="h-20 w-full" /></Panel>)}</div>}
      {d && !rows.length && <Panel><EmptyState art={<Model kind="warehouse" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={show === 'open' ? 'Nothing to worry about' : 'Nothing closed yet'}>{show === 'open' ? 'Atlas warns you when goods keep going missing, costs rise, stock runs out or money was never asked for.' : 'Warnings somebody closed, or that ended by themselves, come here.'}</EmptyState></Panel>}
      <ul className="space-y-3">{rows.map((w) => <li key={w.id}><WarningCard w={w} zone={s.branding.timezone} onClose={rights.close ? () => setClosing(w) : undefined} /></li>)}</ul>
      {closing && <CloseIt w={closing} onClose={() => setClosing(undefined)} onDone={() => { setClosing(undefined); reload(); toast('Warning closed.'); }} />}
    </div>
  );
}

function WarningCard({ w, zone, onClose }: { w: Warning; zone?: string; onClose?: () => void }) {
  const open = w.status === 'open', Icon = !open ? CircleCheckBig : w.tone === 'bad' ? OctagonAlert : TriangleAlert;
  return (
    <Panel>
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <span aria-hidden className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl bg-surface-2 ${!open ? 'text-ok' : w.tone === 'bad' ? 'text-bad' : 'text-warn'}`}><Icon className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-fg">{w.title}</h2>
            <Badge tone={!open ? 'neutral' : w.tone}>{!open ? (w.status === 'gone' ? 'Ended by itself' : 'Closed') : w.tone === 'bad' ? 'Serious' : 'Watch'}</Badge>
            <Badge dot={false}>{AREAS[w.area]}</Badge>
            {w.branch && <Badge dot={false}>{w.branch}</Badge>}
          </div>
          <p className="text-sm text-muted">{w.why}</p>
          {open && w.next && <p className="text-sm text-fg"><span className="font-medium">What to do: </span>{w.next}</p>}
          {w.note && <p className="rounded-ctl bg-surface-2 p-3 text-sm text-fg"><span className="font-medium">{w.handledBy ?? 'Somebody'} found: </span>{w.note}</p>}
          <p className="text-xs text-muted">{open ? `First seen ${when(w.firstSeenAt, zone)}` : w.closedAt && `Closed ${when(w.closedAt, zone)}`}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {open && onClose && <Button size="sm" variant="ghost" onClick={onClose}>Close it</Button>}
          <Link href={w.href} className="inline-flex items-center gap-1 px-2 py-1.5 text-sm font-medium text-brand hover:underline">See the records <ArrowRight aria-hidden className="h-3.5 w-3.5" /></Link>
        </div>
      </div>
    </Panel>
  );
}

function CloseIt({ w, onClose, onDone }: { w: Warning; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const { busy, error, run } = useSave();
  return (
    <FormDialog title="Close this warning" onClose={onClose} submitLabel="Close it" busy={busy} error={error} onSubmit={() => run(async () => { await api(`/warnings/${w.id}/handle`, { method: 'POST', body: { note } }); onDone(); })}>
      <p className="text-sm text-muted">{w.title}</p>
      <Textarea label="What did you find?" rows={3} required minLength={5} maxLength={500} autoFocus value={note} onChange={(e) => setNote(e.target.value)} help="Everybody who sees this warning can read it. It stays quiet for two weeks; after that it comes back if it still happens." />
    </FormDialog>
  );
}
