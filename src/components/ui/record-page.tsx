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

export interface Back {
  href: string;
  label: string;
}

export function RecordPage({ back, title, badge, actions, error, loading, side, children }: {
  back: Back;
  title: string;
  /** Status badges, under the title. */
  badge?: ReactNode;
  actions?: ReactNode;
  error?: string;
  loading?: boolean;
  /** Panels for the narrower right-hand column (below the others on small screens). */
  side?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div>
      <PageHeader back={back} title={title} subtitle={badge && <span className="flex flex-wrap gap-1.5">{badge}</span>} actions={actions} />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      {loading && !error && <Panel><div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div></Panel>}
      {!loading && (
        <div className={side ? 'grid items-start gap-4 lg:grid-cols-3' : ''}>
          <div className={`min-w-0 space-y-4 ${side ? 'lg:col-span-2' : 'max-w-4xl'}`}>{children}</div>
          {side && <div className="min-w-0 space-y-4">{side}</div>}
        </div>
      )}
    </div>
  );
}

export function FormPage({ back, title, onClose, onSubmit, submitLabel = 'Save', busy, error, dirty, readOnly, actions, after, children }: FormShell & { back: Back }) {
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
    <div className="max-w-4xl">
      <PageHeader back={back} title={title} />
      {error && <div ref={errorAt} className="mb-4"><Notice>{error}</Notice></div>}
      <div className="space-y-4">
        <Panel pad={false}>
          {/* Fields keep clear of the top bar and the buttons when the keyboard moves to them. */}
          <form id={id} className="p-5 [&_:is(input,select,textarea,button)]:scroll-my-24" onSubmit={(e) => { e.preventDefault(); if (!busy) onSubmit(); }}>
            <fieldset disabled={readOnly} className="min-w-0 space-y-4">{children}</fieldset>
          </form>
          {(actions || !readOnly) && (
            <div className="sticky bottom-0 z-10 flex flex-wrap justify-end gap-2 rounded-b-panel border-t border-line bg-[color-mix(in_srgb,var(--surface)_100%,var(--bg))] p-4">
              {actions && <div className="mr-auto">{actions}</div>}
              {!readOnly && <Button variant="secondary" onClick={close}>Cancel</Button>}
              {!readOnly && <Button type="submit" form={id} busy={busy}>{submitLabel}</Button>}
            </div>
          )}
        </Panel>
        {after}
      </div>
      <Confirm open={!!leaving} onClose={() => setLeaving(null)} onConfirm={leave} title="Discard changes?" confirmLabel="Discard" danger>
        What you typed hasn&apos;t been saved.
      </Confirm>
    </div>
  );
}

/** For addresses the user may not open. The menu check covers a screen; this covers "new" pages inside it. */
export function PageNotFound() {
  return <div className="panel"><EmptyState title="Page not found">This page doesn&apos;t exist, or it isn&apos;t part of your role.</EmptyState></div>;
}
