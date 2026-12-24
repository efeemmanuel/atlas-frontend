/** The counted lines to look at: what the system said, what was counted, and the difference. Whoever decides ticks the lines to count again here. */
'use client';
import { useState } from 'react';
import { EmptyState, Pager, Panel, QuickFilters, SearchBox, Toolbar } from '@/components/ui';
import { day, num, when } from '@/lib/format';
import { useSession } from '@/lib/session';
import { matches, Sheet, SheetLine } from './types';

const PAGE = 50;
const Difference = ({ line: l }: { line: SheetLine }) =>
  l.difference === null ? <span className="text-muted">—</span>
    : l.difference === 0 ? <span className="text-ok">Matches</span>
      : <span className={`font-semibold ${l.difference < 0 ? 'text-bad' : 'text-warn'}`}>{num(Math.abs(l.difference))} {l.difference < 0 ? 'short' : 'over'}</span>;

export function CountReview({ sheet, picked, onPick }: { sheet: Sheet; /** Lines ticked for a recount, when this person decides. */ picked?: Set<string>; onPick?: (ids: Set<string>) => void }) {
  const s = useSession();
  const system = sheet.seesSystem;
  const differs = (l: SheetLine) => l.difference !== null && l.difference !== 0;
  const n = { off: sheet.lines.filter(differs).length, left: sheet.lines.filter((l) => l.counted === null).length, again: sheet.lines.filter((l) => l.earlier.length).length, notes: sheet.lines.filter((l) => l.note).length };
  const [show, setShow] = useState(system && n.off && sheet.status !== 'counting' ? 'off' : '');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const fits: Record<string, (l: SheetLine) => boolean> = { '': () => true, off: differs, short: (l) => (l.difference ?? 0) < 0, over: (l) => (l.difference ?? 0) > 0, left: (l) => l.counted === null, again: (l) => l.earlier.length > 0, notes: (l) => !!l.note };
  // The biggest part of the stock that is missing or extra comes first: that is what needs a look.
  const size = (l: SheetLine) => Math.abs(l.difference ?? 0) / Math.max(l.expected ?? 0, 1);
  const rows = sheet.lines.filter((l) => fits[show](l) && matches(l, q)).sort((a, b) => (['off', 'short', 'over'].includes(show) ? size(b) - size(a) : 0));
  const at = Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE)));
  const visible = rows.slice((at - 1) * PAGE, at * PAGE);
  const pickable = rows.filter((l) => l.counted !== null);
  const toggle = (ids: string[], on: boolean) => { const next = new Set(picked); ids.forEach((id) => (on ? next.add(id) : next.delete(id))); onPick?.(next); };
  const choose = (v: string) => { setShow(v); setPage(1); };
  const head = 'whitespace-nowrap border-b border-line bg-surface-2/50 px-3 py-2.5 font-medium first:pl-5 last:pr-5';
  const cell = 'px-3 py-3 align-top first:pl-5 last:pr-5';
  const box = 'h-4 w-4 cursor-pointer accent-[var(--brand)]';

  return (
    <Panel pad={false} title={onPick ? 'Check the differences' : 'Lines'}>
      <Toolbar tiles={false} search={<SearchBox value={q} onChange={(x) => { setQ(x); setPage(1); }} placeholder="Search product, SKU, barcode or batch" />} />
      <QuickFilters value={show} onChange={choose} items={[
        ...(system ? [{ value: 'off', label: 'Differences', count: n.off, tone: 'warn' as const }] : []), { value: '', label: 'All lines', count: sheet.lines.length },
        ...(system ? [{ value: 'short', label: 'Short', count: sheet.lines.filter(fits.short).length, tone: 'bad' as const }, { value: 'over', label: 'Over', count: sheet.lines.filter(fits.over).length }] : []),
        ...(n.left ? [{ value: 'left', label: 'Not counted', count: n.left }] : []), ...(n.again ? [{ value: 'again', label: 'Counted again', count: n.again }] : []), ...(n.notes ? [{ value: 'notes', label: 'With a note', count: n.notes }] : []),
      ]} />
      {!visible.length ? <EmptyState title={show === 'off' && !q ? 'Everything matches' : 'No lines match'}>{show === 'off' && !q ? 'What was counted is what the system says.' : 'Try another search or filter.'}</EmptyState> : (
        <>
          <div className="thin-scroll hidden overflow-x-auto md:block">
            <table className="dt w-full text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  {onPick && <th className={`${head} w-10`}><input type="checkbox" className={box} aria-label="Tick every line shown for a recount" checked={!!pickable.length && pickable.every((l) => picked!.has(l.id))} onChange={(e) => toggle(pickable.map((l) => l.id), e.target.checked)} /></th>}
                  <th className={head}>Product</th>
                  {system && <th className={`${head} text-right`}>System</th>}
                  <th className={`${head} text-right`}>Counted</th>
                  {system && <th className={head}>Difference</th>}
                  <th className={head}>Counted by</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((l) => (
                  <tr key={l.id} className={`border-b border-line/50 last:border-0 ${picked?.has(l.id) ? 'bg-brand-soft/50' : ''}`}>
                    {onPick && <td className={cell}><input type="checkbox" className={box} disabled={l.counted === null} aria-label={`Count ${l.product}${l.batch ? ` ${l.batch}` : ''} again`} checked={picked!.has(l.id)} onChange={(e) => toggle([l.id], e.target.checked)} /></td>}
                    <td className={cell}><Name line={l} /></td>
                    {system && <td className={`${cell} text-right tabular-nums`}>{l.expected === null ? '—' : num(l.expected)}<Moved line={l} /></td>}
                    <td className={`${cell} text-right font-semibold tabular-nums text-fg`}>{l.counted === null ? <span className="font-normal text-muted">Not counted</span> : <>{num(l.counted)} <span className="font-normal text-muted">{l.unit}</span></>}</td>
                    {system && <td className={`${cell} whitespace-nowrap`}><Difference line={l} /></td>}
                    <td className={`${cell} whitespace-nowrap`}>{l.countedByName ?? '—'}{l.countedAt && <span className="block text-xs text-muted">{when(l.countedAt, s.branding.timezone)}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-line/60 border-t border-line md:hidden">
            {visible.map((l) => (
              <li key={l.id} className={`flex gap-3 p-4 text-sm ${picked?.has(l.id) ? 'bg-brand-soft/50' : ''}`}>
                {onPick && <input type="checkbox" className={`${box} mt-1 shrink-0`} disabled={l.counted === null} aria-label={`Count ${l.product}${l.batch ? ` ${l.batch}` : ''} again`} checked={picked!.has(l.id)} onChange={(e) => toggle([l.id], e.target.checked)} />}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><Name line={l} /></div>{system && <div className="shrink-0"><Difference line={l} /></div>}</div>
                  <p className="text-xs text-muted">{l.counted === null ? 'Not counted' : <>Counted <b className="text-fg">{num(l.counted)}</b> {l.unit}</>}{system && l.expected !== null && <>, system said {num(l.expected)}</>}{l.countedByName && `, by ${l.countedByName}`}</p>
                </div>
              </li>
            ))}
          </ul>
          <Pager page={at} limit={PAGE} total={rows.length} onChange={setPage} />
        </>
      )}
    </Panel>
  );
}

function Name({ line: l }: { line: SheetLine }) {
  return (
    <>
      <span className="font-medium text-fg">{l.product}</span>
      <span className="block text-xs text-muted">{l.sku}{l.batch && `, batch ${l.batch}`}{l.expiresAt && `, expires ${day(l.expiresAt)}`}{l.added && ', added while counting'}</span>
      {l.note && <span className="mt-1 block max-w-md whitespace-normal text-xs text-fg/80">&ldquo;{l.note}&rdquo;</span>}
      {l.earlier.map((e, i) => <span key={i} className="mt-1 block text-xs text-muted">Counted before: {num(e.counted)}{e.by && ` by ${e.by}`}{e.expected !== null && `, when the system said ${num(e.expected)}`}</span>)}
    </>
  );
}
/** Goods that came or went after this line was counted. Approving still puts only the difference right. */
function Moved({ line: l }: { line: SheetLine }) {
  if (l.onHand === null || l.expected === null || l.onHand === l.expected) return null;
  return <span className="block whitespace-nowrap text-xs text-info" title="Goods moved after the count. Only the difference is put right, on top of what moved.">{num(l.onHand)} now</span>;
}
