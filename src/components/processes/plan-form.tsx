/** Start a process, or change one: the goods or what is wanted, how the work goes, and by when. Atlas works out beside it what that needs. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { toBranch, useFirstBranch } from '@/components/fleet/branch-field';
import { useGet } from '@/components/platform/types';
import { activeProductsUrl, activeSuppliersUrl, processPlacesUrl, locationsUrl, toPlace, toProduct } from '@/components/stock/pickers';
import { Button, FormPage, FormSection, Input, ListSelect, Notice, Option, Panel, SearchSelect, Select, Skeleton, Textarea, Track, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num, todayIn, when } from '@/lib/format';
import { number, text, useForm, useSave, useWorkedOut } from '@/lib/records';
import { useSession } from '@/lib/session';
import { NeedsList, Timing } from './needs';
import { Estimate, FullProcess, MOMENT_TEXT, Plan, RECORDS, RecordType, span, StepDef, Way } from './types';

interface Line { key: number; product: (Option & { unitCode: string }) | null; planned: string }
type WayOption = Option & { steps: StepDef[] };

/** The kinds of records this person may link. */
export function useRecordTypes() {
  const s = useSession();
  return (Object.keys(RECORDS) as RecordType[]).filter((t) => s.moduleOn(RECORDS[t].module) && s.can(RECORDS[t].permission));
}
/** A count two people are making joins by itself, so it isn't offered. */
export const useLinkTypes = () => useRecordTypes().filter((t) => t !== 'handover');
export const recordsUrl = (type: RecordType) => (q: string) => `/process-runs/records?type=${type}&q=${q}`;
export const toRecord = (r: { id: string; number: string; status: string }): Option => ({ id: r.id, label: r.number, note: r.status.replace(/_/g, ' ') });
const toWay = (w: Way): WayOption => ({ id: w.processId ?? `ready:${w.template}`, label: w.name, note: w.template ? 'Ready-made' : 'Yours', steps: w.steps });

export function PlanStart({ onClose, onSaved }: { onClose: () => void; onSaved: (p: Plan) => void }) {
  const processId = useSearchParams().get('process');
  const about = useSearchParams().get('type');
  const { data, error } = useGet<FullProcess>(processId ? `/processes/${processId}` : null);
  // Without a choice made elsewhere, start with the goods from beginning to end.
  const ways = useGet<{ data: Way[] }>(processId || about ? null : '/process-runs/ways');
  if (error) return <Notice>{error}</Notice>;
  if ((processId && !data) || (!processId && !about && !ways.data && !ways.error)) return <Panel><Skeleton className="h-40 w-full" /></Panel>;
  const steps = data?.versions.find((v) => v.id === data.currentVersionId)?.steps;
  const usual = ways.data?.data.find((w) => w.steps.some((x) => x.goods));
  return <PlanForm way={data && steps ? { id: data.id, label: data.name, note: 'Yours', steps } : usual ? toWay(usual) : null} onClose={onClose} onSaved={onSaved} />;
}

export function PlanForm({ plan, way = null, onClose, onSaved }: { plan?: Plan; way?: WayOption | null; onClose: () => void; onSaved: (p: Plan) => void }) {
  const s = useSession();
  const params = useSearchParams();
  const toast = useToast();
  const types = useLinkTypes();
  const { busy, error, run } = useSave();
  const today = todayIn(s.branding.timezone);
  const given = plan ? undefined : types.find((t) => t === params.get('type'));
  const branches = s.branches.filter((b) => b.status === 'active' && s.canAt('processes.start', b.id));
  const first = useFirstBranch();
  const { f, set, bind, dirty } = useForm({
    way, title: plan?.title ?? '', branchId: plan?.branchId ?? (branches.some((b) => b.id === first) ? first : branches.length === 1 ? branches[0].id : ''),
    type: (given ?? '') as RecordType | '', record: (given && params.get('record') ? { id: params.get('record')!, label: params.get('label') ?? 'Chosen record' } : null) as Option | null,
    startsOn: plan?.startsOn ?? today, dueOn: plan?.dueOn ?? '', location: (plan?.location ? { id: plan.location.id, label: plan.location.name ?? 'Chosen warehouse' } : null) as Option | null,
    plannedVehicles: plan?.vehicles.planned ? String(plan.vehicles.planned) : '', note: plan?.note ?? '',
    comesFrom: plan?.counting?.comesFrom ?? 'bought', supplier: (plan?.counting?.supplier ? { id: plan.counting.supplier.id, label: plan.counting.supplier.name } : null) as Option | null,
    goods: (plan ? plan.goods.filter((g) => g.productId).map((g, i) => ({ key: i + 1, product: { id: g.productId!, label: g.name, unitCode: g.unit }, planned: String(g.planned ?? '') })) : given ? [] : [{ key: 1, product: null, planned: '' }]) as Line[],
  });
  /** Its goods are counted from step to step. */
  const counted = plan ? plan.hasGoods : !!f.way?.steps.some((x) => x.goods);
  const fixed = counted && plan?.status === 'running';
  const fromRecord = !counted && !!f.record && !!f.type && !!RECORDS[f.type].goods;
  const change = (key: number, c: Partial<Line>) => set({ goods: f.goods.map((g) => (g.key === key ? { ...g, ...c } : g)) });
  const goods = f.goods.flatMap((g) => (g.product && Number(g.planned) > 0 ? [{ productId: g.product.id, planned: Number(g.planned) }] : []));
  const links = !counted && f.record && f.type ? [{ recordType: f.type, recordId: f.record.id }] : undefined;
  const how = f.way && (f.way.id.startsWith('ready:') ? { template: f.way.id.slice(6) } : { processId: f.way.id });
  const days = { startsOn: text(f.startsOn), dueOn: text(f.dueOn) };
  // A running plan's steps are already timed; only a new one, or one that still waits for its day, is worked out again.
  const steps = plan ? undefined : f.way?.steps;
  const ready = !plan && f.way && f.branchId && (!counted || f.location) && (goods.length || links);
  const e = useWorkedOut<Estimate>('/process-runs/estimate', ready ? { ...how, branchId: f.branchId, ...days, ...(goods.length && { goods }), ...(links && { links }) } : null);
  const suggested = e.data?.load?.vehicles;
  const named = f.goods.filter((g) => g.product && Number(g.planned) > 0).map((g) => counted ? g.product!.label : `${num(Number(g.planned))} ${g.product!.unitCode} ${g.product!.label}`).join(', ').slice(0, 150);
  const name = f.title.trim() || named || (f.record && f.type ? `${RECORDS[f.type].label} ${f.record.label}` : '');

  const save = () => run(async () => {
    const body = { title: name, ...days, locationId: f.location?.id ?? null, plannedVehicles: number(f.plannedVehicles) ?? null, note: text(f.note), ...((goods.length || plan) && { goods }), ...(counted && { comesFrom: f.comesFrom, supplierPartnerId: f.comesFrom === 'bought' ? (f.supplier?.id ?? null) : null }) };
    const saved = plan ? await api<Plan>(`/process-runs/${plan.id}`, { method: 'PUT', body }) : await api<Plan>('/process-runs', { method: 'POST', body: { ...body, ...how, branchId: f.branchId, ...(links && { links }) } });
    toast(plan ? 'Changed.' : counted ? `${saved.number} is a draft. Somebody else opens it.` : saved.status === 'planned' ? `${saved.number} starts by itself on ${day(saved.startsOn!)}.` : `${saved.number} started.`);
    onSaved(saved);
  });

  const result = e.error ? <Notice>{e.error}</Notice> : e.data ? (
    <div aria-busy={e.busy} aria-live="polite" className={`space-y-4 transition-opacity ${e.busy ? 'opacity-60' : ''}`}><Timing e={e.data} />{!counted && <NeedsList n={e.data} />}</div>
  ) : ready ? <Skeleton className="h-32 w-full" /> : <p className="text-sm text-muted">{counted ? 'Say which goods come in and when. Atlas then works out when each step should be done.' : 'Say what you want and how the work goes. Atlas then works out the days, the materials, the vehicles and the money.'}</p>;

  return (
    <FormPage
      back={plan ? { href: `/plans/${plan.id}`, label: plan.number } : { href: '/plans', label: 'Processes' }} title={plan ? `Change ${plan.title}` : 'New process'} submitLabel={plan ? 'Save changes' : counted ? 'Save draft' : f.startsOn > today ? 'Save' : 'Start'}
      onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}
      summary={plan ? undefined : (
        <div className="space-y-4">
          <Panel title={counted ? 'When it goes' : 'What it needs'}>{result}</Panel>
          {steps && <Panel title="Steps"><StepTimes steps={e.data?.steps ?? steps} zone={s.branding.timezone} /></Panel>}
        </div>
      )}
    >
      {!plan && <FormSection title="How the work goes"><SearchSelect<WayOption> label="Template" required placeholder="Search templates" empty="No template matches." value={f.way} onChange={(w) => set({ way: w })} url={(q) => `/process-runs/ways?q=${q}`} toOption={toWay} /></FormSection>}
      <FormSection title={counted ? 'Goods that come in' : 'What you want'} hint={counted && !fixed ? 'Whoever counts them is not told these numbers. Leave them out if you only go on with goods left over from another process.' : undefined}>
        {counted && !fixed && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Where they come from" value={f.comesFrom} onChange={(x) => set({ comesFrom: x.target.value as typeof f.comesFrom })}><option value="bought">Bought from a supplier</option><option value="made">Made by us</option><option value="stock">Already in the warehouse</option></Select>
            {f.comesFrom === 'bought' && s.moduleOn('suppliers') && s.can('partners.view') && <SearchSelect label="Supplier (optional)" none="Not named" placeholder="Search suppliers" value={f.supplier} onChange={(supplier) => set({ supplier })} url={activeSuppliersUrl} toOption={(p: { id: string; name: string; code: string }) => ({ id: p.id, label: p.name, note: p.code })} />}
          </div>
        )}
        {counted && !fixed && <SearchSelect<Option & { branchId?: string }> label="Warehouse they come into" required placeholder="Search warehouses" value={f.location} onChange={(location) => set({ location, ...(location?.branchId && !plan && { branchId: location.branchId }) })} url={processPlacesUrl(plan?.branchId ?? s.branchId, true)} toOption={(x: { id: string; name: string; code: string; branchId: string }) => ({ ...toPlace(x), branchId: x.branchId })} />}
        {fixed && <p className="text-sm text-muted">This process is open, so its goods and warehouse stay as they are.</p>}
        {fromRecord && !f.goods.length && <p className="text-sm text-muted">The goods are taken from the {RECORDS[f.type as RecordType].label.toLowerCase()}.</p>}
        {!fixed && f.goods.map((g, i) => (
          <div key={g.key} className="flex items-end gap-2">
            <div className="min-w-0 flex-1"><SearchSelect label="Product" required placeholder="Search products" value={g.product} onChange={(product) => change(g.key, { product })} url={activeProductsUrl} toOption={toProduct} /></div>
            <div className="w-32 shrink-0"><Input label={g.product ? `How many (${g.product.unitCode})` : 'How many'} type="number" required min={0.001} step="0.001" value={g.planned} onChange={(x) => change(g.key, { planned: x.target.value })} /></div>
            <Button size="icon" variant="ghost" aria-label={`Remove product ${i + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ goods: f.goods.filter((x) => x.key !== g.key) })} />
          </div>
        ))}
        {!fixed && s.moduleOn('products') && s.can('products.view') && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set({ goods: [...f.goods, { key: Math.max(0, ...f.goods.map((g) => g.key)) + 1, product: null, planned: '' }] })}>{fromRecord && !f.goods.length ? 'Plan other goods' : 'Add product'}</Button>}
        <Input label="Name (optional)" minLength={2} maxLength={150} placeholder={name || 'Rice for Mama Ngozi'} {...bind('title')} />
      </FormSection>
      <FormSection title="When">
        <div className="grid gap-4 sm:grid-cols-2">
          {!plan && !counted && branches.length > 1 && <ListSelect label="Branch" required options={branches.map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId })} />}
          {plan?.status !== 'running' && <Input label="Starts on" type="date" required min={today} {...bind('startsOn')} />}
          <Input label="Finish by" type="date" min={f.startsOn || today} {...bind('dueOn')} />
        </div>
      </FormSection>
      {!plan && <div className="lg:hidden"><FormSection title={counted ? 'When it goes' : 'What it needs'}>{result}</FormSection></div>}
      {!plan && !counted && types.length > 0 && (
        <FormSection title="Is it for an order or a delivery?" hint="Leave this out if it isn't. Whatever you make for it later joins it by itself.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Kind of record" value={f.type} onChange={(x) => set({ type: x.target.value as RecordType | '', record: null })}>
              <option value="">No</option>
              {types.map((t) => <option key={t} value={t}>{RECORDS[t].label}</option>)}
            </Select>
            {f.type && <SearchSelect key={f.type} label={RECORDS[f.type].label} required placeholder="Search by number" value={f.record} onChange={(record) => set({ record })} url={recordsUrl(f.type)} toOption={toRecord} />}
          </div>
        </FormSection>
      )}
      <FormSection title="Anything else">
        <div className="grid gap-4 sm:grid-cols-2">
          {!counted && s.moduleOn('locations') && s.can('locations.view') && <SearchSelect label="Where to store the goods" none="Not decided" placeholder="Search warehouses" value={f.location} onChange={(location) => set({ location })} url={locationsUrl(f.branchId, true)} toOption={toPlace} />}
          {!counted && s.moduleOn('shipments') && <Input label="How many vehicles" type="number" min={1} max={1000} step={1} placeholder={suggested ? `Atlas says ${suggested}` : ''} {...bind('plannedVehicles')} />}
        </div>
        <Textarea label="Note" rows={2} maxLength={1000} {...bind('note')} />
      </FormSection>
    </FormPage>
  );
}

function StepTimes({ steps, zone }: { steps: (StepDef & { from?: Estimate['steps'][number]['from']; plannedAt?: string | null })[]; zone: string }) {
  return (
    <Track label="Steps" items={steps.map((x, i) => ({
      id: String(i), title: x.name, state: 'waiting',
      children: (
        <div className="text-xs text-muted">
          {x.plannedAt && <p>Done by {when(x.plannedAt, zone)}</p>}
          <p>{[x.minutes && `${span(x.minutes)}${x.from === 'history' ? ', as it took before' : x.from === 'output' ? ', from your own production' : ''}`, x.goods ? 'counted by one person, approved by another' : x.doneWhen && `moves by itself ${MOMENT_TEXT[x.doneWhen]}`].filter(Boolean).join(' · ')}</p>
        </div>
      ),
    }))} />
  );
}
