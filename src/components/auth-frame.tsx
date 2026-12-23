/**
 * The frame around sign-in pages: an animated 3D city on one side, the form on the other.
 * Before sign-in the business isn't known, so it uses Atlas branding. Motion follows the
 * device's reduced-motion setting.
 */
'use client';
import { Boxes, ShieldCheck, Truck } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { SupplyChainScene } from './three/lazy';

export function AuthFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  // Which part of the chain to show: the modules of the business last signed in on this device (both if unknown).
  const [parts] = useState(() => {
    const m: string[] = typeof window === 'undefined' ? [] : JSON.parse(localStorage.getItem('atlas.modules') ?? '[]');
    const supply = m.some((k) => ['production', 'purchasing', 'suppliers', 'inventory'].includes(k));
    const logistics = m.some((k) => ['fleet', 'shipments', 'orders', 'costs'].includes(k));
    return supply || logistics ? { supply, logistics } : { supply: true, logistics: true };
  });
  const [motion] = useState(() => typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      {/* the scene */}
      <section className="relative h-64 overflow-hidden bg-[#1b2556] sm:h-80 lg:h-auto">
        <div className="absolute inset-0 bg-[radial-gradient(900px_500px_at_20%_10%,#2c3a86,transparent_60%),radial-gradient(700px_400px_at_90%_100%,#16805f55,transparent_60%)]" />
        <div className="absolute inset-0">
          <SupplyChainScene brand="#14b8a6" motion={motion} supply={parts.supply} logistics={parts.logistics} />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 p-6 lg:p-10">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-sm font-bold text-white backdrop-blur">A</span>
          <span className="text-lg font-semibold tracking-tight text-white">Atlas</span>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-[#141c45] via-[#141c45cc] to-transparent p-10 pt-24 lg:block">
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight text-white">From supplier to doorstep. One calm view.</h2>
          <p className="mt-3 max-w-md text-sm text-white/70">Stock, transfers, fleet and proof of delivery for every branch, with a clear chain of custody from warehouse to doorstep.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {[[Boxes, 'Live stock'], [Truck, 'Fleet & delivery'], [ShieldCheck, 'Chain of custody']].map(([I, t]) => {
              const Icon = I as typeof Boxes;
              return (
                <span key={t as string} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white backdrop-blur">
                  <Icon className="h-3.5 w-3.5" /> {t as string}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {/* the form */}
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="rise w-full max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
          <div className="mt-8 space-y-5">{children}</div>
          <p className="mt-10 text-xs text-muted">© Atlas · Built in Lagos</p>
        </div>
      </section>
    </main>
  );
}
