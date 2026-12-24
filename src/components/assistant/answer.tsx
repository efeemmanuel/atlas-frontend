/** A question and what came back: the AI's words when there are any, and the tables they were taken from. */
'use client';
import { ArrowRight, Sparkles, ThumbsDown, ThumbsUp } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, DataTable, Notice, Panel, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { Answer, Found } from './types';

const FIRST = 8;
const isFigure = (x: string) => /^(up |down )?[₦$€£]?-?[\d,.]+(%| .{1,8})?$/.test(x) || x === 'same' || x === 'new' || x === '';

export const Question = ({ children }: { children: string }) => (
  <div className="flex justify-end"><p className="max-w-[85%] whitespace-pre-wrap break-words rounded-panel bg-brand px-4 py-2.5 text-sm text-brand-fg">{children}</p></div>
);

export function Thinking({ ai }: { ai: boolean }) {
  return (
    <div role="status" className="space-y-3">
      <p className="flex items-center gap-2 text-sm text-muted"><Sparkles aria-hidden className="h-4 w-4 animate-pulse text-brand" />{ai ? 'Looking through your records and writing the answer. This can take a few seconds.' : 'Looking through your records.'}</p>
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function AnswerCard({ a, onRated }: { a: Answer; onRated: (helpful: boolean) => void }) {
  const [failed, setFailed] = useState('');
  const rate = (helpful: boolean) => api(`/assistant/questions/${a.id}/helpful`, { method: 'POST', body: { helpful } }).then(() => { setFailed(''); onRated(helpful); }, (e) => setFailed(e.message));
  return (
    <div className="space-y-3">
      {a.answer && (
        <Panel>
          <div className="flex gap-3">
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-ctl bg-brand-soft text-brand"><Sparkles className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-fg">{a.answer}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted">{a.found.length ? `Figures from your records. Worded by ${a.provider ?? 'your AI'}.` : `Written by ${a.provider ?? 'your AI'}.`}</p>
                <div className="flex gap-1">
                  <Button size="sm" variant={a.helpful === true ? 'secondary' : 'ghost'} aria-pressed={a.helpful === true} aria-label="This helped" onClick={() => rate(true)}><ThumbsUp aria-hidden className="h-4 w-4" /></Button>
                  <Button size="sm" variant={a.helpful === false ? 'secondary' : 'ghost'} aria-pressed={a.helpful === false} aria-label="This did not help" onClick={() => rate(false)}><ThumbsDown aria-hidden className="h-4 w-4" /></Button>
                </div>
              </div>
              {failed && <p role="alert" className="mt-1 text-xs text-bad">{failed}</p>}
            </div>
          </div>
        </Panel>
      )}
      {a.note && <Notice tone="info">{a.note}</Notice>}
      {a.found.map((f, i) => <FoundTable key={i} f={f} />)}
    </div>
  );
}

function FoundTable({ f }: { f: Found }) {
  const [all, setAll] = useState(false);
  const rows = (all ? f.rows : f.rows.slice(0, FIRST)).map((cells, i) => ({ id: String(i), cells }));
  return (
    <Panel pad={false} title={<span className="flex flex-wrap items-center gap-2">{f.title}{f.period && <Badge dot={false}>{f.period}</Badge>}</span>} action={f.href && <Link href={f.href} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-brand hover:underline">Open <ArrowRight aria-hidden className="h-3 w-3" /></Link>}>
      {rows.length > 0 && (
        <DataTable
          rows={rows} rowKey={(r) => r.id}
          columns={f.headers.map((header, i) => ({
            key: String(i), header, align: i > 0 && f.rows.every((r) => isFigure(r[i] ?? '')) ? ('right' as const) : undefined,
            cell: (r: (typeof rows)[number]) => (i ? <span className="tabular-nums">{r.cells[i] || '—'}</span> : <span className="font-medium">{r.cells[0]}</span>),
          }))}
        />
      )}
      {f.rows.length > FIRST && <div className="border-t border-line p-2 text-center"><Button size="sm" variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${f.rows.length}`}</Button></div>}
      {f.note && <p className="px-5 py-3 text-sm text-muted">{f.note}</p>}
    </Panel>
  );
}
