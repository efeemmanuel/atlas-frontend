/** A short form in a Dialog: the API's error on top, Cancel and one action at the bottom. Mount it to open it. */
'use client';
import { ReactNode, useId } from 'react';
import { Button } from './button';
import { Notice } from './feedback';
import { Dialog } from './overlay';

export function FormDialog({ title, onClose, onSubmit, submitLabel, busy, error, danger, children }: {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  busy?: boolean;
  error?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const close = () => !busy && onClose();
  return (
    <Dialog
      open
      onClose={close}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" form={id} variant={danger ? 'danger' : 'primary'} busy={busy}>{submitLabel}</Button>
        </>
      }
    >
      {error && <Notice>{error}</Notice>}
      <form id={id} className="max-h-[60vh] space-y-4 overflow-y-auto p-1" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); /* opened from a form: that one is not sent */ if (!busy) onSubmit(); }}>
        {children}
      </form>
    </Dialog>
  );
}
