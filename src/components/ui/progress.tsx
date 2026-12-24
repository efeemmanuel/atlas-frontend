/** Where a record has got to (Steps, or Track down the page), how much of it is there (Meter), and what has happened to it (Timeline). */
import { Check, Minus, X } from 'lucide-react';
import { ReactNode } from 'react';
import { statusColour } from './feedback';

export interface Step {
  label: string;
  /** When it was reached, already formatted. */
  at?: string;
}

/** The stages in order. current is the index reached; finished ticks that one too, failed marks it as a problem. */
export function Steps({ label, items, current, finished, failed }: { label: string; items: Step[]; current: number; finished?: boolean; failed?: boolean }) {
  return (
    <ol aria-label={label} className="flex">
      {items.map((step, i) => {
        const bad = failed && i === current;
        const done = !bad && (i < current || (finished && i === current));
        return (
          <li key={step.label} aria-current={i === current ? 'step' : undefined} className="relative min-w-0 flex-1 px-1 text-center">
            {i > 0 && <span aria-hidden className={`absolute right-1/2 top-3.5 mr-5 h-0.5 w-[calc(100%-2.5rem)] rounded-full ${i <= current ? 'bg-brand' : 'bg-muted/25'}`} />}
            <span aria-hidden className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${bad ? 'bg-bad/12 text-bad' : done ? 'bg-brand text-brand-fg' : i === current ? 'bg-brand-soft text-fg ring-2 ring-brand' : 'bg-muted/15 text-muted'}`}>
              {bad ? <X className="h-4 w-4" /> : done ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <p className={`mt-2 text-xs font-medium ${bad ? 'text-bad' : i <= current ? 'text-fg' : 'text-muted'}`}>{step.label}{done && <span className="sr-only"> (done)</span>}</p>
            {step.at && <p className="hidden text-xs text-muted sm:block">{step.at}</p>}
          </li>
        );
      })}
    </ol>
  );
}

export interface TrackItem {
  id: string;
  title: ReactNode;
  /** done, active, checking (waiting for a second person), bad, skipped, waiting, or plain (a plan, not under way). */
  state: 'plain' | 'done' | 'active' | 'checking' | 'bad' | 'skipped' | 'waiting';
  children?: ReactNode;
}
/** The stages down the page, for work with many steps or where each one has its own details and buttons. */
export function Track({ label, items }: { label: string; items: TrackItem[] }) {
  return (
    <ol aria-label={label}>
      {items.map((x, i) => {
        const now = x.state === 'active' || x.state === 'checking' || x.state === 'bad';
        const mark = { plain: 'bg-brand-soft text-brand', done: 'bg-brand text-brand-fg', active: 'bg-brand-soft text-fg ring-2 ring-brand', checking: 'bg-warn/14 text-warn ring-2 ring-warn', bad: 'bg-bad/12 text-bad ring-2 ring-bad', skipped: 'bg-muted/15 text-muted', waiting: 'bg-muted/15 text-muted' }[x.state];
        return (
          <li key={x.id} aria-current={now ? 'step' : undefined} className="relative flex gap-4 pb-6 last:pb-0">
            {i < items.length - 1 && <span aria-hidden className={`absolute bottom-0.5 left-[15px] top-9 w-0.5 rounded-full ${x.state === 'done' ? 'bg-brand' : 'bg-muted/25'}`} />}
            <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${mark}`}>
              {x.state === 'done' ? <Check className="h-4 w-4" /> : x.state === 'bad' ? '!' : x.state === 'skipped' ? <Minus className="h-4 w-4" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className={`text-sm font-medium ${x.state === 'waiting' || x.state === 'skipped' ? 'text-muted' : 'text-fg'}`}>{x.title}{x.state !== 'plain' && <span className="sr-only"> ({{ done: 'done', active: 'now', checking: 'to be checked', bad: 'has a problem', skipped: 'skipped', waiting: 'not started' }[x.state]})</span>}</p>
              {x.children}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** How much of a whole: a label, the figures, and a bar. Over 100% fills the bar and says so in the figures. */
export function Meter({ label, value, of, text }: { label: string; value: number; of: number; text: string }) {
  const part = of > 0 ? Math.min(100, (value / of) * 100) : 0;
  return (
    <div>
      <p className="flex justify-between gap-3 text-xs"><span className="text-muted">{label}</span><span className="tabular-nums text-fg">{text}</span></p>
      <div role="progressbar" aria-label={label} aria-valuenow={Math.round(part)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={text} className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted/20">
        <div className={`h-full rounded-full ${part >= 100 ? 'bg-ok' : 'bg-brand'}`} style={{ width: `${part}%` }} />
      </div>
    </div>
  );
}

/** Newest first. Pass the events oldest first, as the API sends them. */
export function Timeline({ items }: { items: { id: string; status: string; label: string; at: string; note?: ReactNode }[] }) {
  return (
    <ol className="text-sm">
      {items.toReversed().map((e, i) => (
        <li key={e.id} className="relative pb-4 pl-6 last:pb-0">
          {i < items.length - 1 && <span aria-hidden className="absolute bottom-0 left-[4.5px] top-3 w-px bg-muted/30" />}
          <span aria-hidden className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-current ${statusColour(e.status)}`} />
          <p className="font-medium text-fg">{e.label}</p>
          <p className="text-xs text-muted">{e.at}</p>
          {e.note && <p className="mt-1 text-xs text-muted">{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}
