/** The outside services a business can use, by kind: which one is in use, and whether it works. Each opens on its own page. */
'use client';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HealthBadge, UseBadge } from '@/components/integrations/badges';
import { Kind, KINDS, permissionFor, Service } from '@/components/integrations/types';
import { EmptyState, Notice, PageHeader, SearchBox, Skeleton, Tabs, useUrlFilters } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useSession } from '@/lib/session';

export default function IntegrationsPage() {
  const F = useUrlFilters({ q: '', kind: '' });
  const [list, setList] = useState<Service[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    api<Service[]>('/integrations').then(setList, (e) => setError(e.message));
  }, []);
  const q = F.values.q.toLowerCase();
  const found = (list ?? []).filter((x) => `${x.label} ${KINDS[x.kind].title} ${KINDS[x.kind].usedFor}`.toLowerCase().includes(q));
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => !F.values.kind || F.values.kind === k);
  const shown = kinds.map((kind) => ({ kind, services: found.filter((x) => x.kind === kind) })).filter((g) => g.services.length);
  return (
    <div>
      <PageHeader title="Integrations" subtitle="The outside services your business uses, and whether they are working" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={F.values.kind} onChange={(kind) => F.set({ kind })} items={[{ value: '', label: 'All' }, ...(Object.keys(KINDS) as Kind[]).map((k) => ({ value: k as string, label: KINDS[k].title }))]} />
        <SearchBox value={F.values.q} onChange={(v) => F.set({ q: v })} placeholder="Search services" />
      </div>
      {!list && !error && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-44 w-full" />)}</div>}
      {list && !shown.length && <div className="panel"><EmptyState title="No service matches">Try another word, or choose All.</EmptyState></div>}
      <div className="space-y-7">
        {shown.map(({ kind, services }) => {
          const { title, usedFor, icon: Icon } = KINDS[kind];
          return (
            <section key={kind} aria-label={title}>
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-ctl bg-brand text-brand-fg"><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
                <div>
                  <h2 className="text-sm font-semibold text-fg">{title}</h2>
                  <p className="text-xs text-muted">Used for: {usedFor}</p>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{services.toSorted((a, b) => rank(a) - rank(b)).map((x) => <Card key={x.key} service={x} />)}</div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** What is in use first, then what is saved. */
const rank = (x: Service) => (x.connection?.live || x.atlasDefault ? 0 : x.connection ? 1 : 2);

function Card({ service: x }: { service: Service }) {
  const s = useSession();
  const c = x.connection;
  return (
    <Link href={`/integrations/${x.key}`} className="panel group flex min-h-40 flex-col p-5 outline-none transition hover:shadow-[var(--shadow)] focus-visible:ring-2 focus-visible:ring-brand">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-fg">{x.label}</h3>
        <UseBadge service={x} />
      </div>
      <div className="mt-3 flex-1 text-sm text-muted">
        {c ? (
          <>
            <HealthBadge connection={c} />
            <p className="mt-2 text-xs">{c.lastTestedAt ? `Last checked ${when(c.lastTestedAt, s.branding.timezone)}` : 'Send a test to make sure it works.'}</p>
          </>
        ) : x.atlasDefault ? 'Atlas sends for you until you connect your own account.' : 'Connect your own account with this service.'}
      </div>
      <p className="mt-4 flex items-center gap-1 text-sm font-medium text-fg">{c ? 'View connection' : s.can(permissionFor(x.kind)) ? 'Connect' : 'View'}<ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden /></p>
    </Link>
  );
}
