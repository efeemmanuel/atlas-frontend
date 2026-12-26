/** A question and what came back: the AI's words when there are any, and the tables they were taken from. */
'use client';
import { ArrowRight, ThumbsDown, ThumbsUp } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useEffectEvent, useState } from 'react';
import { Badge, Button, DataTable, Notice, Panel } from '@/components/ui';
import { api } from '@/lib/api';
import { Spark } from './spark';
import { Answer, Found } from './types';

const FIRST = 8;
const isFigure = (x: string) => /^(up |down )?[₦$€£]?-?[\d,.]+(%| .{1,8})?$/.test(x) || x === 'same' || x === 'new' || x === '';

export const Question = ({ children }: { children: string }) => (
  <div className="flex justify-end"><p className="max-w-[85%] whitespace-pre-wrap break-words rounded-panel bg-brand px-4 py-2.5 text-sm text-brand-fg">{children}</p></div>
);

/** What happens meanwhile, in the order it happens; the last one stays until the answer is there. */
const STEPS = [['Reading your question…', 0], ['Looking in your records…', 1500], ['Writing the answer and checking the figures…', 4500]] as const;

export function Thinking({ ai }: { ai: boolean }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const waits = STEPS.map(([, ms], i) => setTimeout(() => setAt(i), ms));
    return () => waits.forEach(clearTimeout);
  }, []);
  return <p role="status" className="flex items-center gap-2.5 text-sm text-muted"><Spark size="sm" busy />{ai ? STEPS[at][0] : 'Looking in your records…'}</p>;
}

/** The answer types itself out. All of it takes its place at once, so nothing jumps, and a screen reader hears it whole. */
function Typed({ text, onDone }: { text: string; onDone: () => void }) {
  const [n, setN] = useState(0);
  const done = useEffectEvent(onDone);
  useEffect(() => {
    const long = Math.min(2200, 400 + text.length * 8), from = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const k = (now - from) / long;
      if (k >= 1) return done();
      const to = text.indexOf(' ', Math.floor(text.length * Math.max(0, k)));
      setN(to < 0 ? text.length : to);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [text]);
  return <><span className="sr-only">{text}</span><span aria-hidden>{text.slice(0, n)}<span className="invisible">{text.slice(n)}</span></span></>;
}

export function AnswerCard({ a, onRated, typing, onTyped, onFull }: { a: Answer; onRated: (helpful: boolean) => void; /** It came just now. */ typing: boolean; onTyped: () => void; /** Inside the quick chat: opens the page with whole tables. */ onFull?: () => void }) {
  const small = !!onFull;
  const [failed, setFailed] = useState('');
  const rate = (helpful: boolean) => api(`/assistant/questions/${a.id}/helpful`, { method: 'POST', body: { helpful } }).then(() => { setFailed(''); onRated(helpful); }, (e) => setFailed(e.message));
  return (
    <div className="space-y-3">
      {a.answer && (
        <div className={`panel ai-glow ${small ? 'p-4' : 'p-5'}`}>
          <div className="flex gap-3">
            {!small && <Spark />}
            <div className="min-w-0 flex-1">
              <p role="status" className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-fg">{typing ? <Typed text={a.answer} onDone={onTyped} /> : a.answer}</p>
              <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 transition-opacity ${typing ? 'invisible opacity-0' : ''}`}>
                <p className="text-xs text-muted">{a.found.length ? `Figures from your records. Worded by ${a.provider ?? 'your AI'}.` : `Written by ${a.provider ?? 'your AI'}.`}</p>
                <div className="flex gap-1">
                  <Button size="sm" variant={a.helpful === true ? 'secondary' : 'ghost'} aria-pressed={a.helpful === true} aria-label="This helped" onClick={() => rate(true)}><ThumbsUp aria-hidden className="h-4 w-4" /></Button>
                  <Button size="sm" variant={a.helpful === false ? 'secondary' : 'ghost'} aria-pressed={a.helpful === false} aria-label="This did not help" onClick={() => rate(false)}><ThumbsDown aria-hidden className="h-4 w-4" /></Button>
                </div>
              </div>
              {failed && <p role="alert" className="mt-1 text-xs text-bad">{failed}</p>}
            </div>
          </div>
        </div>
      )}
      {!typing && a.note && <Notice tone="info">{a.note}</Notice>}
      {!typing && a.found.map((f, i) => <div key={i} className={a.answer ? 'rise' : ''}><FoundTable f={f} onFull={onFull} /></div>)}
    </div>
  );
}

function FoundTable({ f, onFull }: { f: Found; onFull?: () => void }) {
  const first = onFull ? 4 : FIRST, columns = onFull ? 3 : f.headers.length, more = f.headers.length - columns;
  const [all, setAll] = useState(false);
  const rows = (all ? f.rows : f.rows.slice(0, first)).map((cells, i) => ({ id: String(i), cells }));
  return (
    <Panel pad={false} title={<span className="flex flex-wrap items-center gap-2">{f.title}{f.period && <Badge dot={false}>{f.period}</Badge>}</span>} action={f.href && <Link href={f.href} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-brand hover:underline">Open <ArrowRight aria-hidden className="h-3 w-3" /></Link>}>
      {rows.length > 0 && (
        <DataTable
          rows={rows} rowKey={(r) => r.id}
          columns={f.headers.slice(0, columns).map((header, i) => ({
            key: String(i), header, align: i > 0 && f.rows.every((r) => isFigure(r[i] ?? '')) ? ('right' as const) : undefined,
            cell: (r: (typeof rows)[number]) => (i ? <span className="tabular-nums">{r.cells[i] || '—'}</span> : <span className="font-medium">{r.cells[0]}</span>),
          }))}
        />
      )}
      {(f.rows.length > first || (more > 0 && f.rows.length > 0)) && <div className="flex flex-wrap justify-center gap-1 border-t border-line p-2">{f.rows.length > first && <Button size="sm" variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${f.rows.length}`}</Button>}{more > 0 && <Button size="sm" variant="ghost" onClick={onFull}>{more === 1 ? 'See 1 more column' : `See ${more} more columns`}</Button>}</div>}
      {f.note && <p className="px-5 py-3 text-sm text-muted">{f.note}</p>}
    </Panel>
  );
}
