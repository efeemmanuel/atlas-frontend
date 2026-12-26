/** Small parts of the guides: words with the names of buttons in bold, a guide as a card and as a row. */
'use client';
import { Check, Play } from 'lucide-react';
import Link from 'next/link';
import { Fragment } from 'react';
import { Guide, minutes, Progress } from '@/lib/guides';
import { GuideArt } from './guide-art';

/** `**Save**` is the name of something on the screen. */
export const Words = ({ children }: { children: string }) => <>{children.split('**').map((x, i) => (i % 2 ? <b key={i} className="font-semibold text-fg">{x}</b> : <Fragment key={i}>{x}</Fragment>))}</>;

/** The picture with how long it takes, and how far they are. */
function Thumb({ guide: g, at, className }: { guide: Guide; at?: number | 'done'; className: string }) {
  return (
    <span className={`art-colours relative block shrink-0 overflow-hidden rounded-panel border border-line ${className}`}>
      <GuideArt drawing={g.drawing} className="aspect-video transition duration-300 group-hover:scale-[1.03] motion-reduce:transform-none" />
      <span aria-hidden className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-fg/80 text-bg"><Play className="ml-0.5 h-5 w-5 fill-current" /></span></span>
      <span className="absolute bottom-2 right-2 rounded-md bg-fg/80 px-1.5 py-0.5 text-xs font-medium tabular-nums text-bg">{minutes(g)} min</span>
      {at === 'done' && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-ok"><Check aria-hidden className="h-3.5 w-3.5" />Done</span>}
      {typeof at === 'number' && at > 0 && <span className="absolute inset-x-0 bottom-0 h-1 bg-fg/25"><span className="block h-full bg-brand" style={{ width: `${((at + 1) / g.steps.length) * 100}%` }} /></span>}
    </span>
  );
}

export function GuideCard({ guide: g, progress }: { guide: Guide; progress: Progress }) {
  return (
    <Link href={`/support/guides/${g.slug}`} className="group block rounded-panel outline-none focus-visible:ring-2 focus-visible:ring-brand">
      <Thumb guide={g} at={progress[g.slug]} className="w-full" />
      <span className="mt-3 block text-[15px] font-semibold leading-snug text-fg">{g.title}</span>
      <span className="mt-1 block text-sm text-muted">{g.about}</span>
    </Link>
  );
}

export function GuideRow({ guide: g, progress }: { guide: Guide; progress: Progress }) {
  return (
    <Link href={`/support/guides/${g.slug}`} className="group flex items-start gap-3 rounded-panel outline-none focus-visible:ring-2 focus-visible:ring-brand">
      <Thumb guide={g} at={progress[g.slug]} className="w-36 sm:w-40" />
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-snug text-fg">{g.title}</span><span className="mt-1 line-clamp-2 text-xs text-muted">{g.about}</span></span>
    </Link>
  );
}
