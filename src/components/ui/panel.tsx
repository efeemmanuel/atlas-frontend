'use client';
/** Surfaces: Panel (the one card style), page header, stat card. */
import { ArrowDownRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { About } from './tooltip';
import { useSetPageTitle } from '@/lib/page-title';
import { ReactNode } from 'react';

/** Something most people never need, one tap away. What was typed in it stays when it closes. */
export function Fold({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-ctl py-1 text-sm font-medium text-brand outline-none focus-visible:ring-2 focus-visible:ring-brand [&::-webkit-details-marker]:hidden"><ChevronDown aria-hidden className="h-4 w-4 transition group-open:rotate-180" />{label}</summary>
      <div className="mt-3 space-y-5">{children}</div>
    </details>
  );
}

export function Panel({ title, action, children, className = '', href, pad = true }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; href?: string; pad?: boolean }) {
  const body = (
    <section className={`panel rise ${pad ? 'panel-pad p-5' : 'panel-flush'} ${href ? 'transition hover:border-edge' : ''} ${className}`}>
      {(title || action) && (
        <header className={`panel-head mb-4 flex items-center justify-between gap-3 ${pad ? '' : 'px-5 pt-5'}`}>
          {title && <h2 className="text-base font-semibold tracking-tight text-fg">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
  return href ? <Link href={href} className="block rounded-panel outline-none focus-visible:ring-2 focus-visible:ring-brand">{body}</Link> : body;
}

/**
 * back: a link above the title, for pages inside a list (e.g. one order). badge: its status, beside the title.
 * The title is big, on top of the page, with the buttons beside it; the way back is in the top bar.
 * flush: inside the card of a record.
 */
export function PageHeader({ title, badge, subtitle, actions, back, flush }: { title: string; badge?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; flush?: boolean }) {
  useSetPageTitle({
    title,
    subtitle: back ? undefined : subtitle,
    crumbs: back ? [{ label: back.label, href: back.href }, { label: title }] : undefined,
    own: flush,
  });
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-3 ${flush ? '' : 'mb-5'}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 className={`font-semibold leading-tight tracking-tight text-fg ${flush ? 'text-xl' : 'text-2xl sm:text-[28px]'}`}>{title}</h1>
          {badge}
        </div>
        {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>button]:grow">{actions}</div>}
    </div>
  );
}

/**
 * A key number with its change against the previous period.
 * about: how it is worked out, when the label does not say it all.
 * goodWhen says whether a rise is good news (orders) or bad (costs, late deliveries).
 */
export function StatCard({ label, about, value, hint, icon, change, goodWhen = 'up', href, tone }: { label: string; about?: string; value: ReactNode; hint?: string; icon?: ReactNode; change?: number | null; goodWhen?: 'up' | 'down'; href?: string; tone?: 'bad' | 'warn' }) {
  const good = change == null || change === 0 ? null : (change > 0) === (goodWhen === 'up');
  return (
    <Panel href={href} className="stat h-full">
      <div className="stat-main @container flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="stat-label text-[13px] font-medium text-muted">{label}{about && <>{' '}<About text={about} /></>}</p>
          <p className={`stat-value mt-2 whitespace-nowrap text-[clamp(1rem,11cqw,1.75rem)] font-semibold leading-tight tracking-tight tabular-nums ${tone === 'bad' ? 'text-bad' : tone === 'warn' ? 'text-warn' : 'text-fg'}`}>{value}</p>
        </div>
        {icon && <span className="stat-icon shrink-0 text-muted [&>svg]:h-[18px] [&>svg]:w-[18px]">{icon}</span>}
      </div>
      <div className="stat-foot mt-3 flex items-center gap-2 text-xs">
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
