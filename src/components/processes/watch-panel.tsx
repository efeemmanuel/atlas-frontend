/** What Atlas noticed about one process, in the API's own words and each with its reason: when it finishes, what is unusual, when the next one should start. */
'use client';
import { CircleCheckBig, Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGet } from '@/components/platform/types';
import { Button, Fact, Facts, Notice, Panel, Skeleton } from '@/components/ui';
import { num, when } from '@/lib/format';
import { useSession } from '@/lib/session';

interface Watch {
  finish: { at: string | null; unknown: string[]; past: number } | null;
  loss: { came: number; missing: number; share: number; usual: number | null; past: number } | null;
  next: { productId: string; name: string; unit: string; free: number; coming: number; perWeek: number | null; startBy: string | null }[] | null;
  says: { key: string; tone: 'bad' | 'warn' | 'info' | 'good'; text: string; why: string }[];
}
const TONE = { bad: [OctagonAlert, 'text-bad'], warn: [TriangleAlert, 'text-warn'], info: [Info, 'text-info'], good: [CircleCheckBig, 'text-ok'] } as const;
const share = (n: number) => `${num(Math.round(n * 1000) / 10)}%`;

export function WatchPanel({ id }: { id: string }) {
  const s = useSession();
  const router = useRouter();
  const { data: w, error } = useGet<Watch>(`/process-runs/${id}/watch`);
  const unknown = w?.next?.filter((n) => n.perWeek === null) ?? [];
  return (
    <Panel title="Atlas noticed" action={w?.says.some((x) => x.key.startsWith('next:')) && s.can('processes.start') && <Button size="sm" variant="secondary" onClick={() => router.push('/plans/new')}>New process</Button>}>
      {error && <Notice>{error}</Notice>}
      {!w && !error && <Skeleton className="h-16 w-full" />}
      {w && (
        <div className="space-y-4">
          {w.says.length ? (
            <ul className="space-y-3">
              {w.says.map((x) => {
                const [Icon, colour] = TONE[x.tone];
                return <li key={x.key} className="flex gap-3 text-sm"><Icon aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${colour}`} /><div className="min-w-0"><p className="font-medium text-fg">{x.text}</p><p className="mt-0.5 text-muted">{x.why}</p></div></li>;
              })}
            </ul>
          ) : <p className="flex items-center gap-2 text-sm text-muted"><CircleCheckBig aria-hidden className="h-4 w-4 shrink-0 text-ok" />Nothing unusual.</p>}
          <Facts>
            {w.finish && <Fact label="Should finish">{w.finish.at ? `${when(w.finish.at, s.branding.timezone)}, ${w.finish.past ? `going by the last ${w.finish.past}` : 'going by the times in the template'}` : `Not enough data yet for: ${w.finish.unknown.join(', ')}`}</Fact>}
            {w.loss && <Fact label="Missing so far">{share(w.loss.share)}{w.loss.usual !== null && `, usually ${share(w.loss.usual)}`}</Fact>}
            {unknown.length > 0 && <Fact label="Next batch">{`Not enough data yet for ${unknown.map((n) => n.name).join(', ')}: too little left stock in the last four weeks`}</Fact>}
          </Facts>
        </div>
      )}
    </Panel>
  );
}
