/** Ask for goods of a process to go to another warehouse. They are counted when they leave and when they arrive. */
'use client';
import { useRouter } from 'next/navigation';
import { useGet } from '@/components/platform/types';
import { processPlacesUrl, toPlace } from '@/components/stock/pickers';
import { FormPage, FormSection, Input, ListSelect, Notice, Option, PageNotFound, Panel, SearchSelect, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { amount } from './goods-parts';
import { Plan } from './types';

export function MovePage({ runId }: { runId: string }) {
  const s = useSession();
  const { data: j, error } = useGet<Plan>(`/process-runs/${runId}`);
  if (error) return <Notice>{error}</Notice>;
  if (!j) return <Panel><Skeleton className="h-60 w-full" /></Panel>;
  if (!s.canAt('processes.update', j.branchId) || j.status !== 'running' || !j.steps.some((x) => x.goods === 'move' && x.status === 'active')) return <PageNotFound />;
  return <MoveForm j={j} />;
}

function MoveForm({ j }: { j: Plan }) {
  const router = useRouter();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const here = j.counting!.here;
  const back = `/plans/${j.id}`;
  const { f, set, dirty } = useForm({ from: here.length === 1 ? here[0].id : '', to: null as Option | null, many: {} as Record<string, string> });
  const goods = here.find((x) => x.id === f.from)?.goods ?? [];
  const lines = goods.flatMap((g) => (Number(f.many[g.productId]) > 0 ? [{ productId: g.productId, quantity: Number(f.many[g.productId]) }] : []));
  const save = () => {
    if (!lines.length) return setError('Say how many of at least one product should go.');
    return run(async () => {
      await api(`/process-runs/${j.id}/move`, { method: 'POST', body: { fromLocationId: f.from, toLocationId: f.to!.id, lines } });
      toast('Now somebody counts what leaves.');
      router.push(back);
    });
  };
  return (
    <FormPage back={{ href: back, label: j.title }} title="Move goods" submitLabel="Ask for the move" onClose={() => router.push(back)} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <FormSection title="From where to where">
        <div className="grid gap-4 sm:grid-cols-2">
          <ListSelect label="From" required options={here.map((x) => ({ id: x.id, label: x.name }))} value={f.from} onChange={(from) => set({ from, many: {} })} />
          {/* Any branch: a warehouse elsewhere counts what arrives. */}
          <SearchSelect label="To" required placeholder="Search warehouses" value={f.to} onChange={(to) => set({ to })} url={processPlacesUrl('')} toOption={toPlace} />
        </div>
      </FormSection>
      <FormSection title="What goes" hint="They are counted when they leave, and again by somebody else when they arrive.">
        {!goods.length && <p className="text-sm text-muted">Choose where they are first.</p>}
        <ul className="space-y-3">
          {goods.map((g) => (
            <li key={g.productId} className="flex items-end justify-between gap-3">
              <p className="min-w-0 pb-2 text-sm font-medium text-fg">{g.name}{g.quantity !== null && <span className="block text-xs font-normal text-muted">{amount(g.quantity, g.unit)} there</span>}</p>
              <div className="w-36 shrink-0"><Input label={`How many (${g.unit})`} aria-label={`How many ${g.name} (${g.unit})`} type="number" min={0} max={g.quantity ?? undefined} step="0.001" value={f.many[g.productId] ?? ''} onChange={(e) => set({ many: { ...f.many, [g.productId]: e.target.value } })} /></div>
            </li>
          ))}
        </ul>
      </FormSection>
    </FormPage>
  );
}
