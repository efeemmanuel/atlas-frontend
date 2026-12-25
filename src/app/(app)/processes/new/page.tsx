/** A new process: pick a ready-made one to change, or start with nothing. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { ProcessForm, StartingPoint } from '@/components/processes/process-form';
import { Options, span } from '@/components/processes/types';
import { Badge, Button, Notice, PageHeader, PageNotFound, Panel, Skeleton } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function NewProcessRoute() {
  const s = useSession();
  const router = useRouter();
  if (!s.can('processes.manage')) return <PageNotFound />;
  return <NewProcess key={router.bfcacheId} />;
}

function NewProcess() {
  const router = useRouter();
  const { data: options, error } = useGet<Options>('/processes/options');
  const [from, setFrom] = useState<StartingPoint | null>();
  if (options && from !== undefined) return <ProcessForm from={from} options={options} onClose={() => setFrom(undefined)} onSaved={(p) => router.replace(`/processes/${p.id}`)} />;
  return (
    <div>
      <PageHeader back={{ href: '/processes', label: 'Processes' }} title="New template" actions={<Button variant="secondary" disabled={!options} onClick={() => setFrom(null)}>Start with nothing</Button>} />
      <p className="mb-5 text-sm text-muted">Pick one that is close to how you work. You can change every step before saving.</p>
      {error && <Notice>{error}</Notice>}
      {!options && !error && <Skeleton className="h-64 w-full" />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {options?.templates.map((t) => (
          <Panel key={t.key} title={t.name} className="flex flex-col">
            <p className="text-sm text-muted">{t.description}</p>
            <ol className="mt-4 flex-1 space-y-1.5 text-sm text-fg">{t.steps.map((x, i) => <li key={x.name} className="flex gap-2"><span aria-hidden className="w-4 shrink-0 text-right text-xs leading-5 text-muted">{i + 1}</span>{x.name}</li>)}</ol>
            <div className="mt-5 flex items-center justify-between gap-3">
              <Badge dot={false}>About {span(t.steps.reduce((sum, x) => sum + (x.minutes ?? 0), 0))}</Badge>
              <Button size="sm" variant="secondary" aria-label={`Use ${t.name}`} onClick={() => setFrom(t)}>Use this</Button>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
