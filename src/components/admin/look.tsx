/** Settings, "Your look": the business's own logo and colour, on every page people see. A logo counts at once; a colour is shown while choosing and saved with the button. */
'use client';
import { ImageUp } from 'lucide-react';
import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Swatches } from '@/components/platform/swatches';
import { asText, Button, Notice, Panel, shrink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { DEFAULT_BRAND, showBrand } from '@/lib/appearance';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

export function YourLook() {
  return (
    <div className="space-y-4">
      <Logo />
      <Colour />
      <OwnAddress />
    </div>
  );
}

function Logo() {
  const s = useSession(), b = s.branding;
  const toast = useToast();
  const { busy, error, run } = useSave();
  const file = useRef<HTMLInputElement>(null);
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) void run(async () => {
      await api('/settings/logo', { method: 'PUT', body: { image: await asText(await shrink(f, 256, 1, 'image/png')) } });
      await s.reloadBranding();
      toast('Logo saved.');
    });
  };
  const remove = () => run(async () => {
    await api('/settings/appearance', { method: 'PATCH', body: { logoUrl: null } });
    await s.reloadBranding();
    toast('Logo removed.');
  });
  return (
    <Panel title="Logo">
      <div className="space-y-4">
        {error && <Notice>{error}</Notice>}
        <div className="flex items-center gap-4">
          {b.logoUrl
            // eslint-disable-next-line @next/next/no-img-element -- the business's own picture, from wherever they keep it
            ? <img src={b.logoUrl} alt="Your logo" className="h-16 w-16 rounded-ctl border border-line object-contain p-1" />
            : <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-ctl bg-brand text-xl font-semibold text-brand-fg">{b.name.charAt(0)}</span>}
          <div className="flex flex-wrap gap-2">
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={pick} aria-label="Choose a logo" />
            <Button variant="secondary" busy={busy} icon={<ImageUp className="h-4 w-4" />} onClick={() => file.current?.click()}>{b.logoUrl ? 'Change logo' : 'Add your logo'}</Button>
            {b.logoUrl && <Button variant="ghost" disabled={busy} onClick={() => void remove()}>Remove</Button>}
          </div>
        </div>
        <p className="text-sm text-muted">Your team, clients and riders see it on their pages, invoices and emails. A square picture works best.</p>
      </div>
    </Panel>
  );
}

function Colour() {
  const s = useSession(), b = s.branding;
  const toast = useToast();
  const { busy, error, run } = useSave();
  const now = b.brandColor ?? DEFAULT_BRAND;
  const [picked, setPicked] = useState<string>();
  const colour = picked ?? now;
  // Shown on this screen while choosing; leaving without saving puts the saved one back.
  useEffect(() => {
    if (!picked) return;
    showBrand(picked);
    return () => { showBrand(now); };
  }, [picked, now]);
  const save = () => run(async () => {
    await api('/settings/appearance', { method: 'PATCH', body: { brandColor: colour.toLowerCase() === DEFAULT_BRAND ? null : colour } });
    await s.reloadBranding();
    setPicked(undefined);
    toast('Colour saved.');
  });
  return (
    <Panel title="Colour">
      <div className="space-y-5">
        {error && <Notice>{error}</Notice>}
        <Swatches label="Buttons, links and what is chosen" value={colour} onChange={setPicked} />
        {colour !== now && (
          <div className="flex gap-2">
            <Button busy={busy} onClick={() => void save()}>Save colour</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setPicked(undefined)}>Keep the old one</Button>
          </div>
        )}
      </div>
    </Panel>
  );
}

function OwnAddress() {
  const { slug } = useSession().branding;
  const toast = useToast();
  if (!slug) return null;
  const url = `${window.location.origin}/login?b=${slug}`;
  return (
    <Panel title="Your sign-in page">
      <p className="text-sm text-muted">Send this link to your team. It opens with your logo and colour on any phone or computer.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="min-w-0 break-all rounded-ctl bg-surface-2 px-3 py-2 text-sm text-fg">{url}</code>
        <Button variant="secondary" onClick={() => navigator.clipboard.writeText(url).then(() => toast('Link copied.'), () => toast('Could not copy. Select the link instead.'))}>Copy link</Button>
      </div>
    </Panel>
  );
}
