/** The frame around every page before somebody is in: what Atlas does on the left, the form on the right. On a phone the form comes first. The same for every business. */
'use client';
import { ReactNode, useEffect } from 'react';
import { DEFAULT_BRAND } from '@/lib/appearance';
import { AtlasInThree } from './auth-art';

interface Props { title: string; subtitle?: ReactNode; children: ReactNode; /** Steps of a longer form: which one this is. */ step?: { at: number; of: number } }

const Atlas = () => (
  <span className="flex items-center gap-2.5">
    <span className="flex h-9 w-9 items-center justify-center rounded-ctl bg-brand text-base font-bold text-brand-fg">A</span>
    <span className="text-lg font-semibold tracking-tight text-fg">Atlas</span>
  </span>
);

export function AuthFrame({ title, subtitle, children, step }: Props) {
  // A business's colour may still be on this device.
  useEffect(() => { document.documentElement.style.setProperty('--brand', DEFAULT_BRAND); }, []);
  return (
    <main className="plain-page grid min-h-screen lg:grid-cols-2">
      <section className="order-2 flex flex-col items-center bg-[var(--art-page)] px-6 py-12 lg:order-1 lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden lg:p-10">
        <div className="hidden w-full lg:block"><Atlas /></div>
        <div className="flex w-full flex-1 items-center justify-center"><AtlasInThree /></div>
      </section>
      <section className="order-1 flex flex-col px-6 pb-12 pt-6 sm:px-10 lg:order-2 lg:py-10">
        <div className="lg:hidden"><Atlas /></div>
        <div className="flex flex-1 items-center justify-center pt-10 lg:pt-0">
          <div className="w-full max-w-sm">
            {step && (
              <div className="mb-6">
                <p className="text-sm font-medium text-muted">Step {step.at} of {step.of}</p>
                <div aria-hidden className="mt-2 flex gap-1.5">{Array.from({ length: step.of }, (_, i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < step.at ? 'bg-brand' : 'bg-fg/10'}`} />)}</div>
              </div>
            )}
            <h1 className="text-3xl font-semibold tracking-tight text-fg">{title}</h1>
            {subtitle && <p className="mt-2 text-base text-muted">{subtitle}</p>}
            <div className="mt-8 space-y-6">{children}</div>
          </div>
        </div>
      </section>
    </main>
  );
}
