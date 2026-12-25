/**
 * Appearance (admins, appearance.manage): the look everyone in the business sees.
 * Theme, 3D pack, brand colour, logo, 3D and animations. Changes preview at once and apply to
 * everyone after Save. Each person still picks light or dark for themselves.
 */
'use client';
import { ImageUp, Monitor, Moon, RotateCcw, Sun } from 'lucide-react';
import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Model } from '@/components/three/lazy';
import { SceneChoice } from '@/components/three/scene-choice';
import { ThemeChoice } from '@/components/theme-choice';
import { Button, Input, Notice, PageHeader, Panel, Segmented, Switch, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { motionAllowed, applyBusiness, DEFAULT_BRAND, ScenePack, SWATCHES, Theme } from '@/lib/appearance';
import { exactMoney } from '@/lib/format';
import { useSession } from '@/lib/session';

export default function AppearancePage() {
  const s = useSession();
  const toast = useToast();
  const b = s.branding;
  const [theme, setTheme] = useState<Theme>(b.theme);
  const [scenePack, setScenePack] = useState<ScenePack>(b.scenePack);
  const [color, setColor] = useState(b.brandColor ?? DEFAULT_BRAND);
  const [logoUrl, setLogoUrl] = useState(b.logoUrl ?? '');
  const [show3d, setShow3d] = useState(b.show3d);
  const [animations, setAnimations] = useState(b.animations);
  const [themedSignIn, setThemedSignIn] = useState(b.themedSignIn);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const valid = /^#[0-9a-fA-F]{6}$/.test(color);

  // Live preview while choosing (only on this screen until saved).
  useEffect(() => {
    if (valid) applyBusiness({ theme, scenePack, brandColor: color, animations }, false);
  }, [theme, scenePack, color, animations, valid]);
  // Leaving without saving puts the saved look back.
  useEffect(() => () => applyBusiness(s.branding), [s.branding]);

  // What the plan asks for a look it doesn't include, if Atlas offers it.
  const [offers, setOffers] = useState<Record<string, string>>({});
  useEffect(() => {
    api('/settings/appearance/offers').then(
      (o: { currency: string; period: string; prices: Record<string, number> }) => setOffers(Object.fromEntries(Object.entries(o.prices).map(([k, p]) => [k, p ? `${exactMoney(p, o.currency)} a ${o.period === 'yearly' ? 'year' : 'month'}` : 'Free to add']))),
      () => undefined,
    );
  }, []);

  const locked = [!b.themes.includes(theme) && 'theme', !b.scenePacks.includes(scenePack) && '3D pack'].filter(Boolean).join(' and ');
  const dirty = theme !== b.theme || scenePack !== b.scenePack || color !== (b.brandColor ?? DEFAULT_BRAND) || logoUrl !== (b.logoUrl ?? '') || show3d !== b.show3d || animations !== b.animations || themedSignIn !== b.themedSignIn;

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api('/settings/appearance', { method: 'PATCH', body: { ...(theme !== b.theme && { theme }), ...(scenePack !== b.scenePack && { scenePack }), brandColor: color.toLowerCase() === DEFAULT_BRAND ? null : color, logoUrl: logoUrl || null, show3d, animations, themedSignIn } });
      await s.reloadBranding();
      toast('Appearance saved. Everyone in your business will see it.');
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    setError('');
    const form = new FormData();
    form.append('file', f);
    await api('/files', { method: 'POST', body: form }).then((r) => setLogoUrl(r.url), (x) => setError(x.message));
    setUploading(false);
    e.target.value = '';
  }

  return (
    <div className="pb-24">
      <PageHeader title="Appearance" subtitle="How Atlas looks for everyone in your business. Your brand colour carries through every theme." />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Panel title="Theme">
            <ThemeChoice value={theme} onChange={setTheme} color={valid ? color : DEFAULT_BRAND} allowed={b.themes} offers={offers} />
          </Panel>

          <Panel title="3D pack">
            <p className="mb-4 text-sm text-muted">Scenes on the dashboard and on top of lists, and the small models around the app, come from the pack you choose.</p>
            {show3d ? <SceneChoice value={scenePack} onChange={setScenePack} allowed={b.scenePacks} offers={offers} motion={motionAllowed(animations)} /> : <Notice tone="info">3D illustrations are off. Switch them on under Effects to choose a pack.</Notice>}
          </Panel>

          <Panel title="Effects">
            <div className="space-y-5">
              <Switch checked={show3d} onChange={setShow3d} label="3D illustrations" help="Warehouses, vehicles and scenes in 3D. Off shows simple flat icons (lighter on older phones)." />
              <Switch checked={animations} onChange={setAnimations} label="Animations" help="Moving trucks, routes and smooth transitions. People whose device asks for less motion never see them." />
            </div>
          </Panel>

          <Panel title="Sign-in pages">
            <div className="space-y-4">
              <Switch checked={themedSignIn} onChange={setThemedSignIn} label="Use this look on sign-in pages" help="Sign in, forgotten password and invitation pages take your theme, colour, name and 3D pack, each theme with its own layout. Off keeps Atlas's own sign-in page." />
              {themedSignIn && b.slug && <SignInLink slug={b.slug} />}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Brand colour">
            <div className="flex flex-wrap gap-2">
              {SWATCHES.map((c) => (
                <button key={c} onClick={() => setColor(c)} aria-label={`Use ${c}`} className={`h-9 w-9 rounded-full outline-none ring-offset-2 ring-offset-[var(--surface)] transition focus-visible:ring-2 focus-visible:ring-brand ${color.toLowerCase() === c ? 'ring-2 ring-fg' : ''}`} style={{ background: c }} />
              ))}
              <label className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border border-dashed border-muted" title="Pick any colour">
                <input type="color" value={valid ? color : DEFAULT_BRAND} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Pick any colour" />
                <span className="flex h-full items-center justify-center text-lg text-muted">+</span>
              </label>
            </div>
            <div className="mt-4 flex items-end gap-2">
              <div className="flex-1"><Input label="Hex code" value={color} onChange={(e) => setColor(e.target.value)} error={valid ? undefined : 'Use a code like #0F766E.'} /></div>
              <Button variant="ghost" size="icon" title="Atlas default" aria-label="Use Atlas default colour" onClick={() => setColor(DEFAULT_BRAND)} icon={<RotateCcw className="h-4 w-4" />} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button size="sm">Primary</Button>
              <Button size="sm" variant="secondary">Secondary</Button>
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand">Badge</span>
            </div>
          </Panel>

          <Panel title="Logo">
            <div className="flex items-center gap-4">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="Your logo" className="h-16 w-16 rounded-ctl border border-line bg-white object-contain p-1" />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-ctl bg-brand text-xl font-bold text-brand-fg">{b.name.charAt(0)}</span>
              )}
              <div className="space-y-2">
                <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload} />
                <Button variant="secondary" size="sm" busy={uploading} icon={<ImageUp className="h-4 w-4" />} onClick={() => file.current?.click()}>Upload</Button>
                {logoUrl && <Button variant="ghost" size="sm" onClick={() => setLogoUrl('')}>Remove</Button>}
              </div>
            </div>
            <p className="mt-3 text-xs text-muted">PNG, JPG or WebP, square works best. Uploading needs file storage set up under Integrations.</p>
          </Panel>

          <Panel title="Your own display">
            <p className="mb-3 text-xs text-muted">Light or dark is each person&apos;s choice. This only changes it for you.</p>
            <Segmented label="Light or dark" value={s.mode} onChange={s.setMode} items={[{ value: 'light', label: <><Sun /> Light</> }, { value: 'dark', label: <><Moon /> Dark</> }, { value: 'system', label: <><Monitor /> Device</> }]} />
          </Panel>

          <Panel title="3D preview">
            <div className="flex flex-wrap justify-center gap-2">
              <Model kind="warehouse" show3d={show3d} motion={motionAllowed(animations)} size={100} />
              <Model kind="truck" show3d={show3d} motion={motionAllowed(animations)} size={100} />
              <Model kind="van" show3d={show3d} motion={motionAllowed(animations)} size={100} />
              <Model kind="parcel" show3d={show3d} motion={motionAllowed(animations)} size={100} />
            </div>
          </Panel>
        </div>
      </div>

      {/* save bar */}
      <div inert={!dirty} className={`fixed inset-x-3 bottom-[calc(0.75rem+var(--foot,0px))] z-30 transition md:left-auto md:right-6 md:w-[480px] ${dirty ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'}`}>
        <div className="panel flex items-center justify-between gap-3 solid p-3 pl-4 shadow-xl">
          <span className="text-sm text-fg">{locked ? <>You are trying a {locked} your plan doesn&apos;t have. {s.can('support.use') ? <TextLink href="/support">Ask Atlas for it</TextLink> : 'Ask Atlas support for it.'}</> : 'You have unsaved changes.'}</span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => { setTheme(b.theme); setScenePack(b.scenePack); setColor(b.brandColor ?? DEFAULT_BRAND); setLogoUrl(b.logoUrl ?? ''); setShow3d(b.show3d); setAnimations(b.animations); }}>Discard</Button>
            {!locked && <Button onClick={save} busy={busy} disabled={!valid}>Save for everyone</Button>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The business's own sign-in address: it opens with this look on any device. */
function SignInLink({ slug }: { slug: string }) {
  const toast = useToast();
  const url = typeof window === 'undefined' ? `/login?b=${slug}` : `${window.location.origin}/login?b=${slug}`;
  return (
    <div className="rounded-ctl bg-surface-2 p-3 text-sm">
      <p className="text-muted">Your own sign-in link. On a device where somebody already signed in, the look shows by itself.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <code className="break-all rounded bg-surface px-2 py-1 text-xs text-fg">{url}</code>
        <Button variant="secondary" size="sm" onClick={() => navigator.clipboard.writeText(url).then(() => toast('Link copied'))}>Copy</Button>
      </div>
    </div>
  );
}
