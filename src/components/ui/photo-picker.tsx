/** Photos for a form, taken with the phone or chosen. Made smaller here, then uploaded one by one with `upload`, which gives back an id. */
'use client';
import { Camera, X } from 'lucide-react';
import { useId, useState } from 'react';
import { Notice, Skeleton } from './feedback';

export interface Picked { id: string; url: string }

export function PhotoPicker({ label, help, max, photos, onChange, upload, required, camera }: { label: string; help?: string; max: number; photos: Picked[]; onChange: (change: (p: Picked[]) => Picked[]) => void; upload: (file: Blob) => Promise<string>; required?: boolean; /** Proof from the spot: opens the camera, and stays small enough for a bad network. */ camera?: boolean }) {
  const id = useId();
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');
  const add = async (files: File[]) => {
    setError(files.length > max - photos.length ? `At most ${max} photos.` : '');
    const some = files.slice(0, max - photos.length);
    setBusy(some.length);
    for (const file of some) {
      try {
        const small = await shrink(file, camera ? 1000 : 1600, camera ? 0.7 : 0.82);
        const saved = await upload(small);
        onChange((p) => [...p, { id: saved, url: URL.createObjectURL(small) }]);
      } catch (e) {
        setError((e as Error).message);
      }
      setBusy((n) => n - 1);
    }
  };
  return (
    <div className="space-y-1.5">
      <span id={`${id}-label`} className="block text-sm font-medium text-fg">{label}{required && <span className="text-bad"> *</span>}</span>
      <div className="flex flex-wrap gap-3">
        {photos.map((p, i) => (
          <div key={p.id} className="relative size-24">
            {/* eslint-disable-next-line @next/next/no-img-element -- held in this page, nothing to optimise */}
            <img src={p.url} alt={`Photo ${i + 1}`} className="size-24 rounded-ctl border border-line object-cover" />
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => { URL.revokeObjectURL(p.url); onChange((all) => all.filter((x) => x.id !== p.id)); }} className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full border border-edge bg-surface text-fg shadow-sm hover:bg-surface-2"><X className="size-4" /></button>
          </div>
        ))}
        {Array.from({ length: busy }, (_, i) => <Skeleton key={i} className="size-24" />)}
        {photos.length + busy < max && (
          <label className="relative grid size-24 cursor-pointer place-items-center rounded-ctl border border-dashed border-muted/50 text-center text-xs font-medium text-fg transition focus-within:border-brand focus-within:ring-2 focus-within:ring-brand-soft hover:bg-surface-2">
            <span><Camera className="mx-auto mb-1 size-6 text-muted" aria-hidden />Add photo</span>
            <input type="file" accept="image/*" multiple={max > 1} capture={camera ? 'environment' : undefined} className="sr-only" required={required && !photos.length} aria-labelledby={`${id}-label`} aria-describedby={help ? `${id}-help` : undefined} onClick={(e) => { e.currentTarget.value = ''; }} onChange={(e) => add([...(e.target.files ?? [])])} />
          </label>
        )}
      </div>
      {help && <p id={`${id}-help`} className="text-xs text-muted">{help}</p>}
      {error && <Notice>{error}</Notice>}
    </div>
  );
}

/** A picture as text, for the few that travel inside the answer itself. */
export const asText = (file: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(new Error("This picture can't be read.")); r.readAsDataURL(file); });

/** So many pixels at most, as JPG (or PNG, which can be see-through): a phone's picture of 8 MB becomes a few hundred KB. */
export async function shrink(file: File, most: number, quality: number, type = 'image/jpeg'): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => { throw new Error("This picture can't be read. Choose a JPG or PNG."); });
  const by = Math.min(1, most / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * by);
  canvas.height = Math.round(image.height * by);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("This picture can't be read."))), type, quality));
}
