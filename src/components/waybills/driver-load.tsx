/** The driver's part of a load, on their link: count it, tick the checkpoints, and show the waybill. */
'use client';
import { Check, FileText, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Notice, Panel } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { CountForm } from './forms';
import { DriverLoad as Load, KINDS } from './types';

export function DriverLoad({ path: link, onChanged }: { path: string; onChanged: () => void }) {
  const path = `${link}/load`;
  const { token } = useParams<{ token: string }>();
  const { data: x, set } = useGet<Load>(path);
  const [counting, setCounting] = useState(false);
  const { busy, error, run } = useSave();
  if (!x || (!x.count && !x.checkpoints.length && !x.paper)) return null;
  const pass = (id: string, passed: boolean) => run(async () => { set(await api<Load>(`${path}/checkpoints/${id}`, { method: 'POST', body: { passed } })); });
  const c = x.count, next = x.checkpoints.find((p) => !p.passedAt);
  const loading = c?.at === 'loading';
  // Coming off: once the driver has counted, the receiver's form is next.
  const ask = c && (loading ? c.state !== 'agreed' : c.state === 'open');
  return (
    <>
      {ask && (
        <Panel title={loading ? 'Count what is loaded' : 'When you arrive'}>
          <div className="space-y-4">
            {c.state === 'differ' ? <Notice tone="warn" title="Not the same yet">You and the office counted differently. Count everything again.</Notice>
              : c.state === 'done' ? <p className="text-sm text-muted">Your count is saved. Somebody from the office counts too, and you can leave when both are the same.</p>
              : <p className="text-sm text-muted">{loading ? 'Count it yourself while it is loaded. You can leave when the office counted the same.' : 'Count what comes off the vehicle. Then the receiver counts it on this phone.'}</p>}
            <div className="flex flex-wrap gap-2">
              <Button size="lg" className="flex-1" variant={c.state === 'done' ? 'secondary' : 'primary'} onClick={() => setCounting(true)}>{c.state === 'open' ? 'Start counting' : 'Count again'}</Button>
              {c.state === 'done' && <Button size="lg" variant="ghost" onClick={onChanged}>Look again</Button>}
            </div>
          </div>
        </Panel>
      )}
      {(x.checkpoints.length > 0 || x.paper) && (
        <Panel title={x.checkpoints.length ? 'On the way' : 'Waybill'} action={x.checkpoints.length > 0 && <span className="text-xs text-muted">{x.checkpoints.filter((p) => p.passedAt).length} of {x.checkpoints.length} passed</span>}>
          {error && <div className="mb-3"><Notice>{error}</Notice></div>}
          {x.checkpoints.length > 0 && (
            <ul className="mb-4 divide-y divide-line">
              {x.checkpoints.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${p.passedAt ? 'bg-ok/12 text-ok' : 'bg-brand-soft text-fg'}`}>{p.passedAt ? <Check className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}</span>
                  <span className="min-w-0 flex-1 text-sm font-medium text-fg">{p.name}{p.kind !== 'town' && <span className="block text-xs font-normal text-muted">{KINDS[p.kind]}</span>}</span>
                  {p.passedAt ? <Badge tone="ok">Passed</Badge> : <Button busy={busy} variant={p.id === next?.id ? 'primary' : 'secondary'} onClick={() => pass(p.id, true)}>Passed</Button>}
                </li>
              ))}
            </ul>
          )}
          {x.paper && <Link href={`/d/${token}/waybill`} className="flex items-center justify-center gap-2 rounded-ctl border border-edge px-4 py-3 text-sm font-medium text-fg hover:bg-surface-2"><FileText className="h-4 w-4" aria-hidden />Show the waybill</Link>}
        </Panel>
      )}
      {counting && c && <CountForm<Load> url={`${path}/counts`} at={c.at} items={c.lines} again={c.state === 'differ'} onClose={() => setCounting(false)} onDone={(now) => { set(now); setCounting(false); onChanged(); }} />}
    </>
  );
}
