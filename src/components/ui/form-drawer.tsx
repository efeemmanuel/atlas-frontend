/**
 * A form in a Drawer: scrolling fields, the API's error on top, one Save button at the bottom.
 * Asks before throwing away unsaved changes. readOnly shows the same fields without editing.
 */
'use client';
import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Button } from './button';
import { Notice } from './feedback';
import { Confirm, Drawer } from './overlay';

/** What FormDrawer and FormPage both take. */
export interface FormShell {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel?: string;
  busy?: boolean;
  error?: string;
  dirty?: boolean;
  readOnly?: boolean;
  /** Other actions, on the left of the footer (e.g. Deactivate). */
  actions?: ReactNode;
  /** Content below the form that saves by itself (e.g. a customer's addresses). */
  after?: ReactNode;
  children: ReactNode;
}

export function FormDrawer({ title, onClose, onSubmit, submitLabel = 'Save', busy, error, dirty, readOnly, actions, after, children }: FormShell) {
  const id = useId();
  const [leaving, setLeaving] = useState(false);
  const errorAt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) errorAt.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  const close = () => {
    if (busy) return;
    if (dirty && !readOnly) setLeaving(true);
    else onClose();
  };

  return (
    <>
      <Drawer
        open
        onClose={close}
        title={title}
        footer={
          <>
            {actions && <div className="mr-auto">{actions}</div>}
            <Button variant="secondary" onClick={close}>{readOnly ? 'Close' : 'Cancel'}</Button>
            {!readOnly && <Button type="submit" form={id} busy={busy}>{submitLabel}</Button>}
          </>
        }
      >
        {error && <div ref={errorAt}><Notice>{error}</Notice></div>}
        <form id={id} onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); /* opened from a form: that one is not sent */ if (!busy) onSubmit(); }}>
          <fieldset disabled={readOnly} className="min-w-0 space-y-4">{children}</fieldset>
        </form>
        {after}
      </Drawer>
      <Confirm open={leaving} onClose={() => setLeaving(false)} onConfirm={onClose} title="Discard changes?" confirmLabel="Discard" danger>
        What you typed hasn&apos;t been saved.
      </Confirm>
    </>
  );
}
