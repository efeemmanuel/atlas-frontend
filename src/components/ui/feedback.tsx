/** Feedback: inline notice, badge, empty page, loading placeholder, and toasts. */
'use client';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { createContext, ReactNode, useCallback, useContext, useState } from 'react';

type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral' | 'brand';
const TONE: Record<Tone, string> = {
  ok: 'bg-ok/12 text-ok',
  warn: 'bg-warn/14 text-warn',
  bad: 'bg-bad/12 text-bad',
  info: 'bg-info/12 text-info',
  neutral: 'bg-surface-2 text-muted',
  brand: 'bg-brand-soft text-brand',
};
const ICON = { ok: CheckCircle2, warn: AlertTriangle, bad: XCircle, info: Info, neutral: Info, brand: Info };

export function Notice({ tone = 'bad', title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  const I = ICON[tone];
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`flex gap-3 rounded-ctl px-3.5 py-3 text-sm ${TONE[tone]}`}>
      <I className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>
        {title && <p className="font-medium">{title}</p>}
        <div className={title ? 'opacity-90' : ''}>{children}</div>
      </div>
    </div>
  );
}

/** Status labels. Statuses from the API map to tones in one place. */
const STATUS_TONE: Record<string, Tone> = {
  delivered: 'ok', fulfilled: 'ok', received: 'ok', posted: 'ok', confirmed: 'info', active: 'ok', available: 'ok', applied: 'ok',
  in_transit: 'brand', dispatched: 'brand', on_trip: 'brand', ready: 'info', processing: 'brand', assigned: 'info', partially_fulfilled: 'warn',
  draft: 'neutral', pending: 'neutral', open: 'warn', recount: 'bad', needs_supervisor: 'bad', recalled: 'bad', expired: 'bad', low: 'warn', late: 'warn', overdue: 'bad', suspended: 'bad', unavailable: 'warn', returned: 'warn', accepted: 'ok', revoked: 'neutral', deactivated: 'neutral', awaiting_check: 'warn', in_maintenance: 'warn',
  delivery_failed: 'bad', failed: 'bad', cancelled: 'neutral', voided: 'neutral', rejected: 'bad', inactive: 'neutral', retired: 'neutral',
  critical: 'bad', warning: 'warn', info: 'info',
  acknowledged: 'info', closed: 'neutral', opened: 'warn', resolved: 'ok',
  review: 'warn', saved: 'ok', unreadable: 'bad', discarded: 'neutral',
  valid: 'info', invalid: 'bad', done: 'ok', skipped: 'neutral', running: 'brand', problem: 'bad', checking: 'warn',
};

/** What a status means, where its name alone leaves a question. */
const STATUS_ABOUT: Record<string, string> = {
  partially_fulfilled: 'Part of the order was delivered. The rest is still to come.', delivery_failed: 'The driver was there, but the goods were not handed over. Try again or bring them back.', returned: 'The goods came back to a warehouse.',
  awaiting_check: 'Counted once. A second person still has to count it.', recount: 'The two counts differ. Both count again.', needs_supervisor: 'The counts still differ. A supervisor counts and decides.',
  voided: 'Taken back. It is kept for history and no longer counts in stock.', retired: 'No longer used. It is kept for history.', recalled: 'This batch may not be sent out.',
};

/** The text colour of a status, for dots and lines that match its Badge. */
export const statusColour = (status: string) => TONE[STATUS_TONE[status] ?? 'neutral'].split(' ')[1];

export function Badge({ tone, status, children, dot = true }: { tone?: Tone; status?: string; children?: ReactNode; dot?: boolean }) {
  const t = tone ?? (status ? STATUS_TONE[status] : undefined) ?? 'neutral';
  return (
    <span title={status && STATUS_ABOUT[status]} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[t]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {children ?? (status && (status[0].toUpperCase() + status.slice(1)).replace(/_/g, ' '))}
    </span>
  );
}

export function EmptyState({ art, title, children, action }: { art?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {art && <div className="mb-4">{art}</div>}
      <p className="text-base font-semibold text-fg">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

// ---------------------------------------------------------------- toasts

interface Toast {
  id: number;
  tone: Tone;
  text: string;
}
const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {});

/** toast('Saved.') from anywhere inside <Toaster>. */
export const useToast = () => useContext(ToastContext);

export function Toaster({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const show = useCallback((text: string, tone: Tone = 'ok') => {
    const id = Date.now() + Math.random();
    // A new success replaces the last one, so quick work doesn't pile messages up. Problems stay.
    setItems((t) => [...t.filter((x) => x.tone !== 'ok'), { id, tone, text }]);
    setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* On the left, and higher on small screens, so it never covers the buttons at the bottom of a drawer. */}
      <div aria-live="polite" className="pointer-events-none fixed bottom-[calc(6rem+var(--foot,0px))] left-4 lg:bottom-[calc(1rem+var(--foot,0px))] z-[60] flex w-80 flex-col gap-2">
        {items.map((t) => {
          const I = ICON[t.tone];
          return (
            <div key={t.id} className="panel rise pointer-events-auto flex items-start gap-3 p-3 text-sm">
              <I className={`mt-0.5 h-4 w-4 shrink-0 ${TONE[t.tone].split(' ')[1]}`} />
              <span className="flex-1 text-fg">{t.text}</span>
              <button onClick={() => setItems((x) => x.filter((y) => y.id !== t.id))} className="text-muted hover:text-fg" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
