/** What a customer sees of a plan the business shared. No session here; the token is the key. */
'use client';
import { Mail, Phone } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { useLive } from '@/components/command/data';
import { EmptyState, Notice, Panel, Skeleton, Track } from '@/components/ui';
import { DEFAULT_BRAND } from '@/lib/appearance';
import { day, when } from '@/lib/format';

interface Shared {
  business: { name: string; logoUrl: string | null; brandColor: string | null; phone: string | null; email: string | null; timezone: string };
  number: string; title: string; status: 'planned' | 'running' | 'done' | 'cancelled'; dueOn: string | null;
  steps: { name: string; status: 'waiting' | 'active' | 'done'; at: string | null }[];
}

export function FollowPage() {
  const { token } = useParams<{ token: string }>();
  const { data: x, error } = useLive<Shared>(`/follow/${token}`, 30);
  const brand = x?.business.brandColor;
  useEffect(() => {
    if (x) document.documentElement.style.setProperty('--brand', brand ?? DEFAULT_BRAND);
  }, [x, brand]);
  if (!x) return error ? <Panel><EmptyState title="Can't show this">{error}</EmptyState></Panel> : <Panel><Skeleton className="h-64 w-full" /></Panel>;
  const b = x.business;
  const now = x.steps.find((s) => s.status === 'active') ?? x.steps.find((s) => s.status === 'waiting');
  const [title, note] =
    x.status === 'done' ? ['All done', 'Thank you.']
    : x.status === 'cancelled' ? ['Cancelled', `Contact ${b.name} if you did not expect this.`]
    : x.status === 'planned' ? ['Planned', x.dueOn ? `Expected by ${day(x.dueOn)}.` : 'The work starts soon.']
    : [now?.status === 'active' ? now.name : 'In progress', x.dueOn ? `Expected by ${day(x.dueOn)}.` : 'This page changes by itself as the work goes on.'];
  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        {/* The business's own logo, from wherever they keep it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {b.logoUrl ? <img src={b.logoUrl} alt="" className="h-10 w-10 rounded-ctl object-contain" /> : <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-ctl bg-brand font-semibold text-brand-fg">{b.name.slice(0, 1)}</span>}
        <div className="min-w-0"><p className="truncate font-semibold text-fg">{b.name}</p><p className="truncate text-sm text-muted">{x.title}</p></div>
      </header>
      {error && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
      <Panel>
        <div aria-live="polite">
          <h1 className="text-3xl font-semibold tracking-tight text-fg">{title}</h1>
          <p className="mt-1 text-sm text-muted">{note}</p>
        </div>
        <div className="mt-6 border-t border-line pt-6">
          <Track label="Progress" items={x.steps.map((s, i) => ({ id: String(i), title: s.name, state: x.status === 'cancelled' && s.status === 'active' ? 'waiting' : s.status, children: s.at && <p className="text-xs text-muted">{when(s.at, b.timezone)}</p> }))} />
        </div>
      </Panel>
      {(b.phone || b.email) && (
        <Panel title="Questions?">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {b.phone && <a href={`tel:${b.phone}`} className="inline-flex items-center gap-2 font-medium text-fg underline-offset-4 hover:underline"><Phone className="h-4 w-4 text-muted" aria-hidden />{b.phone}</a>}
            {b.email && <a href={`mailto:${b.email}`} className="inline-flex items-center gap-2 font-medium text-fg underline-offset-4 hover:underline"><Mail className="h-4 w-4 text-muted" aria-hidden />{b.email}</a>}
          </div>
        </Panel>
      )}
    </div>
  );
}
