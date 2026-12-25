/** The forms of a trip, the same for the office and for the driver on their link: `path` is the trip's address in the API, and `onDone` gets the trip as it is now. */
'use client';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { Button, FormDialog, Input, ListSelect, Notice, PhotoPicker, Picked, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { CostKind } from './types';

export interface FormProps<T> { path: string; onClose: () => void; onDone: (trip: T, said: string) => void }

export const sendPhoto = (path: string) => async (photo: Blob) => {
  const body = new FormData();
  body.append('file', photo, 'photo.jpg');
  return (await api<{ id: string }>(`${path}/photos`, { method: 'POST', body })).id;
};

export function CheckForm<T>({ path, items, odometer, onClose, onDone }: FormProps<T> & { items: { name: string; must: boolean }[]; odometer: boolean }) {
  const { busy, error, setError, run } = useSave();
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const [km, setKm] = useState('');
  const bad = items.filter((i) => i.must && answers[i.name] === false);
  const save = () => {
    const open = items.filter((i) => answers[i.name] === undefined);
    if (open.length) return setError(`Answer every point. Missing: ${open.map((i) => i.name).join(', ')}.`);
    void run(async () => onDone(await api<T>(`${path}/check`, { method: 'POST', body: { items: items.map((i) => ({ name: i.name, ok: answers[i.name] })), note: text(note) ?? undefined, km: km ? Number(km) : undefined } }), bad.length ? 'Saved. The office was told what is wrong.' : 'Safety check done.'));
  };
  return (
    <FormDialog title="Safety check" submitLabel="Save the check" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">Walk around the vehicle and look at each point.</p>
      <ul className="divide-y divide-line">
        {items.map((i) => (
          <li key={i.name} className="flex items-center justify-between gap-3 py-2.5">
            <span className="min-w-0 text-sm font-medium text-fg">{i.name}{!i.must && <span className="block text-xs font-normal text-muted">Good to have</span>}</span>
            <span role="radiogroup" aria-label={i.name} className="flex shrink-0 gap-2">
              {([[true, 'OK', Check], [false, 'Not OK', X]] as const).map(([ok, label, Icon]) => (
                <button key={label} type="button" role="radio" aria-checked={answers[i.name] === ok} onClick={() => { setAnswers({ ...answers, [i.name]: ok }); setError(''); }}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-ctl border px-3 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${answers[i.name] === ok ? (ok ? 'border-ok bg-ok/12 text-ok' : 'border-bad bg-bad/12 text-bad') : 'border-edge bg-surface text-fg hover:bg-surface-2'}`}>
                  <Icon className="h-4 w-4" aria-hidden />{label}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {bad.length > 0 && <Notice tone="warn">The vehicle stays until this is put right and checked again.</Notice>}
      {odometer && <Input label="Odometer now (km)" type="number" inputMode="numeric" min={0} help="Used to check the fuel afterwards." value={km} onChange={(e) => setKm(e.target.value)} />}
      <Textarea label={bad.length ? 'What is wrong?' : 'Note'} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

export function SealForm<T>({ path, onClose, onDone }: FormProps<T>) {
  const { busy, error, setError, run } = useSave();
  const [number, setNumber] = useState('');
  const [photos, setPhotos] = useState<Picked[]>([]);
  const save = () => (photos.length ? void run(async () => onDone(await api<T>(`${path}/seal`, { method: 'POST', body: { number, photoId: photos[0].id } }), 'Seal saved.')) : setError('Add a photo of the seal.'));
  return (
    <FormDialog title="Seal the doors" submitLabel="Save the seal" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <Input label="Number on the seal" required minLength={2} maxLength={40} autoComplete="off" value={number} onChange={(e) => setNumber(e.target.value)} help="Whoever receives the goods reads it again before the doors are opened." />
      <PhotoPicker label="Photo of the closed doors with the seal" required max={1} photos={photos} onChange={setPhotos} upload={sendPhoto(path)} />
    </FormDialog>
  );
}

export function OdometerForm<T>({ path, kind, from, onClose, onDone }: FormProps<T> & { kind: 'start' | 'end'; from: number | null }) {
  const { busy, error, run } = useSave();
  const [km, setKm] = useState('');
  const save = () => run(async () => onDone(await api<T>(`${path}/odometer`, { method: 'POST', body: { kind, km: Number(km) } }), 'Odometer saved.'));
  return (
    <FormDialog title={kind === 'end' ? 'Odometer when it was back' : 'Odometer when it left'} submitLabel="Save" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <Input label="Km on the odometer" type="number" inputMode="numeric" required min={0} value={km} onChange={(e) => setKm(e.target.value)} help={kind === 'end' && from !== null ? `It said ${num(from)} km when it left.` : undefined} />
    </FormDialog>
  );
}

/** Something paid on the road. The driver always adds the receipt; the office may do without. */
export function ReceiptForm<T>({ path, types, currency, driver, checked, onClose, onDone }: FormProps<T> & { types: CostKind[]; currency: string; driver?: boolean; /** Somebody else looks at it first. */ checked?: boolean }) {
  const { busy, error, setError, run } = useSave();
  const { f, set, bind } = useForm({ costTypeId: '', amount: '', litres: '', note: '' });
  const [photos, setPhotos] = useState<Picked[]>([]);
  const fuel = types.find((t) => t.id === f.costTypeId)?.fuel;
  const save = () => {
    if (!f.costTypeId) return setError('Choose what it was for.');
    if (driver && !photos.length) return setError('Add a photo of the receipt.');
    void run(async () => onDone(await api<T>(`${path}/receipts`, { method: 'POST', body: { amount: Number(f.amount), costTypeId: f.costTypeId, litres: fuel ? Number(f.litres) : undefined, photoId: photos[0]?.id, note: text(f.note) ?? undefined } }), driver ? 'Sent to the office.' : checked ? 'Saved. Somebody else checks it.' : 'Saved, and counted as a cost of the trip.'));
  };
  return (
    <FormDialog title="Add a receipt" submitLabel={driver ? 'Send' : 'Save'} onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <ListSelect label="What for" required placeholder="Search" options={types.map((t) => ({ id: t.id, label: t.name }))} value={f.costTypeId} onChange={(costTypeId) => { set({ costTypeId }); setError(''); }} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Amount (${currency})`} type="number" inputMode="decimal" required min={0.01} step="0.01" {...bind('amount')} />
        {fuel && <Input label="Litres" type="number" inputMode="decimal" required min={0.1} max={5000} step="0.01" {...bind('litres')} />}
      </div>
      <PhotoPicker label="Photo of the receipt" required={driver} max={1} photos={photos} onChange={setPhotos} upload={sendPhoto(path)} help="Each picture can be used once." />
      <Input label="Note" maxLength={300} {...bind('note')} />
    </FormDialog>
  );
}

export const Small = (props: React.ComponentProps<typeof Button>) => <Button size="sm" variant="secondary" {...props} />;
