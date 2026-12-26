/**
 * The frame around sign-in, password and invitation pages.
 *
 * By default it is Atlas's own page: an animated 3D scene beside the form. A business can switch on its own look
 * (Appearance, "Use this look on sign-in pages"): its name, logo and colour. Which business: its own link (/login?b=<slug>), an invitation, or the last one signed in on this device.
 * Motion follows the device's reduced-motion setting.
 */
'use client';
import { Banknote, ShieldCheck, Truck } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { ReactNode, Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { DEFAULT_BRAND, SignInLook } from '@/lib/appearance';
import { SupplyChainScene } from './three/lazy';

interface Props { title: string; subtitle?: string; children: ReactNode; /** From an invitation: wins over the device's memory. */ look?: SignInLook | null }

export function AuthFrame(props: Props) {
  return <Suspense fallback={<AtlasFrame {...props} />}><Chooser {...props} /></Suspense>;
}

const noSubscribe = () => () => {};

function Chooser(props: Props) {
  const slug = useSearchParams().get('b');
  const [asked, setAsked] = useState<SignInLook | null>(null);
  // Read after the page loads (the server can't know it), so both draw the same first.
  const stored = useSyncExternalStore(noSubscribe, () => localStorage.getItem('atlas.signin'), () => undefined);
  const remembered = useMemo<SignInLook | null>(() => { try { return JSON.parse(stored ?? 'null'); } catch { return null; } }, [stored]);
  useEffect(() => {
    if (!slug) return;
    let on = true;
    fetch(`/api/sign-in-look/${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : { themed: false })).then((l: SignInLook) => on && setAsked(l), () => on && setAsked({ themed: false }));
    return () => { on = false; };
  }, [slug]);
  // A business's link decides alone; until it answers, nothing of another business shows.
  const look = props.look ?? (slug ? asked : remembered);
  const themed = !!look?.themed;
  useEffect(() => {
    document.documentElement.style.setProperty('--brand', themed ? look!.brandColor ?? DEFAULT_BRAND : DEFAULT_BRAND);
  }, [themed, look]);
  if ((slug && !asked && !props.look) || stored === undefined) return <div className="min-h-screen" />;
  return themed ? <ThemedFrame {...props} look={look!} /> : <AtlasFrame {...props} />;
}

const useMotion = () => {
  const [m] = useState(() => typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return m;
};

/** Atlas's own page, as it has always been. */
function AtlasFrame({ title, subtitle, children }: Props) {
  const motion = useMotion();
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <section className="relative h-64 overflow-hidden bg-[#1b2556] sm:h-80 lg:h-auto">
        <div className="absolute inset-0 bg-[radial-gradient(900px_500px_at_20%_10%,#2c3a86,transparent_60%),radial-gradient(700px_400px_at_90%_100%,#16805f55,transparent_60%)]" />
        <div className="absolute inset-0"><SupplyChainScene brand="#14b8a6" motion={motion} supply={false} /></div>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 p-6 lg:p-10">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-sm font-bold text-white backdrop-blur">A</span>
          <span className="text-lg font-semibold tracking-tight text-white">Atlas</span>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-[#141c45] via-[#141c45cc] to-transparent p-10 pt-24 lg:block">
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight text-white">Know who has your goods, and who has your money.</h2>
          <p className="mt-3 max-w-md text-sm text-white/70">Every delivery from pickup to doorstep, with one person responsible at each step and proof that it arrived.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {([[Truck, 'Live deliveries'], [ShieldCheck, 'Proof at the door'], [Banknote, 'Cash accounted for']] as const).map(([Icon, t]) => (
              <span key={t} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white backdrop-blur"><Icon className="h-3.5 w-3.5" /> {t}</span>
            ))}
          </div>
        </div>
      </section>
      <section className="flex items-center justify-center px-5 py-10 sm:px-10"><Form title={title} subtitle={subtitle} footer="© Atlas · Built in Lagos">{children}</Form></section>
    </main>
  );
}

function Form({ title, subtitle, children, footer, className = '' }: { title: string; subtitle?: string; children: ReactNode; footer: string; className?: string }) {
  return (
    <div className={`rise w-full max-w-sm ${className}`}>
      <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
      {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
      <div className="mt-8 space-y-5">{children}</div>
      <p className="mt-10 text-xs text-muted">{footer}</p>
    </div>
  );
}

/** The business's mark: its logo, or its first letter in its colour. */
function Mark({ look }: { look: SignInLook }) {
  const [broken, setBroken] = useState(false);
  const name = look.name ?? 'Your business';
  return (
    <span className="flex items-center gap-2.5">
      {look.logoUrl && !broken
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={look.logoUrl} alt="" className="h-9 w-9 rounded-xl object-contain" onError={() => setBroken(true)} />
        : <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-sm font-bold text-white">{name.charAt(0).toUpperCase()}</span>}
      <span className="text-lg font-semibold tracking-tight text-fg">{name}</span>
    </span>
  );
}

/** The business's own page: its name, logo and colour. */
function ThemedFrame({ title, subtitle, children, look }: Props & { look: SignInLook }) {
  return (
    <main className="page-bg flex min-h-screen flex-col">
      <div className="h-1 w-full bg-brand" />
      <header className="px-6 py-5"><Mark look={look} /></header>
      <div className="flex flex-1 items-center justify-center px-5 pb-16">
        <div className="panel w-full max-w-md p-8"><Form title={title} subtitle={subtitle} footer={`${look.name ?? ''} · runs on Atlas`}>{children}</Form></div>
      </div>
    </main>
  );
}
