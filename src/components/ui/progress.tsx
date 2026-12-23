/** Where a record has got to (Steps) and what has happened to it (Timeline). */
import { Check, X } from 'lucide-react';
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
    <ol aria-label={label} className="panel rise flex px-3 py-4 sm:px-5">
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
