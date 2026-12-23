/** Surfaces: Panel (the one card style; each theme draws it), page header, stat card. */
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { ReactNode } from 'react';

export function Panel({ title, action, children, className = '', href, pad = true }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; href?: string; pad?: boolean }) {
  const body = (
    <section className={`panel rise ${pad ? 'p-5' : ''} ${href ? 'transition hover:-translate-y-0.5 hover:shadow-lg' : ''} ${className}`}>
      {(title || action) && (
        <header className={`mb-4 flex items-center justify-between gap-3 ${pad ? '' : 'px-5 pt-5'}`}>
          {title && <h2 className="text-sm font-semibold text-fg">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
  return href ? <Link href={href} className="block rounded-panel outline-none focus-visible:ring-2 focus-visible:ring-brand">{body}</Link> : body;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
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
