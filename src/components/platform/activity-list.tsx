/** What platform admins did, day by day: who, what, where, and what changed. Everywhere, for one business, or for one person. */
'use client';
import { ArrowRight, Building2, ChevronRight, CirclePause, CreditCard, DoorOpen, KeyRound, Layers, LifeBuoy, LucideIcon, ShieldAlert, SquarePen, UsersRound } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { DataTable, Drawer, EmptyState, Fact, Notice, Pager, Skeleton, TextLink } from '@/components/ui';
import { clock, todayIn, when } from '@/lib/format';
import { useList } from '@/lib/records';
import { usePlatform } from './session';

interface Change { label: string; from?: string; to?: string; added?: string[]; removed?: string[] }
export type Kind = 'trouble' | 'signin' | 'visits' | 'businesses' | 'billing' | 'catalog' | 'support' | 'team' | 'inside';
export interface Entry {
  id: string; at: string; action: string; kind: Kind; entityType: string | null; entityId: string | null; tenantId: string | null; tenant: string | null; adminId: string; admin: string;
  /** What it was done to: a name, a number or an email. */
  subject: string | null; changes: Change[];
  /** After the person's name; {it} is the subject, {biz} the business. */
  did: string; email: string; ip: string | null;
}

export const KINDS: Record<Kind, { label: string; I: LucideIcon; look: string }> = {
  trouble: { label: 'Sign-in trouble', I: ShieldAlert, look: 'bg-bad/12 text-bad' },
  businesses: { label: 'Businesses', I: Building2, look: 'bg-brand-soft text-fg' },
  visits: { label: 'Visits', I: DoorOpen, look: 'bg-info/12 text-info' },
  inside: { label: 'Inside a business', I: SquarePen, look: 'bg-warn/12 text-warn' },
  billing: { label: 'Billing', I: CreditCard, look: 'bg-ok/12 text-ok' },
  catalog: { label: 'Packs and plans', I: Layers, look: 'bg-brand-soft text-fg' },
  support: { label: 'Support', I: LifeBuoy, look: 'bg-info/12 text-info' },
  team: { label: 'Atlas team', I: UsersRound, look: 'bg-brand-soft text-fg' },
  signin: { label: 'Sign-ins', I: KeyRound, look: 'bg-muted/15 text-muted' },
};

export const PLACE: Record<string, { to: string; needs: string }> = {
  billing_invoice: { to: '/platform/billing', needs: 'billing.view' },
  support_request: { to: '/platform/support', needs: 'support.view' },
  platform_admin: { to: '/platform/team', needs: 'team.view' },
  platform_role: { to: '/platform/roles', needs: 'team.view' },
};

/** The same thing done again and again, with nothing else to tell, is one line. */
function grouped(rows: Entry[]) {
  const days: { day: string; items: { entry: Entry; times: number }[] }[] = [];
  for (const e of rows) {
    const day = new Intl.DateTimeFormat('en-CA').format(new Date(e.at));
    if (days.at(-1)?.day !== day) days.push({ day, items: [] });
    const items = days.at(-1)!.items, last = items.at(-1);
    const again = last && last.entry.action === e.action && last.entry.adminId === e.adminId && last.entry.tenantId === e.tenantId && last.entry.subject === e.subject && JSON.stringify(last.entry.changes) === JSON.stringify(e.changes);
    if (again) last.times++;
    else items.push({ entry: e, times: 1 });
  }
  return days;
}
const long = (day: string, today: string) => {
  const date = new Date(`${day}T00:00:00Z`);
  const ago = Math.round((Date.parse(`${today}T00:00:00Z`) - date.getTime()) / 86_400_000);
  const said = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC', ...(day.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) }).format(date);
  return ago === 0 ? `Today, ${said}` : ago === 1 ? `Yesterday, ${said}` : said;
};

/** The days themselves. `filters` are sent to the API as they are. */
export function ActivityFeed({ filters, empty, noName, table }: { filters: Record<string, string>; empty?: ReactNode; noName?: boolean; table?: boolean }) {
  const [opened, setOpened] = useState<Entry | null>(null);
  const list = useList<Entry>('/platform/activity', filters, 30);
  const today = todayIn();
  if (list.error) return <div className="p-4"><Notice>{list.error}</Notice></div>;
  if (!list.rows) return <div className="space-y-5 p-5" aria-busy>{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex gap-4"><Skeleton className="h-9 w-9 shrink-0" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></div>)}</div>;
  return (
    <>
      {!list.rows.length && (empty ?? <EmptyState title="Nothing yet">What platform admins do shows here.</EmptyState>)}
      {!table && grouped(list.rows).map(({ day, items }) => (
        <section key={day} aria-label={long(day, today)} className="border-t border-line first:border-t-0">
          <h3 className="px-5 pb-1 pt-4 text-xs font-semibold text-muted">{long(day, today)}</h3>
          <ol className="px-5 pb-3">
            {items.map(({ entry, times }, i) => <Line key={entry.id} entry={entry} times={times} last={i === items.length - 1} noName={noName} onOpen={() => setOpened(entry)} />)}
          </ol>
        </section>
      ))}
      {table && !!list.rows.length && (
        <DataTable
          rows={list.rows}
          rowKey={(e) => e.id}
          onRowClick={setOpened}
          columns={[
            { key: 'at', header: 'When', className: 'whitespace-nowrap tabular-nums', cell: (e) => when(e.at) },
            { key: 'who', header: 'Who', cell: (e) => <span className="font-medium">{e.admin}</span> },
            { key: 'kind', header: 'Type', cell: (e) => <span className="whitespace-nowrap">{KINDS[e.kind].label}</span> },
            { key: 'what', header: 'What happened', cell: (e) => <><Said entry={e} noName /><Changes changes={e.changes} /></> },
            { key: 'ip', header: 'Internet address', cell: (e) => e.ip ?? '—' },
          ]}
        />
      )}
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      <Details entry={opened} onClose={() => setOpened(null)} />
    </>
  );
}

/** The sentence of an entry, with links to what the reader may open. */
function Said({ entry: e, noName }: { entry: Entry; noName?: boolean }) {
  const { can } = usePlatform();
  const place = e.entityType && !e.action.endsWith('_deleted') ? PLACE[e.entityType] : undefined;
  const biz = !e.tenant ? <b className="font-semibold">a business</b> : can('businesses.view') ? <TextLink href={`/platform/tenants/${e.tenantId}`}>{e.tenant}</TextLink> : <b className="font-semibold">{e.tenant}</b>;
  const it = e.subject && (place && e.entityId && can(place.needs) ? <TextLink href={`${place.to}/${e.entityId}`}>{e.subject}</TextLink> : <b className="font-semibold">{e.subject}</b>);
  const said = e.did;
  // Nothing to name: "unlocked someone", but "created the order".
  const words = (it ? said : said.replace(' {it}', '')).split(/(\{it\}|\{biz\})/);
  if (noName) words[0] = words[0].replace(/^./, (c) => c.toUpperCase());
  return (
    <>
      {!noName && <b className="font-semibold">{e.admin} </b>}
      {words.map((w, i) => <span key={i}>{w === '{it}' ? it : w === '{biz}' ? biz : w}</span>)}
      {e.tenant && !said.includes('{biz}') && <> in {biz}</>}
    </>
  );
}

function Mark({ entry: e }: { entry: Entry }) {
  const { I, look } = e.action === 'platform.tenant_suspended' ? { I: CirclePause, look: 'bg-bad/12 text-bad' } : KINDS[e.kind];
  return <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${look}`}><I role="img" aria-label={KINDS[e.kind].label} className="h-[18px] w-[18px]" /></span>;
}

function Line({ entry: e, times, last, noName, onOpen }: { entry: Entry; times: number; last: boolean; noName?: boolean; onOpen: () => void }) {
  return (
    <li className="group relative flex gap-4 pt-2.5">
      {!last && <span aria-hidden className="absolute -bottom-2 left-[17.5px] top-12 w-px bg-muted/25" />}
      <Mark entry={e} />
      <div className="flex min-w-0 flex-1 items-start justify-between gap-3 pb-2.5">
        <div className="min-w-0 pt-1.5">
          <p className="break-words text-sm leading-6 text-fg">
            <Said entry={e} noName={noName} />
            {times > 1 && <span className="ml-2 whitespace-nowrap rounded-full bg-muted/15 px-2 py-0.5 text-xs font-medium text-fg">{times} times</span>}
          </p>
          <Changes changes={e.changes} />
        </div>
        <button type="button" onClick={onOpen} aria-label={`Details, ${when(e.at)}`} className="mt-1 flex shrink-0 items-center gap-1 rounded-ctl py-1 pl-2 pr-1 text-xs tabular-nums text-muted outline-none transition hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-brand">
          <time dateTime={e.at}>{times > 1 && 'Last at '}{clock(e.at)}</time><ChevronRight aria-hidden className="h-3.5 w-3.5 print:hidden" />
        </button>
      </div>
    </li>
  );
}

/** Everything about one entry. */
function Details({ entry: e, onClose }: { entry: Entry | null; onClose: () => void }) {
  return (
    <Drawer open={!!e} onClose={onClose} title="What happened">
      {e && (
        <div className="space-y-6 text-sm">
          <div className="flex gap-3"><Mark entry={e} /><p className="pt-1.5 leading-6 text-fg"><Said entry={e} /></p></div>
          {!!e.changes.length && <section><h3 className="font-semibold text-fg">What changed</h3><Changes changes={e.changes} whole /></section>}
          <dl className="grid grid-cols-2 gap-4">
            <Fact label="When">{when(e.at)}</Fact>
            <Fact label="Type">{KINDS[e.kind].label}</Fact>
            <Fact label="Who">{e.admin}</Fact>
            <Fact label="Email">{e.email}</Fact>
            <Fact label="Business">{e.tenant}</Fact>
            <Fact label="Internet address">{e.ip}</Fact>
          </dl>
        </div>
      )}
    </Drawer>
  );
}

const FEW = 4;
function Changes({ changes, whole = false }: { changes: Change[]; whole?: boolean }) {
  const [all, setAll] = useState(whole);
  if (!changes.length) return null;
  // Long lists (a role with every permission) are cut too, until someone asks.
  const cut = (x: string[] = []) => (all ? x : x.slice(0, FEW));
  const hidden = Math.max(0, changes.length - FEW) + changes.slice(0, FEW).reduce((n, c) => n + Math.max(0, (c.added?.length ?? 0) - FEW) + Math.max(0, (c.removed?.length ?? 0) - FEW), 0);
  return (
    <>
      <dl className="mt-1 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
        {(all ? changes : changes.slice(0, FEW)).map((c) => (
          <div key={c.label} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <dt className="text-muted">{c.label}</dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-1.5 text-fg">
              {c.from !== undefined && <><span className="break-words text-muted">{c.from}</span><ArrowRight role="img" aria-label="became" className="h-3.5 w-3.5 shrink-0 text-muted" /></>}
              {c.to !== undefined && <span className="min-w-0 break-words font-medium">{c.to}</span>}
              {cut(c.added).map((x) => <span key={`+${x}`} className="rounded-full bg-ok/12 px-2 py-0.5 text-xs font-medium"><span className="text-ok">Added</span> {x}</span>)}
              {cut(c.removed).map((x) => <span key={`-${x}`} className="rounded-full bg-bad/10 px-2 py-0.5 text-xs font-medium"><span className="text-bad">Removed</span> {x}</span>)}
            </dd>
          </div>
        ))}
      </dl>
      {!whole && (hidden > 0 || all) && <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="mt-1.5 rounded text-xs font-medium text-fg underline decoration-brand decoration-2 underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-brand">{all ? 'Show less' : `Show ${hidden} more`}</button>}
    </>
  );
}

export function ActivityList({ tenantId, adminId }: { tenantId?: string; adminId?: string }) {
  return <section className="panel"><ActivityFeed filters={{ tenantId: tenantId ?? '', adminId: adminId ?? '' }} noName={!!adminId} /></section>;
}
