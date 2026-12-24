/** On the dashboard: the most serious early warnings, and a line to ask Atlas something. */
'use client';
import { CircleCheckBig, OctagonAlert, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { withQuery } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { Notice, Panel, Skeleton } from '@/components/ui';
import { useSession } from '@/lib/session';
import { AskBar } from './ask-bar';
import { askNext, Start, useAssistantRights, Warnings } from './types';

export function NoticedPanel() {
  const s = useSession();
  const router = useRouter();
  const rights = useAssistantRights();
  const { data: w, error } = useGet<Warnings>(rights.warnings ? withQuery('/warnings', { branchId: s.branchId }) : null);
  const { data: start } = useGet<Start>(rights.ask ? '/assistant' : null);
  if (!rights.ask && !rights.warnings) return null;
  const top = w?.data.slice(0, 3) ?? [];
  return (
    <Panel title={rights.warnings ? 'Atlas noticed' : 'Ask Atlas'} action={<Link href={rights.warnings ? '/warnings' : '/ask'} className="text-xs font-medium text-brand hover:underline">{w && w.counts.open > top.length ? `All ${w.counts.open}` : 'Open'}</Link>}>
      <div className="space-y-3">
        {error && <Notice>{error}</Notice>}
        {rights.warnings && !w && !error && <Skeleton className="h-16 w-full" />}
        {w && !top.length && <p className="flex items-center gap-2 text-sm text-muted"><CircleCheckBig aria-hidden className="h-4 w-4 shrink-0 text-ok" />Nothing unusual in your records.</p>}
        {top.length > 0 && (
          <ul className="space-y-2">
            {top.map((x) => {
              const Icon = x.tone === 'bad' ? OctagonAlert : TriangleAlert;
              return <li key={x.id}><Link href="/warnings" title={x.why} className="flex items-start gap-2.5 rounded-ctl bg-surface-2 px-3 py-2.5 text-sm text-fg hover:brightness-105"><Icon aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${x.tone === 'bad' ? 'text-bad' : 'text-warn'}`} />{x.title}</Link></li>;
            })}
          </ul>
        )}
        {start?.ai && <AskBar onAsk={(q) => { askNext(q); router.push('/ask'); }} />}
        {start && !start.ai && <Link href="/ask" className="block text-sm font-medium text-brand hover:underline">Ask Atlas a question</Link>}
      </div>
    </Panel>
  );
}
