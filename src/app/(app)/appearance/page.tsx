/**
 * Appearance (admins, settings.manage): the look everyone in the business sees.
 * Theme, brand colour, logo, 3D and animations. Changes preview at once and apply to
 * everyone after Save. Each person still picks light or dark for themselves.
 */
'use client';
import { Check, ImageUp, Monitor, Moon, RotateCcw, Sun } from 'lucide-react';
import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Model } from '@/components/three/lazy';
import { Button, Input, Notice, PageHeader, Panel, Segmented, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { applyBusiness, DEFAULT_BRAND, Theme, THEMES } from '@/lib/appearance';
import { useSession } from '@/lib/session';

const SWATCHES = ['#0f766e', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#0f172a'];

export default function AppearancePage() {
  const s = useSession();
  const toast = useToast();
  const b = s.branding;
  const [theme, setTheme] = useState<Theme>(b.theme);
  const [color, setColor] = useState(b.brandColor ?? DEFAULT_BRAND);
  const [logoUrl, setLogoUrl] = useState(b.logoUrl ?? '');
  const [show3d, setShow3d] = useState(b.show3d);
  const [animations, setAnimations] = useState(b.animations);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const valid = /^#[0-9a-fA-F]{6}$/.test(color);

  // Live preview while choosing (only on this screen until saved).
  useEffect(() => {
    if (valid) applyBusiness({ theme, brandColor: color, animations });
  }, [theme, color, animations, valid]);
  // Leaving without saving puts the saved look back.
  useEffect(() => () => applyBusiness(s.branding), [s.branding]);

  const dirty = theme !== b.theme || color !== (b.brandColor ?? DEFAULT_BRAND) || logoUrl !== (b.logoUrl ?? '') || show3d !== b.show3d || animations !== b.animations;

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api('/settings/organisation', { method: 'PATCH', body: { theme, brandColor: color.toLowerCase() === DEFAULT_BRAND ? null : color, logoUrl: logoUrl || null, show3d, animations } });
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
    const res = await fetch('/api/files', { method: 'POST', body: form });
    const data = await res.json().catch(() => ({}));
    if (res.ok) setLogoUrl(data.url);
    else setError(Array.isArray(data.message) ? data.message[0] : data.message ?? 'Upload failed.');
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
            <div role="radiogroup" aria-label="Theme" className="grid gap-4 sm:grid-cols-2">
              {THEMES.map((t) => (
                <button key={t.key} role="radio" aria-checked={theme === t.key} onClick={() => setTheme(t.key)} className={`group rounded-panel border-2 p-2 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${theme === t.key ? 'border-brand' : 'border-transparent hover:border-line'}`}>
                  <ThemePreview theme={t.key} color={valid ? color : DEFAULT_BRAND} />
                  <div className="flex items-center justify-between px-1 pt-3">
                    <div>
                      <p className="text-sm font-semibold text-fg">{t.name}</p>
                      <p className="text-xs text-muted">{t.about}</p>
                    </div>
                    {theme === t.key && <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-brand-fg"><Check className="h-3.5 w-3.5" /></span>}
                  </div>
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="Effects">
            <div className="space-y-5">
              <Switch checked={show3d} onChange={setShow3d} label="3D illustrations" help="Warehouses, vehicles and scenes in 3D. Off shows simple flat icons (lighter on older phones)." />
              <Switch checked={animations} onChange={setAnimations} label="Animations" help="Moving trucks, routes and smooth transitions. People whose device asks for less motion never see them." />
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
            <div className="flex justify-center gap-2">
              <Model kind="warehouse" show3d={show3d} motion={animations} size={100} />
              <Model kind="truck" show3d={show3d} motion={animations} size={100} />
              <Model kind="parcel" show3d={show3d} motion={animations} size={100} />
            </div>
          </Panel>
        </div>
      </div>

      {/* save bar */}
      <div className={`fixed inset-x-3 bottom-3 z-30 transition md:left-auto md:right-6 md:w-[480px] ${dirty ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'}`}>
        <div className="panel flex items-center justify-between gap-3 !bg-[color-mix(in_srgb,var(--surface)_100%,var(--bg))] p-3 pl-4 shadow-xl">
          <span className="text-sm text-fg">You have unsaved changes.</span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => { setTheme(b.theme); setColor(b.brandColor ?? DEFAULT_BRAND); setLogoUrl(b.logoUrl ?? ''); setShow3d(b.show3d); setAnimations(b.animations); }}>Discard</Button>
            <Button onClick={save} busy={busy} disabled={!valid}>Save for everyone</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A tiny drawing of each theme, so admins can see it before choosing. */
function ThemePreview({ theme, color }: { theme: Theme; color: string }) {
  const look = {
    glass: { bg: 'linear-gradient(135deg,#e6ecf7,#d8e2f3)', side: 'rgba(255,255,255,.6)', card: 'rgba(255,255,255,.7)', line: '#cbd5e1', radius: 10 },
    clean: { bg: '#f4f6fa', side: '#ffffff', card: '#ffffff', line: '#e4e7ec', radius: 6 },
    midnight: { bg: '#07080b', side: '#0d0f14', card: '#13161c', line: '#262a33', radius: 7 },
    command: { bg: 'linear-gradient(135deg,#dfe7f5,#c9d6ee)', side: 'rgba(255,255,255,.6)', card: 'rgba(255,255,255,.75)', line: '#cbd5e1', radius: 12 },
  }[theme];
  return (
    <div className="flex h-32 gap-2 overflow-hidden rounded-ctl p-2" style={{ background: look.bg }}>
      <div className="flex w-10 flex-col gap-1.5 p-1.5" style={{ background: look.side, borderRadius: look.radius }}>
        <span className="h-3 rounded" style={{ background: color }} />
        {[1, 2, 3, 4].map((i) => <span key={i} className="h-1.5 rounded" style={{ background: look.line }} />)}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        {theme === 'command' ? (
          <div className="relative flex-1 overflow-hidden" style={{ background: 'linear-gradient(160deg,#eef3fb,#c3d2ec)', borderRadius: look.radius }}>
            <span className="absolute bottom-3 left-6 h-5 w-10 rounded-sm bg-white/90 shadow" style={{ transform: 'skewY(-20deg)' }} />
            <span className="absolute bottom-5 left-16 h-7 w-12 rounded-sm bg-white shadow" style={{ transform: 'skewY(-20deg)' }} />
            <span className="absolute right-2 top-2 h-6 w-14 rounded bg-white/80 shadow" />
            <span className="absolute bottom-2 left-2 h-1.5 w-8 rounded" style={{ background: color }} />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-9 p-1.5" style={{ background: look.card, borderRadius: look.radius, border: `1px solid ${look.line}` }}>
                  <span className="block h-1 w-6 rounded" style={{ background: look.line }} />
                  <span className="mt-1.5 block h-2 w-8 rounded" style={{ background: i === 1 ? color : theme === 'midnight' ? '#e5e7eb' : '#334155' }} />
                </div>
              ))}
            </div>
            <div className="flex flex-1 items-end gap-1 p-2" style={{ background: look.card, borderRadius: look.radius, border: `1px solid ${look.line}` }}>
              {[40, 65, 35, 80, 55, 90, 60].map((h, i) => <span key={i} className="flex-1 rounded-t" style={{ height: `${h}%`, background: color, opacity: theme === 'midnight' ? 0.9 : 0.75, boxShadow: theme === 'midnight' ? `0 0 8px ${color}` : undefined }} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
