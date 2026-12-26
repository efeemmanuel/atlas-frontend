/**
 * Overlays: Dialog (centred; confirms and short forms), Drawer (side panel; quick looks and add/edit forms without product lines)
 * and Menu (a dropdown). All close on Escape and outside click and keep keyboard focus inside.
 */
'use client';
import { Ellipsis, X } from 'lucide-react';
import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './button';

/** Open overlays, oldest first. Escape closes only the newest, so a dialog over a drawer closes alone. */
const layers: symbol[] = [];

function useEscape(open: boolean, onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const me = Symbol();
    layers.push(me);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && layers.at(-1) === me && latest.current();
    document.addEventListener('keydown', k);
    return () => {
      document.removeEventListener('keydown', k);
      layers.splice(layers.indexOf(me), 1);
    };
  }, [open]);
}

function useFocusIn(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || !ref.current) return;
    const before = document.activeElement as HTMLElement | null;
    const first = ref.current.querySelector<HTMLElement>('input:enabled,select:enabled,textarea:enabled,button:enabled:not([data-close])');
    // A field that takes the focus by itself keeps it.
    if (!before || !ref.current.contains(before)) (first ?? ref.current).focus();
    return () => before?.focus();
  }, [open]);
  return ref;
}

/** Next.js hides a page it leaves instead of removing it, which misses what is drawn on <body>. So hide that here. */
function useHideWithPage(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.display = '';
    return () => {
      el.style.display = 'none';
    };
  }, [open]);
  return ref;
}

export function Dialog({ open, onClose, title, children, footer, width = 'max-w-md' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEscape(open, onClose);
  const ref = useFocusIn(open);
  const layer = useHideWithPage(open);
  if (!open) return null;
  // Drawn on <body>: inside a frosted panel, "fixed" would be trapped in that panel.
  return createPortal(
    <div ref={layer} className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`panel rise relative flex max-h-[calc(100dvh-2rem)] w-full ${width} flex-col solid p-6 outline-none`}>
        <div className="mb-4 flex shrink-0 items-center justify-between">
          <h2 className="text-lg font-semibold text-fg">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" data-close icon={<X className="h-4 w-4" />} />
        </div>
        {/* Only the middle scrolls, so the buttons stay on screen however long the form is. */}
        <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">{children}</div>
        {footer && <div className="mt-6 flex shrink-0 justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Ask before anything destructive. */
export function Confirm({ open, onClose, onConfirm, title, children, confirmLabel = 'Confirm', danger, busy }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; children: ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean }) {
  return (
    <Dialog open={open} onClose={onClose} title={title} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} busy={busy}>{confirmLabel}</Button></>}>
      <div className="text-sm text-muted">{children}</div>
    </Dialog>
  );
}

export function Drawer({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEscape(open, onClose);
  const ref = useFocusIn(open);
  const layer = useHideWithPage(open);
  if (!open) return null;
  // On <body> for the same reason as Dialog.
  return createPortal(
    <div ref={layer} className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="panel absolute inset-y-2 right-2 flex w-[min(480px,calc(100vw-16px))] flex-col solid outline-none">
        <div className="flex items-center justify-between border-b border-line p-5">
          <h2 className="text-lg font-semibold text-fg">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" data-close icon={<X className="h-4 w-4" />} />
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line p-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** A small window in the bottom right corner; the screen behind it stays in use. On a phone it comes up from the bottom, over the screen. `onLink`: a link in it was pressed. */
export function Corner({ title, icon, actions, onClose, onLink, children, footer }: { title: string; icon?: ReactNode; actions?: ReactNode; onClose: () => void; onLink?: () => void; children: ReactNode; footer?: ReactNode }) {
  useEscape(true, onClose);
  const ref = useFocusIn(true);
  return (
    <div className="corner fixed inset-x-0 bottom-0 z-40 md:inset-x-auto md:bottom-[calc(1.25rem+var(--foot,0px))] md:right-6">
      <div className="fixed inset-0 bg-black/40 md:hidden" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-label={title} onClick={(e) => { if ((e.target as Element).closest('a')) onLink?.(); }} className="panel solid rise relative flex h-[85dvh] flex-col overflow-hidden outline-none max-md:rounded-b-none md:h-[min(640px,calc(100dvh-6.5rem))] md:w-[420px]">
        <div className="ai-glow flex items-center gap-2.5 border-b border-line py-2.5 pl-4 pr-2">
          {icon}
          <h2 className="min-w-0 flex-1 truncate text-base font-semibold text-fg">{title}</h2>
          {actions}
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" data-close icon={<X className="h-4 w-4" />} />
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">{children}</div>
        {footer && <div className="border-t border-line p-3">{footer}</div>}
      </div>
    </div>
  );
}

/** wide: on a phone it spans the screen under the top bar, for more than a few short choices. */
export function Menu({ trigger, children, align = 'right', wide }: { trigger: (open: boolean) => ReactNode; children: ReactNode; align?: 'left' | 'right'; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEscape(open, () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', out);
    return () => document.removeEventListener('mousedown', out);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger(open)}</div>
      {open && (
        <div role="menu" onClick={() => setOpen(false)} className={`panel solid rise absolute z-40 mt-2 min-w-52 p-1.5 ${align === 'right' ? 'right-0' : 'left-0'} ${wide ? 'max-sm:fixed max-sm:inset-x-3 max-sm:top-[calc(4rem+var(--bar,0px))]' : ''}`}>
          {children}
        </div>
      )}
    </div>
  );
}

/** The buttons used less often, behind one "More". */
export function MoreMenu({ children, label = 'More', size = 'md' }: { children: ReactNode; label?: string; size?: 'sm' | 'md' }) {
  return <Menu trigger={() => <Button variant="secondary" size={size} icon={<Ellipsis className="h-4 w-4" />}>{label}</Button>}>{children}</Menu>;
}

export function MenuItem({ icon, children, onClick, danger }: { icon?: ReactNode; children: ReactNode; onClick?: () => void; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-ctl px-3 py-2 text-left text-sm outline-none hover:bg-surface-2 focus-visible:bg-surface-2 [&>svg]:h-4 [&>svg]:w-4 ${danger ? 'text-bad' : 'text-fg'}`}>
      {icon}
      {children}
    </button>
  );
}
