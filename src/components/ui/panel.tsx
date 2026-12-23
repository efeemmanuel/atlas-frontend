'use client';
/** Surfaces: Panel (the one card style; each theme draws it), page header, stat card. */
import { ArrowDownRight, ArrowUpRight, ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Model, useBrand, YardScene } from '../three/lazy';
import type { ModelKind } from '../three/scenes';
import { useSession } from '@/lib/session';
import { sectionFor } from '@/lib/nav';
import { ReactNode } from 'react';

export function Panel({ title, action, children, className = '', href, pad = true }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; href?: string; pad?: boolean }) {
  const body = (
    <section className={`panel rise ${pad ? 'p-5' : ''} ${href ? 'transition hover:-translate-y-0.5 hover:shadow-lg' : ''} ${className}`}>
      {(title || action) && (
        <header className={`mb-4 flex items-center justify-between gap-3 ${pad ? '' : 'px-5 pt-5'}`}>
          {title && <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-fg"><span aria-hidden className="h-4 w-1 rounded-full bg-brand" />{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
  return href ? <Link href={href} className="block rounded-panel outline-none focus-visible:ring-2 focus-visible:ring-brand">{body}</Link> : body;
}

/** Header art for each part of the app. */
const ART: Record<string, ModelKind> = { Operations: 'truck', Stock: 'warehouse', Fleet: 'truck', Records: 'parcel', Insight: 'store', Admin: 'store' };

/**
 * back: a link above the title, for pages inside a list (e.g. one order). badge: its status, beside the title.
 * A top-level screen (no back link) gets a banner: glass, a soft brand glow and its section's 3D model.
 */
export function PageHeader({ title, badge, subtitle, actions, back, flush }: { title: string; badge?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; flush?: boolean }) {
  const path = usePathname();
  const s = useSession();
  const kind = ART[sectionFor(path) ?? ''];
  const brand = useBrand();
  const text = (
    <div className="min-w-0">
      {back && <Link href={back.href} className="mb-2 inline-flex items-center gap-1 rounded-ctl text-[13px] font-medium text-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-brand"><ChevronLeft className="h-4 w-4" />{back.label}</Link>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h1 className={`${back || flush ? 'text-[26px]' : 'text-[30px]'} font-semibold leading-tight tracking-tight text-fg`}>{title}</h1>
        {badge}
      </div>
      {subtitle && <div className="mt-1.5 text-sm text-muted">{subtitle}</div>}
    </div>
  );
  if (back || flush || !kind) {
    return (
      <div className={`flex flex-wrap items-end justify-between gap-4 ${flush ? '' : 'mb-6 rise'}`}>
        {text}
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    );
  }
  return (
    <section className="panel rise relative mb-5 overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(420px_220px_at_88%_40%,var(--brand-soft),transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:radial-gradient(var(--line)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(90deg,transparent,black_60%)]" />
      <div className="relative flex items-center gap-4 p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          {text}
          {actions && <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {s.branding.show3d ? (
          // A small live yard: warehouses, stock and trucks on the move.
          <div aria-hidden className="pointer-events-none -my-6 -mr-6 hidden h-[190px] w-[360px] shrink-0 md:block [mask-image:linear-gradient(90deg,transparent,black_25%)]"><YardScene brand={brand} motion={s.motion} zoom={30} /></div>
        ) : (
          <div className="hidden shrink-0 sm:block"><Model kind={kind} show3d={false} motion={false} size={88} /></div>
        )}
      </div>
    </section>
  );
}

/**
 * A key number with its change against the previous period.
 * goodWhen says whether a rise is good news (orders) or bad (costs, late deliveries).
 */
export function StatCard({ label, value, hint, icon, change, goodWhen = 'up', href, tone }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode; change?: number | null; goodWhen?: 'up' | 'down'; href?: string; tone?: 'bad' | 'warn' }) {
  const good = change == null || change === 0 ? null : (change > 0) === (goodWhen === 'up');
  return (
    <Panel href={href}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className={`mt-2 text-3xl font-semibold tracking-tight ${tone === 'bad' ? 'text-bad' : tone === 'warn' ? 'text-warn' : 'text-fg'}`}>{value}</p>
        </div>
        {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl bg-brand-soft text-brand [&>svg]:h-5 [&>svg]:w-5">{icon}</span>}
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs">
        {change != null && (
          <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-medium ${good === null ? 'bg-surface-2 text-muted' : good ? 'bg-ok/12 text-ok' : 'bg-bad/12 text-bad'}`}>
            {change > 0 ? <ArrowUpRight className="h-3 w-3" /> : change < 0 ? <ArrowDownRight className="h-3 w-3" /> : null}
            {change > 0 ? '+' : ''}
            {change}%
          </span>
        )}
        {hint && <span className="text-muted">{hint}</span>}
      </div>
    </Panel>
  );
}
