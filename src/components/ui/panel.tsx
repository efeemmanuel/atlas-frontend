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
    <section className={`panel rise ${pad ? 'panel-pad p-5' : 'panel-flush'} ${href ? 'transition hover:-translate-y-0.5 hover:shadow-lg' : ''} ${className}`}>
      {(title || action) && (
        <header className={`panel-head mb-4 flex items-center justify-between gap-3 ${pad ? '' : 'px-5 pt-5'}`}>
          {title && <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-fg"><span aria-hidden className="panel-mark h-4 w-1 rounded-full bg-brand" />{title}</h2>}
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
 * The title, description and trail go to the top bar. A list screen keeps only its action buttons here;
 * a record or form page (back, or flush inside its header card) also shows its title and status in the page.
 */
export function PageHeader({ title, badge, subtitle, actions, back, flush }: { title: string; badge?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; flush?: boolean }) {
  const inShell = useSetPageTitle({
    title,
    subtitle: back ? undefined : subtitle,
    crumbs: back ? [{ label: back.label, href: back.href }, { label: title }] : undefined,
    own: flush,
  });
  if (back && !flush && inShell) {
    return subtitle || actions ? (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="text-sm text-muted">{subtitle}</div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    ) : null;
  }
  if (!back && !flush && inShell) {
    return actions ? <div className="page-actions mb-4 flex flex-wrap items-center justify-end gap-2">{actions}</div> : null;
  }
  return (
    <div className={`flex flex-wrap items-start justify-between gap-4 ${flush ? '' : 'mb-5'}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 className="text-xl font-semibold leading-tight tracking-tight text-fg">{title}</h1>
          {badge}
        </div>
        {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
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
          <p className="stat-label text-xs font-medium text-muted">{label}{about && <>{' '}<About text={about} /></>}</p>
          <p className={`stat-value mt-2 whitespace-nowrap text-[clamp(1rem,11cqw,1.75rem)] font-semibold leading-tight tracking-tight tabular-nums ${tone === 'bad' ? 'text-bad' : tone === 'warn' ? 'text-warn' : 'text-fg'}`}>{value}</p>
        </div>
        {icon && <span className="stat-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl bg-brand-soft text-brand [&>svg]:h-5 [&>svg]:w-5">{icon}</span>}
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
