/**
 * The frame around sign-in, password and invitation pages.
 *
 * By default it is Atlas's own page: an animated 3D city beside the form. A business can switch on its own look
 * (Appearance, "Use this look on sign-in pages"); then each theme lays the page out its own way, in the business's colour,
 * name and 3D pack. Which business: its own link (/login?b=<slug>), an invitation, or the last one signed in on this device.
 * Motion follows the business's setting and the device's reduced-motion setting.
 */
'use client';
import { Activity, Boxes, Radar, ShieldCheck, Truck } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { ReactNode, Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { DEFAULT_BRAND, SignInLook, Theme } from '@/lib/appearance';
import { SupplyChainScene, YardScene } from './three/lazy';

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
  const themed = !!look?.themed && !!look.theme;
  useEffect(() => {
    const h = document.documentElement;
    h.dataset.theme = themed ? look!.theme! : 'glass';
    h.style.setProperty('--brand', themed ? look!.brandColor ?? DEFAULT_BRAND : DEFAULT_BRAND);
  }, [themed, look]);
  if ((slug && !asked && !props.look) || stored === undefined) return <div className="min-h-screen" />;
  return themed ? <ThemedFrame {...props} look={look!} /> : <AtlasFrame {...props} />;
}

const useMotion = (allowed = true) => {
  const [m] = useState(() => typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return m && allowed;
};

/** Atlas's own page, as it has always been. */
function AtlasFrame({ title, subtitle, children }: Props) {
  // Which part of the chain to show: the modules of the business last signed in on this device (both if unknown).
  const [parts] = useState(() => {
    const m: string[] = typeof window === 'undefined' ? [] : JSON.parse(localStorage.getItem('atlas.modules') ?? '[]');
    const supply = m.some((k) => ['production', 'purchasing', 'suppliers', 'inventory'].includes(k));
    const logistics = m.some((k) => ['fleet', 'shipments', 'orders', 'costs'].includes(k));
    return supply || logistics ? { supply, logistics } : { supply: true, logistics: true };
  });
  const motion = useMotion();
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <section className="relative h-64 overflow-hidden bg-[#1b2556] sm:h-80 lg:h-auto">
        <div className="absolute inset-0 bg-[radial-gradient(900px_500px_at_20%_10%,#2c3a86,transparent_60%),radial-gradient(700px_400px_at_90%_100%,#16805f55,transparent_60%)]" />
        <div className="absolute inset-0"><SupplyChainScene brand="#14b8a6" motion={motion} supply={parts.supply} logistics={parts.logistics} /></div>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 p-6 lg:p-10">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-sm font-bold text-white backdrop-blur">A</span>
          <span className="text-lg font-semibold tracking-tight text-white">Atlas</span>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-[#141c45] via-[#141c45cc] to-transparent p-10 pt-24 lg:block">
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight text-white">From supplier to doorstep. One calm view.</h2>
          <p className="mt-3 max-w-md text-sm text-white/70">Stock, transfers, fleet and proof of delivery for every branch, with a clear chain of custody from warehouse to doorstep.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {([[Boxes, 'Live stock'], [Truck, 'Fleet & delivery'], [ShieldCheck, 'Chain of custody']] as const).map(([Icon, t]) => (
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
function Mark({ look, light = false }: { look: SignInLook; light?: boolean }) {
  const [broken, setBroken] = useState(false);
  const name = look.name ?? 'Your business';
  return (
    <span className="flex items-center gap-2.5">
      {look.logoUrl && !broken
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={look.logoUrl} alt="" className="h-9 w-9 rounded-xl object-contain" onError={() => setBroken(true)} />
        : <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-sm font-bold text-white">{name.charAt(0).toUpperCase()}</span>}
      <span className={`text-lg font-semibold tracking-tight ${light ? 'text-white' : 'text-fg'}`}>{name}</span>
    </span>
  );
}

const FOOT = (look: SignInLook) => `${look.name ?? ''} · runs on Atlas`;

function ThemedFrame({ title, subtitle, children, look }: Props & { look: SignInLook }) {
  const motion = useMotion(look.animations !== false);
  const brand = look.brandColor ?? DEFAULT_BRAND;
  const scene = look.show3d !== false ? <YardScene brand={brand} motion={motion} pack={look.scenePack} /> : null;
  const form = <Form title={title} subtitle={subtitle} footer={FOOT(look)}>{children}</Form>;
  const layouts: Record<Theme, ReactNode> = {
    // A 3D scene across the whole page, the form on frosted glass.
    glass: (
      <main className="relative min-h-screen overflow-hidden bg-[#0c1530]">
        <div className="absolute inset-0" style={{ background: `radial-gradient(900px 600px at 15% 10%, ${brand}55, transparent 60%), radial-gradient(800px 500px at 95% 100%, ${brand}33, transparent 60%)` }} />
        {scene && <div className="absolute inset-0 opacity-90">{scene}</div>}
        <div className="pointer-events-none absolute left-0 top-0 p-6 lg:p-10"><Mark look={look} light /></div>
        <div className="relative flex min-h-screen items-center justify-center px-5 py-24 lg:justify-end lg:px-16">
          <div className="w-full max-w-md rounded-3xl border border-white/30 bg-white/70 p-8 shadow-2xl backdrop-blur-xl dark:bg-slate-900/70">{form}</div>
        </div>
      </main>
    ),
    // Plain: a white page, the mark, a line in the brand colour, and nothing else.
    clean: (
      <main className="flex min-h-screen flex-col bg-surface">
        <div className="h-1 w-full bg-brand" />
        <header className="border-b border-line px-6 py-4"><Mark look={look} /></header>
        <div className="flex flex-1 items-center justify-center px-5 py-12">{form}</div>
      </main>
    ),
    // Dark, with a glowing drawing of routes between places.
    midnight: (
      <main className="dark grid min-h-screen bg-[#070b17] lg:grid-cols-[1.1fr_1fr]">
        <section className="relative h-64 overflow-hidden sm:h-80 lg:h-auto">
          <Routes brand={brand} motion={motion} />
          <div className="pointer-events-none absolute left-0 top-0 p-6 lg:p-10"><Mark look={look} light /></div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden p-10 lg:block">
            <p className="text-6xl font-semibold tracking-tight text-white" style={{ textShadow: `0 0 40px ${brand}` }}>Every delivery,<br />in the light.</p>
          </div>
        </section>
        <section className="flex items-center justify-center bg-[#0b1122] px-5 py-10 sm:px-10">{form}</section>
      </main>
    ),
    // A 3D stage, with the form docked at the bottom like the app's dock.
    command: (
      <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#0d1117]">
        <div className="absolute inset-0" style={{ background: `radial-gradient(1000px 600px at 50% 0%, ${brand}44, transparent 65%)` }} />
        {scene && <div className="absolute inset-x-0 top-0 h-[62vh]">{scene}</div>}
        <div className="pointer-events-none relative flex items-center justify-between p-6 lg:p-8"><Mark look={look} light /></div>
        <div className="relative mt-auto flex justify-center px-4 pb-6">
          <div className="w-full max-w-3xl rounded-[28px] border border-white/10 bg-surface/95 p-6 shadow-2xl backdrop-blur sm:p-8">
            <div className="mx-auto max-w-sm">{form}</div>
          </div>
        </div>
      </main>
    ),
    // A control room: a live map on the wall, a slim rail with the form, a status line along the bottom.
    tower: (
      <main className="grid min-h-screen bg-[#05080f] lg:grid-cols-[1fr_420px]">
        <section className="relative h-72 overflow-hidden lg:h-auto">
          <ControlRoom brand={brand} motion={motion} />
          <div className="pointer-events-none absolute left-0 top-0 p-6"><Mark look={look} light /></div>
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-6 overflow-hidden border-t border-white/10 bg-black/60 px-5 py-2 font-mono text-[11px] uppercase tracking-wider text-white/70">
            <span className="flex items-center gap-1.5" style={{ color: brand }}><Activity className="h-3.5 w-3.5" />Live</span>
            <span>Fleet tracking</span><span>Branches online</span><span>Chain of custody</span><span className="hidden sm:inline">Proof of delivery</span>
            <span className="ml-auto flex items-center gap-1.5"><Radar className="h-3.5 w-3.5" />All systems normal</span>
          </div>
        </section>
        <section className="flex items-center justify-center border-l border-line bg-surface px-6 py-10">{form}</section>
      </main>
    ),
  };
  return layouts[look.theme ?? 'glass'] ?? layouts.glass;
}

/** Midnight's drawing: places joined by glowing routes, a light travelling along them. */
function Routes({ brand, motion }: { brand: string; motion: boolean }) {
  const places: [number, number][] = [[80, 120], [230, 70], [360, 170], [180, 260], [470, 90], [520, 280], [330, 350], [90, 380], [600, 190]];
  const roads: [number, number][] = [[0, 1], [1, 2], [0, 3], [3, 2], [1, 4], [4, 8], [2, 5], [5, 8], [3, 6], [6, 5], [3, 7], [6, 7]];
  return (
    <svg viewBox="0 0 680 440" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs><filter id="glow"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      <rect width="680" height="440" fill="#070b17" />
      {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={(i * 137) % 680} cy={(i * 89) % 440} r={i % 5 === 0 ? 1.2 : 0.6} fill="#fff" opacity={0.25} />)}
      {roads.map(([a, b], i) => <path key={i} id={`r${i}`} d={`M${places[a][0]},${places[a][1]} L${places[b][0]},${places[b][1]}`} stroke={brand} strokeOpacity={0.45} strokeWidth={1.5} fill="none" filter="url(#glow)" />)}
      {places.map(([x, y], i) => <g key={i} filter="url(#glow)"><circle cx={x} cy={y} r={7} fill={brand} opacity={0.25} /><circle cx={x} cy={y} r={3.5} fill={brand} /></g>)}
      {motion && roads.slice(0, 6).map((_, i) => (
        <circle key={i} r={3} fill="#fff" filter="url(#glow)"><animateMotion dur={`${3 + i}s`} repeatCount="indefinite"><mpath href={`#r${i}`} /></animateMotion></circle>
      ))}
    </svg>
  );
}

/** Control Tower's picture: a map wall with a grid, roads, vehicles and a radar sweep. */
function ControlRoom({ brand, motion }: { brand: string; motion: boolean }) {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#fff" strokeOpacity="0.06" /></pattern>
        <radialGradient id="sweep"><stop offset="0%" stopColor={brand} stopOpacity="0.5" /><stop offset="100%" stopColor={brand} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="800" height="500" fill="#05080f" />
      <rect width="800" height="500" fill="url(#grid)" />
      <path d="M0 330 C160 300 240 360 400 320 S640 260 800 300" stroke="#fff" strokeOpacity="0.18" strokeWidth="10" fill="none" />
      <path d="M120 0 C150 160 260 220 300 500" stroke="#fff" strokeOpacity="0.14" strokeWidth="7" fill="none" />
      <path d="M560 0 C540 140 620 260 700 500" stroke="#fff" strokeOpacity="0.12" strokeWidth="6" fill="none" />
      <path d="M0 140 L800 180" stroke="#fff" strokeOpacity="0.1" strokeWidth="5" fill="none" />
      <g transform="translate(560 160)">
        {[60, 120, 180].map((r) => <circle key={r} r={r} fill="none" stroke={brand} strokeOpacity="0.25" />)}
        <path d="M0 0 L180 0 A180 180 0 0 0 127 -127 Z" fill="url(#sweep)">{motion && <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="6s" repeatCount="indefinite" />}</path>
      </g>
      {([[200, 318], [420, 316], [640, 292], [270, 420], [160, 150], [610, 120]] as const).map(([x, y], i) => (
        <g key={i}><circle cx={x} cy={y} r="10" fill={brand} opacity="0.2">{motion && <animate attributeName="r" values="6;14;6" dur={`${2 + (i % 3)}s`} repeatCount="indefinite" />}</circle><circle cx={x} cy={y} r="4" fill={brand} /></g>
      ))}
    </svg>
  );
}
