/** Start a job: pick a process, say what it is about, and what is planned. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { toBranch, useFirstBranch } from '@/components/fleet/branch-field';
import { useGet } from '@/components/platform/types';
import { activeProductsUrl, locationsUrl, ProductOption, toPlace, toProduct } from '@/components/stock/pickers';
import { Button, FormPage, FormSection, Input, ListSelect, Notice, Option, Panel, SearchSelect, Select, Skeleton, Textarea, Track, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { number, text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullProcess, Job, MOMENT_TEXT, ProcessRow, RECORDS, RecordType, span } from './types';

interface Line { key: number; product: ProductOption | null; planned: string }

/** The kinds of records this person may link. */
export function useRecordTypes() {
  const s = useSession();
  return (Object.keys(RECORDS) as RecordType[]).filter((t) => s.moduleOn(RECORDS[t].module) && s.can(RECORDS[t].permission));
}
export const recordsUrl = (type: RecordType) => (q: string) => `/process-runs/records?type=${type}&q=${q}`;
export const toRecord = (r: { id: string; number: string; status: string }): Option => ({ id: r.id, label: r.number, note: r.status.replace(/_/g, ' ') });

export function JobStart({ onClose, onSaved }: { onClose: () => void; onSaved: (j: Job) => void }) {
  const params = useSearchParams();
  const processId = params.get('process');
  const { data, error } = useGet<FullProcess | null>(processId ? `/processes/${processId}` : '/process-runs/summary');
  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Panel><Skeleton className="h-40 w-full" /></Panel>;
  return <StartForm chosen={processId ? { id: data.id, label: data.name, note: data.number } : null} onClose={onClose} onSaved={onSaved} />;
}

function StartForm({ chosen, onClose, onSaved }: { chosen: Option | null; onClose: () => void; onSaved: (j: Job) => void }) {
  const s = useSession();
  const params = useSearchParams();
  const toast = useToast();
  const types = useRecordTypes();
  const { busy, error, run } = useSave();
  const given = types.find((t) => t === params.get('type'));
  const branches = s.branches.filter((b) => b.status === 'active' && s.canAt('processes.start', b.id));
  const first = useFirstBranch();
  const { f, set, bind, dirty } = useForm({
    process: chosen, title: params.get('label') ? `${given ? RECORDS[given].label : 'Job for'} ${params.get('label')}` : '', branchId: branches.some((b) => b.id === first) ? first : branches.length === 1 ? branches[0].id : '',
    type: (given ?? '') as RecordType | '', record: (given && params.get('record') ? { id: params.get('record')!, label: params.get('label') ?? 'Chosen record' } : null) as Option | null,
    dueOn: '', location: null as Option | null, plannedVehicles: '', note: '', goods: [] as Line[],
  });
  const [nextKey, setNextKey] = useState(1);
  const fromRecord = !!f.record && !!f.type && !!RECORDS[f.type].goods;
  const change = (key: number, c: Partial<Line>) => set({ goods: f.goods.map((g) => (g.key === key ? { ...g, ...c } : g)) });

  const save = () => run(async () => {
    const j = await api<Job>('/process-runs', {
      method: 'POST',
      body: {
        processId: f.process?.id, branchId: f.branchId, title: f.title.trim(), dueOn: text(f.dueOn), locationId: f.location?.id ?? null, plannedVehicles: number(f.plannedVehicles) ?? null, note: text(f.note),
        ...(f.goods.length && { goods: f.goods.map((g) => ({ productId: g.product?.id, planned: Number(g.planned) })) }),
        ...(f.record && f.type && { links: [{ recordType: f.type, recordId: f.record.id }] }),
      },
    });
    toast(`${j.number} started.`);
    onSaved(j);
  });

  return (
    <FormPage back={{ href: '/jobs', label: 'Jobs' }} title="Start a job" submitLabel="Start job" onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty} summary={<Preview process={f.process} />}>
      <FormSection title="What">
        <SearchSelect label="Process" required placeholder="Search processes" empty="No process is ready to use yet." value={f.process} onChange={(p) => set({ process: p })} url={(q) => `/processes?show=ready&q=${q}`} toOption={(p: ProcessRow) => ({ id: p.id, label: p.name, note: p.number })} />
        <Input label="Name this job" required minLength={2} maxLength={150} placeholder="Rice for Mama Ngozi" {...bind('title')} />
        <div className="grid gap-4 sm:grid-cols-2">
          {branches.length > 1 && <ListSelect label="Branch" required options={branches.map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId })} />}
          <Input label="Finish by" type="date" {...bind('dueOn')} />
        </div>
      </FormSection>
      {types.length > 0 && (
        <FormSection title="What it is about" hint="Link a record and the steps move by themselves as the real work happens. You can add more later.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Kind of record" value={f.type} onChange={(e) => set({ type: e.target.value as RecordType | '', record: null })}>
              <option value="">Nothing yet</option>
              {types.map((t) => <option key={t} value={t}>{RECORDS[t].label}</option>)}
            </Select>
            {f.type && <SearchSelect key={f.type} label={RECORDS[f.type].label} required placeholder="Search by number" value={f.record} onChange={(record) => set({ record })} url={recordsUrl(f.type)} toOption={toRecord} />}
          </div>
        </FormSection>
      )}
      <FormSection title="What is planned" hint="Atlas shows this next to what really happened.">
        {fromRecord && !f.goods.length && <p className="text-sm text-muted">The goods are taken from the {RECORDS[f.type as RecordType].label.toLowerCase()}.</p>}
        {f.goods.map((g, i) => (
          <div key={g.key} className="flex items-end gap-2">
            <div className="min-w-0 flex-1"><SearchSelect label="Product" required placeholder="Search products" value={g.product} onChange={(product) => change(g.key, { product })} url={activeProductsUrl} toOption={toProduct} /></div>
            <div className="w-28 shrink-0"><Input label={g.product ? `How many (${g.product.unitCode})` : 'How many'} type="number" required min={0.001} step="0.001" value={g.planned} onChange={(e) => change(g.key, { planned: e.target.value })} /></div>
            <Button size="icon" variant="ghost" aria-label={`Remove product ${i + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ goods: f.goods.filter((x) => x.key !== g.key) })} />
          </div>
        ))}
        {s.moduleOn('products') && s.can('products.view') && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { set({ goods: [...f.goods, { key: nextKey, product: null, planned: '' }] }); setNextKey(nextKey + 1); }}>{fromRecord && !f.goods.length ? 'Plan other goods' : 'Add product'}</Button>}
        <div className="grid gap-4 sm:grid-cols-2">
          {s.moduleOn('locations') && s.can('locations.view') && <SearchSelect label="Where to store them" none="Not decided" placeholder="Search warehouses" value={f.location} onChange={(location) => set({ location })} url={locationsUrl(f.branchId, true)} toOption={toPlace} />}
          {s.moduleOn('shipments') && <Input label="How many vehicles" type="number" min={1} max={1000} step={1} {...bind('plannedVehicles')} />}
        </div>
      </FormSection>
      <Textarea label="Note" rows={2} maxLength={1000} {...bind('note')} />
    </FormPage>
  );
}

function Preview({ process }: { process: Option | null }) {
  if (!process) return <Panel title="Steps"><p className="text-sm text-muted">Pick a process to see its steps.</p></Panel>;
  return <Panel title="Steps"><PreviewSteps key={process.id} id={process.id} /></Panel>;
}
function PreviewSteps({ id }: { id: string }) {
  const { data: p, error } = useGet<FullProcess>(`/processes/${id}`);
  const v = p?.versions.find((x) => x.id === p.currentVersionId);
  if (error) return <Notice>{error}</Notice>;
  if (!v) return <Skeleton className="h-32 w-full" />;
  return <Track label="Steps" items={v.steps.map((x, i) => ({ id: String(i), title: x.name, state: 'waiting', children: <p className="text-xs text-muted">{[x.minutes && span(x.minutes), x.doneWhen && MOMENT_TEXT[x.doneWhen]].filter(Boolean).join(' · ')}</p> }))} />;
}
