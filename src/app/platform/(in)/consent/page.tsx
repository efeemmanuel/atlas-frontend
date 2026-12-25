/** What people agree to with a tick box, and who did. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ConsentText } from '@/components/consent/consent-box';
import { ConsentKind } from '@/components/consent/types';
import { ExportMenu } from '@/components/exports/export-button';
import { usePlatform } from '@/components/platform/session';
import { useGet } from '@/components/platform/types';
import { Badge, Button, ChoiceChips, DataTable, Dialog, EmptyState, Notice, PageHeader, Pager, SearchBox, Skeleton, Tabs, Toolbar, useUrlFilters } from '@/components/ui';
import { num, when } from '@/lib/format';
import { useDebounced, useList } from '@/lib/records';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

export default function ConsentPage() {
  const { can } = usePlatform();
  const F = useUrlFilters({ tab: '', q: '', kind: '' });
  const { data, error } = useGet<ConsentKind[]>('/platform/consent');
  return (
    <div>
      <PageHeader title="Consent" subtitle="What people agree to before Atlas uses their data, and who agreed" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="mb-4"><Tabs value={F.values.tab} onChange={(tab) => F.set({ tab, q: '', kind: '' })} items={[{ value: '', label: 'What we ask' }, { value: 'agreed', label: 'Who agreed' }]} /></div>
      {F.values.tab === 'agreed' ? <Agreed kinds={data ?? []} F={F} /> : (
        <div className="space-y-4">
          {!data && !error && <Skeleton className="h-64 w-full" />}
          {data?.map((k) => <Kind key={k.kind} k={k} edit={can('consent.manage')} />)}
        </div>
      )}
    </div>
  );
}

function Kind({ k, edit }: { k: ConsentKind; edit: boolean }) {
  const router = useRouter();
  const [reading, setReading] = useState<ConsentKind['versions'][number]>();
  const now = k.versions[0];
  return (
    <section className="panel p-5" aria-label={k.name}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-fg">{k.name}<Badge tone={now ? 'ok' : 'warn'}>{now ? 'In use' : 'Not asked yet'}</Badge></h2>
          <p className="mt-1 text-sm text-muted">{k.when}</p>
        </div>
        {edit && <Button variant={now ? 'secondary' : 'primary'} onClick={() => router.push(`/platform/consent/${k.kind}`)}>{now ? 'Write a new version' : 'Read and put in use'}</Button>}
      </div>
      {!!k.versions.length && (
        <DataTable rows={k.versions} rowKey={(v) => `${v.version}`} onRowClick={setReading}
          columns={[
            { key: 'version', header: 'Version', cell: (v) => <span className="font-medium text-fg">{v.version ? `Version ${v.version}` : 'First words'}</span> },
            { key: 'title', header: 'Heading', cell: (v) => <span><span className="block text-fg">{v.title}</span>{v.note && <span className="block text-xs text-muted">{v.note}</span>}</span> },
            { key: 'by', header: 'Put in use', cell: (v) => (v.at ? `${v.by ?? 'Somebody from Atlas'}, ${when(v.at, tz)}` : 'Came with Atlas') },
            { key: 'agreed', header: 'Agreed', align: 'right', cell: (v) => num(v.agreed) },
          ]} />
      )}
      {reading && <Dialog open title={reading.title} width="max-w-xl" onClose={() => setReading(undefined)}><ConsentText words={{ ...reading, kind: k.kind }} /></Dialog>}
    </section>
  );
}

interface Row { id: string; kind: string; version: number; name: string; business: string; shipment: string | null; at: string }

function Agreed({ kinds, F }: { kinds: ConsentKind[]; F: { values: { q: string; kind: string }; set: (x: { q?: string; kind?: string }) => void } }) {
  const { can } = usePlatform();
  const { q, kind } = F.values;
  const L = useList<Row>('/platform/consent/agreed', { q: useDebounced(q), kind });
  const nothing = !q && !kind;
  return (
    <div className="panel">
      <Toolbar tiles={false} search={<SearchBox value={q} onChange={(x) => F.set({ q: x })} placeholder="Search people or businesses" />}>
        <ChoiceChips label="What" value={kind} onChange={(x) => F.set({ kind: x })} items={[{ value: '', label: 'Everything' }, ...kinds.map((k) => ({ value: k.kind, label: k.name }))]} />
        {can('consent.export') && <ExportMenu path="/platform/consent/agreed/export" filters={{ q, kind }} count={L.total} />}
      </Toolbar>
        {L.error && <div className="p-4"><Notice>{L.error}</Notice></div>}
        <DataTable rows={L.rows} loading={L.loading} rowKey={(r) => r.id} empty={<EmptyState title={nothing ? 'Nobody has agreed yet' : 'Nothing matches'}>{nothing ? 'Each person who ticks a box shows up here, with the version and the time.' : 'Try another name.'}</EmptyState>}
          columns={[
            { key: 'name', header: 'Who', cell: (r) => <span className="font-medium text-fg">{r.name}</span> },
            { key: 'business', header: 'Business', cell: (r) => r.business },
            { key: 'kind', header: 'Agreed to', cell: (r) => <span><span className="block text-fg">{kinds.find((k) => k.kind === r.kind)?.name ?? r.kind}</span><span className="block text-xs text-muted">{r.version ? `Version ${r.version}` : 'First words'}{r.shipment && `, for delivery ${r.shipment}`}</span></span> },
            { key: 'at', header: 'When', cell: (r) => when(r.at, tz) },
          ]} />
        <Pager page={L.page} limit={L.limit} total={L.total} onChange={L.setPage} />
    </div>
  );
}
