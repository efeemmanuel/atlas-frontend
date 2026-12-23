/**
 * Whole pages for one record.
 *   RecordPage  reading it: a way back to the list, its name, status and actions, then its panels
 *   FormPage    writing it: same props as FormDrawer, for forms with product lines or many fields
 * Next.js keeps the last few pages alive, so key these on useRouter().bfcacheId: a click opens them
 * fresh, while the browser's Back and Forward bring a half-filled form back.
 */
'use client';
import { useRouter } from 'next/navigation';
import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Button } from './button';
import { EmptyState, Notice, Skeleton } from './feedback';
import type { FormShell } from './form-drawer';
import { Confirm } from './overlay';
import { PageHeader, Panel } from './panel';
import { useBrand, YardScene } from '../three/lazy';
import { useSession } from '@/lib/session';

export interface Back {
  href: string;
  label: string;
}

/** The glass header of a record or form page: soft brand glow, dot texture and a small live yard on wide screens. */
function Hero({ children }: { children: ReactNode }) {
  const s = useSession();
  const brand = useBrand();
  return (
    <section className="panel rise relative mb-5 overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(520px_240px_at_92%_10%,var(--brand-soft),transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-30 [background-image:radial-gradient(var(--line)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(90deg,transparent,black_70%)]" />
      {s.branding.show3d && (
        <div aria-hidden className="pointer-events-none absolute -right-6 -top-4 hidden h-[150px] w-[230px] opacity-90 md:block lg:h-[170px] lg:w-[300px] [mask-image:linear-gradient(90deg,transparent,black_35%)]"><YardScene brand={brand} motion={s.motion} zoom={26} /></div>
      )}
      <div className="relative p-5 sm:p-6 md:pr-[220px] lg:pr-[300px]">{children}</div>
    </section>
  );
}

export function RecordPage({ back, title, badge, subtitle, actions, error, loading, steps, side, children }: {
  back: Back;
  title: string;
  /** Status badges, beside the title. */
  badge?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  error?: string;
  loading?: boolean;
  /** How far along it is, across the top. */
  steps?: ReactNode;
  /** Panels for the narrower right-hand column (below the others on small screens). */
  side?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div>
      {/* Hero: where the record stands, at a glance, with its actions. */}
      <Hero>
        <PageHeader back={back} title={title} badge={badge && <span className="flex flex-wrap gap-1.5">{badge}</span>} subtitle={subtitle} actions={actions} flush />
        {!loading && steps && <div className="mt-5 border-t border-line pt-5">{steps}</div>}
      </Hero>
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      {loading && !error && <Panel><div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div></Panel>}
      {!loading && (
        <div className={side ? 'grid items-start gap-5 lg:grid-cols-3' : ''}>
          <div className={`min-w-0 space-y-5 ${side ? 'lg:col-span-2' : 'max-w-4xl'}`}>{children}</div>
          {side && <div className="min-w-0 space-y-5 lg:sticky lg:top-24">{side}</div>}
        </div>
      )}
    </div>
  );
}

export function FormPage({ back, title, onClose, onSubmit, submitLabel = 'Save', busy, error, dirty, readOnly, actions, after, summary, children }: FormShell & {
  back: Back;
  /** What has been filled in so far, beside the form on wide screens. Keep anything essential in the form too. */
  summary?: ReactNode;
}) {
  const id = useId();
  const router = useRouter();
  const [leaving, setLeaving] = useState<{ to?: string } | null>(null);
  const errorAt = useRef<HTMLDivElement>(null);
  const unsaved = !!dirty && !readOnly;
  useEffect(() => {
    if (error) errorAt.current?.scrollIntoView({ block: 'center' });
  }, [error]);

  // Ask before a link in the app, a refresh or closing the tab throws away what was typed.
  useEffect(() => {
    if (!unsaved) return;
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey || a.target === '_blank' || a.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      setLeaving({ to: a.pathname + a.search });
    };
    const unload = (e: BeforeUnloadEvent) => e.preventDefault();
    document.addEventListener('click', click, true);
    window.addEventListener('beforeunload', unload);
    return () => {
      document.removeEventListener('click', click, true);
      window.removeEventListener('beforeunload', unload);
    };
  }, [unsaved]);

  const close = () => {
    if (busy) return;
    if (unsaved) setLeaving({});
    else onClose();
  };
  const leave = () => {
    const to = leaving?.to;
    setLeaving(null);
    if (to) router.push(to);
    else onClose();
  };

  return (
    <div className={summary ? '' : 'max-w-4xl'}>
      <Hero><PageHeader back={back} title={title} subtitle={readOnly ? undefined : 'Fill in the details below, then save.'} flush /></Hero>
      {error && <div ref={errorAt} className="mb-4"><Notice>{error}</Notice></div>}
      <div className={summary ? 'grid items-start gap-4 lg:grid-cols-3' : ''}>
      <div className="min-w-0 space-y-4 lg:col-span-2">
        <Panel pad={false}>
          {/* Fields keep clear of the top bar and the buttons when the keyboard moves to them. */}
          <form id={id} className="p-5 sm:p-6 [&_:is(input,select,textarea,button)]:scroll-my-28" onSubmit={(e) => { e.preventDefault(); if (!busy) onSubmit(); }}>
            <fieldset disabled={readOnly} className="min-w-0 space-y-4 [counter-reset:section]">{children}</fieldset>
          </form>
        </Panel>
        {(actions || !readOnly) && (
          // A floating bar that stays in reach while scrolling, never over the last field.
          <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-end gap-2 rounded-panel border border-line p-3 shadow-[var(--shadow)]" style={{ background: 'linear-gradient(var(--surface), var(--surface)), var(--bg)' }}>
            {unsaved && <span className="mr-auto hidden items-center gap-2 pl-2 text-xs text-muted sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-warn" />Unsaved changes</span>}
            {actions && <div className={unsaved ? '' : 'mr-auto'}>{actions}</div>}
            {!readOnly && <Button variant="secondary" onClick={close}>Cancel</Button>}
            {!readOnly && <Button type="submit" form={id} busy={busy}>{submitLabel}</Button>}
          </div>
        )}
        {after}
      </div>
      {summary && <aside aria-label="Summary" className="hidden lg:sticky lg:top-24 lg:block">{summary}</aside>}
      </div>
      <Confirm open={!!leaving} onClose={() => setLeaving(null)} onConfirm={leave} title="Discard changes?" confirmLabel="Discard" danger>
        What you typed hasn&apos;t been saved.
      </Confirm>
    </div>
  );
}

/** A titled group of fields inside a form page. */
export function FormSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-t border-line pt-6 first:border-0 first:pt-0">
      <div className="flex items-start gap-3 [counter-increment:section]">
        <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand ring-1 ring-brand/20 before:content-[counter(section)]" />
        <div>
          <h2 className="pt-0.5 text-[15px] font-semibold tracking-tight text-fg">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** For addresses the user may not open. The menu check covers a screen; this covers "new" pages inside it. */
export function PageNotFound() {
  return <div className="panel"><EmptyState title="Page not found">This page doesn&apos;t exist, or it isn&apos;t part of your role.</EmptyState></div>;
}
