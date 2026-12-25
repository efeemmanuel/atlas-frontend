/** The forms of a load. Counting is the same for the office and for the driver on their link: empty boxes, and nobody is told how many there should be. */
'use client';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { AddressSearch } from '@/components/map/address-search';
import { Button, Checkbox, FormDialog, Input, Select, Switch, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useForm, useSave } from '@/lib/records';
import { At, Item, Kind, KINDS, Load, Paper, Point } from './types';

const amount = (v: string) => (v === '' ? null : Number(v));

export function CountForm<T>({ url, at, items, again, onClose, onDone }: { url: string; at: At; items: Item[]; again?: boolean; onClose: () => void; onDone: (now: T) => void }) {
  const { busy, error, run } = useSave();
  const [n, setN] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const save = () => run(async () => onDone(await api<T>(url, { method: 'POST', body: { at, lines: items.map((i) => ({ lineId: i.lineId, quantity: Number(n[i.lineId]) })), note: text(note) ?? undefined } })));
  return (
    <FormDialog title={at === 'loading' ? 'Count what is loaded' : 'Count what comes off'} submitLabel="Save my count" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">{again ? 'The two counts were not the same. Count everything again.' : at === 'loading' ? 'Count it yourself. Somebody else counts too, and it leaves when both are the same.' : 'Count it yourself. Then the receiver counts it.'}</p>
      {items.map((i) => (
        <div key={i.lineId} className="flex items-center justify-between gap-3">
          <span className="min-w-0 text-sm font-medium text-fg">{i.name}{i.unit && <span className="block text-xs font-normal text-muted">{i.unit}</span>}</span>
          <div className="w-28 shrink-0"><Input aria-label={`How many: ${i.name}`} type="number" inputMode="decimal" required min={0} step="0.001" placeholder="0" value={n[i.lineId] ?? ''} onChange={(e) => setN({ ...n, [i.lineId]: e.target.value })} /></div>
        </div>
      ))}
      <Input label="Note" maxLength={300} placeholder="4 bags torn" value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

export function WaybillForm({ url, load: x, currency, onClose, onDone }: { url: string; load: Load; currency: string; onClose: () => void; onDone: (now: Load) => void }) {
  const { busy, error, run } = useSave();
  const w = x.waybill;
  const { f, set, bind } = useForm({ weightKg: w?.weightKg?.toString() ?? '', declaredValue: w?.declaredValue?.toString() ?? '', note: w?.note ?? '', crossesBorder: w?.crossesBorder ?? false });
  const [papers, setPapers] = useState<Paper[]>(w?.papers ?? []);
  const change = (i: number, c: Partial<Paper>) => setPapers(papers.map((p, n) => (n === i ? { ...p, ...c } : p)));
  const border = (on: boolean) => {
    set({ crossesBorder: on });
    if (on && !papers.length) setPapers(x.borderPapers.map((name) => ({ name, onBoard: false, number: null })));
    // Ones nobody touched go again with the switch.
    if (!on) setPapers(papers.filter((p) => p.onBoard || p.number || !x.borderPapers.includes(p.name)));
  };
  const save = () => run(async () => onDone(await api<Load>(url, { method: 'PUT', body: { weightKg: amount(f.weightKg), ...(x.you.value && { declaredValue: amount(f.declaredValue) }), note: f.note.trim(), crossesBorder: f.crossesBorder, papers: papers.map((p) => ({ name: p.name.trim(), onBoard: p.onBoard, number: p.number?.trim() || null })) } })));
  return (
    <FormDialog title={w ? `Waybill ${w.number}` : 'Make the waybill'} submitLabel={w ? 'Save' : 'Make it'} onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">Who, what, where and which truck come from the delivery by themselves.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Weight (kg)" type="number" inputMode="decimal" min={0} step="0.001" {...bind('weightKg')} />
        {x.you.value && <Input label={`Value of the goods (${currency})`} type="number" inputMode="decimal" min={0} step="0.01" {...bind('declaredValue')} />}
      </div>
      <Textarea label="Note on the waybill" rows={2} maxLength={500} placeholder="Keep dry" {...bind('note')} />
      <Switch checked={f.crossesBorder} onChange={border} label="Crosses a border" help="It can't leave until every paper below is on board." />
      {(f.crossesBorder || papers.length > 0) && (
        <div role="group" aria-label="Papers" className="space-y-3">
          {papers.map((p, i) => (
            <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="min-w-0 flex-1 basis-52"><Input aria-label={`Paper ${i + 1}`} required maxLength={80} value={p.name} onChange={(e) => change(i, { name: e.target.value })} /></div>
              <div className="w-32"><Input aria-label={`Number of ${p.name || `paper ${i + 1}`}`} placeholder="Number" maxLength={60} value={p.number ?? ''} onChange={(e) => change(i, { number: e.target.value })} /></div>
              <Checkbox label="On board" checked={p.onBoard} onChange={(e) => change(i, { onBoard: e.target.checked })} />
              <Button size="icon" variant="ghost" aria-label={`Remove ${p.name || `paper ${i + 1}`}`} icon={<X className="h-4 w-4" />} onClick={() => setPapers(papers.filter((_, n) => n !== i))} />
            </div>
          ))}
          {papers.length < 20 && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setPapers([...papers, { name: '', onBoard: false, number: null }])}>Add a paper</Button>}
        </div>
      )}
    </FormDialog>
  );
}

type Row = Partial<Pick<Point, 'id' | 'passedAt'>> & Pick<Point, 'name' | 'kind' | 'latitude' | 'longitude'> & { key: number };
export function PointsForm({ url, load: x, onClose, onDone }: { url: string; load: Load; onClose: () => void; onDone: (now: Load) => void }) {
  const { busy, error, run } = useSave();
  const [rows, setRows] = useState<Row[]>(x.checkpoints.map((p, key) => ({ ...p, key })));
  const [next, setNext] = useState(100);
  const add = (list: Omit<Row, 'key'>[]) => { setRows([...rows, ...list.map((r, i) => ({ ...r, key: next + i }))]); setNext(next + list.length); };
  const change = (key: number, c: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...c } : r)));
  const save = () => run(async () => onDone(await api<Load>(url, { method: 'PUT', body: { points: rows.map(({ id, name, kind, latitude, longitude }) => ({ ...(id && { id }), name: name.trim(), kind, latitude, longitude })) } })));
  return (
    <FormDialog title="Checkpoints on the way" submitLabel="Save" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      {!rows.length && x.before && <Button size="sm" variant="secondary" onClick={() => add(x.before!.points)}>{`Same way as ${x.before.number}: ${x.before.points.map((p) => p.name).join(', ')}`}</Button>}
      <AddressSearch label="Find a town or place" placeholder="Search on the map, e.g. Lokoja" help="One found on the map ticks itself when the truck gets there. Others are ticked by the driver or the office." onPick={(a) => add([{ name: a.line1 || a.city, kind: 'town', latitude: a.place.lat, longitude: a.place.lng }])} />
      {rows.map((r, i) => (
        <div key={r.key} className="flex flex-wrap items-center gap-2">
          <span aria-hidden className="w-5 text-center text-xs tabular-nums text-muted">{i + 1}</span>
          <div className="min-w-0 flex-1 basis-40"><Input aria-label={`Checkpoint ${i + 1}`} required maxLength={80} placeholder="Lokoja" disabled={!!r.passedAt} value={r.name} onChange={(e) => change(r.key, { name: e.target.value })} /></div>
          <div className="w-36"><Select aria-label={`Kind of checkpoint ${i + 1}`} disabled={!!r.passedAt} value={r.kind} onChange={(e) => change(r.key, { kind: e.target.value as Kind })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
          <Button size="icon" variant="ghost" aria-label={`Remove ${r.name || `checkpoint ${i + 1}`}`} disabled={!!r.passedAt} title={r.passedAt ? 'It was passed already, so it stays.' : undefined} icon={<X className="h-4 w-4" />} onClick={() => setRows(rows.filter((o) => o.key !== r.key))} />
        </div>
      ))}
      {rows.length < 30 && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => add([{ name: '', kind: 'town', latitude: null, longitude: null }])}>Add one by name</Button>}
    </FormDialog>
  );
}
