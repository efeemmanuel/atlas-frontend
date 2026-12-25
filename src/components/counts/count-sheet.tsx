/**
 * The sheet somebody fills in, like a spreadsheet: type, Enter or the arrows go to the next line, a column pasted from Excel fills downwards,
 * 12+30 adds up by itself, and everything saves by itself.
 */
'use client';
import { Check, CircleAlert, CloudUpload, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { memo, RefObject, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ProductOption, productsUrl, toProduct } from '@/components/stock/pickers';
import { Badge, Button, EmptyState, FormDialog, ListSelect, Meter, Notice, Panel, QuickFilters, SearchSelect, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num } from '@/lib/format';
import { useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { matches, readCount, Sheet, SheetLine } from './types';
import { Cell, useSheetSaver } from './use-sheet-saver';

interface Typed { counted: string; note: string }
const shown = (l: { counted: number | null; note: string | null }): Typed => ({ counted: l.counted === null ? '' : String(l.counted), note: l.note ?? '' });
/** What is wrong with a cell, in words. */
const wrong = (l: SheetLine, typed: string) => {
  if (!typed.trim()) return '';
  const n = readCount(typed);
  return n === null ? 'Enter a number' : l.wholeOnly && !Number.isInteger(n) ? 'Whole numbers only' : '';
};

type Saver = ReturnType<typeof useSheetSaver>;

/** The page keeps the sheet; this keeps what is typed. `flushRef` lets the page save before it sends the sheet for approval. */
export function CountSheet({ sheet, onSheet, onCells, flushRef }: {
  sheet: Sheet;
  onSheet: (s: Sheet) => void;
  onCells: (cells: Record<string, Cell>, totals: Sheet['totals']) => void;
  flushRef: RefObject<(() => Promise<string>) | null>;
}) {
  const s = useSession();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [show, setShow] = useState('');
  const [adding, setAdding] = useState(false);
  const saver = useSheetSaver(sheet.id, s.user.id, sheet.lines.map((l) => l.id), onCells);
  const [typed, setTyped] = useState<Record<string, Typed>>(() => Object.fromEntries(Object.entries(saver.kept).map(([id, c]) => [id, shown(c)])));
  const grid = useRef<HTMLDivElement>(null);
  const cellOf = (l: SheetLine) => typed[l.id] ?? shown(l);
  // A line just filled in stays in view under "Not counted" until the filter is chosen again; it would jump away under the fingers otherwise.
  const [held, setHeld] = useState<Set<string>>(new Set());
  const pick = (v: string) => { setShow(v); setHeld(new Set(v === 'todo' ? sheet.lines.filter((l) => !cellOf(l).counted.trim()).map((l) => l.id) : sheet.lines.filter((l) => l.recount).map((l) => l.id))); };
  const visible = sheet.lines.filter((l) => matches(l, q) && (!show || held.has(l.id)));
  const done = sheet.lines.filter((l) => cellOf(l).counted.trim() && !wrong(l, cellOf(l).counted)).length;
  const again = sheet.lines.filter((l) => l.recount && !cellOf(l).counted.trim()).length;
  const bad = sheet.lines.filter((l) => wrong(l, cellOf(l).counted)).length;

  // The rows are remembered one by one (2,000 of them), so what they call must stay the same; they read the latest from here.
  const now = useRef({ sheet, typed, visible, saver });
  useLayoutEffect(() => { now.current = { sheet, typed, visible, saver }; });
  // Empty when everything is safe with Atlas; otherwise what to do first.
  useImperativeHandle(flushRef, () => async () => {
    if (bad) return bad === 1 ? 'One cell is not a number yet. Correct it first.' : `${bad} cells are not numbers yet. Correct them first.`;
    return (await now.current.saver.flush()) ? '' : 'Not everything is saved yet. Check your connection and try again.';
  });

  const change = useCallback((changes: Record<string, Partial<Typed>>) => {
    const { sheet, typed, saver } = now.current;
    const next = { ...typed }, send: Record<string, Cell> = {};
    for (const [id, c] of Object.entries(changes)) {
      const l = sheet.lines.find((x) => x.id === id);
      if (!l) continue;
      const cell = { ...(typed[id] ?? shown(l)), ...c };
      next[id] = cell;
      if (!wrong(l, cell.counted)) send[id] = { counted: cell.counted.trim() ? readCount(cell.counted) : null, note: cell.note.trim() || null };
    }
    now.current.typed = next;
    setTyped(next);
    if (Object.keys(send).length) saver.put(send);
  }, []);

  /** Moves to the cell above or below, in what is on screen. */
  const go = useCallback((id: string, step: number, column: 'counted' | 'note') => {
    const { visible } = now.current;
    const next = visible[visible.findIndex((l) => l.id === id) + step];
    const cell = next && grid.current?.querySelector<HTMLInputElement>(`[data-cell="${column}:${next.id}"]`);
    if (!cell) return;
    cell.focus();
    cell.select();
  }, []);

  /** A column (or two: counted and note) copied from Excel fills the lines from here down. */
  const paste = useCallback((id: string, column: 'counted' | 'note', clip: string) => {
    const rows = clip.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((r) => r.split('\t'));
    if (rows.length === 1 && rows[0].length === 1) return false;
    const { visible } = now.current;
    const from = visible.findIndex((l) => l.id === id);
    const changes: Record<string, Partial<Typed>> = {};
    rows.forEach((r, i) => {
      const l = visible[from + i];
      if (l) changes[l.id] = column === 'counted' ? { counted: r[0].trim(), ...(r.length > 1 && { note: r[1].trim().slice(0, 300) }) } : { note: r[0].trim().slice(0, 300) };
    });
    change(changes);
    const filled = Object.keys(changes).length;
    toast(filled < rows.length ? `${num(filled)} lines filled. ${num(rows.length - filled)} pasted lines had no place left.` : `${num(filled)} lines filled.`);
    return true;
  }, [change, toast]);

  const remove = useCallback(async (id: string) => {
    try {
      await now.current.saver.flush();
      onSheet(await api<Sheet>(`/stock-counts/${now.current.sheet.id}/lines/${id}`, { method: 'DELETE' }));
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
  }, [onSheet, toast]);

  /** A scanner types the barcode and presses Enter: straight to that line. */
  const jump = () => {
    const first = visible[0];
    if (first) grid.current?.querySelector<HTMLInputElement>(`[data-cell="counted:${first.id}"]`)?.focus();
    setQ('');
  };
  const groups = useMemo(() => {
    const out: { name: string; lines: SheetLine[] }[] = [];
    for (const l of visible) {
      const name = l.added ? 'Added while counting' : (l.category ?? 'No category');
      if (out.at(-1)?.name !== name) out.push({ name, lines: [] });
      out.at(-1)!.lines.push(l);
    }
    return out;
  }, [visible]);

  return (
    <Panel pad={false}>
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-48 flex-1"><Meter label="Counted" value={done} of={sheet.lines.length} text={`${num(done)} of ${num(sheet.lines.length)}`} /></div>
          <SaveState saver={saver} bad={bad} />
        </div>
        {saver.error && <Notice tone="warn">{saver.error} <button type="button" className="font-medium underline" onClick={() => saver.flush()}>Try again now</button></Notice>}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); jump(); } }}
            aria-label="Find a line" placeholder="Find or scan a product, SKU, barcode or batch"
            className="h-10 min-w-56 flex-1 rounded-ctl border border-edge bg-surface px-3.5 text-sm text-fg outline-none placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand-soft"
          />
          {s.can('products.view') && <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Not on the sheet</Button>}
        </div>
        <p className="hidden text-xs text-muted md:block">Enter or the arrow keys go to the next line. Paste a column from Excel to fill downwards. 12+30 or 4x25 is worked out for you. Nothing on the shelf? Enter 0.</p>
        <p className="text-xs text-muted md:hidden">Everything saves by itself. Nothing on the shelf? Enter 0.</p>
      </div>
      <QuickFilters value={show} onChange={pick} items={[
        { value: '', label: 'All', count: sheet.lines.length }, { value: 'todo', label: 'Not counted', count: sheet.lines.filter((l) => !cellOf(l).counted.trim()).length },
        ...(sheet.lines.some((l) => l.recount) || show === 'again' ? [{ value: 'again', label: 'Count again', count: again, tone: 'bad' as const }] : []),
      ]} />
      <div ref={grid} role="table" aria-label="Count sheet" className="border-t border-line text-sm">
        <div role="row" className={`${COLUMNS} sticky top-[var(--top)] z-[5] hidden border-b border-line bg-surface-2 text-[11px] font-medium uppercase tracking-wider text-muted md:grid`} style={{ background: 'linear-gradient(var(--surface-2), var(--surface-2)), var(--bg)' }}>
          <span role="columnheader" className="py-2.5 pl-5">Line</span><span role="columnheader" className="py-2.5">Product</span><span role="columnheader" className="py-2.5">Batch</span>
          <span role="columnheader" className="py-2.5 text-right">Counted</span><span role="columnheader" className="py-2.5">Unit</span><span role="columnheader" className="py-2.5 pr-5">Note</span>
        </div>
        {groups.map((g) => (
          <div key={g.name} role="rowgroup" aria-label={g.name}>
            <p className="border-b border-line/60 bg-surface-2/40 px-4 py-2 text-xs font-semibold text-muted md:px-5">{g.name}</p>
            {g.lines.map((l) => <Row key={l.id} line={l} typed={typed[l.id]} change={change} go={go} paste={paste} remove={remove} />)}
          </div>
        ))}
        {!visible.length && <EmptyState title={q ? 'Nothing on this sheet matches' : 'Nothing left here'}>{q ? 'If it is on the shelf but not on the sheet, add it with "Not on the sheet".' : 'Choose All to see every line.'}</EmptyState>}
      </div>
      {adding && <AddLine sheet={sheet} onClose={() => setAdding(false)} before={saver.flush} onDone={(x) => { onSheet(x); setAdding(false); setShow(''); setQ(''); toast('Added at the bottom of the sheet.'); }} />}
    </Panel>
  );
}

const COLUMNS = 'items-center gap-x-3 md:grid-cols-[3.75rem_minmax(12rem,2fr)_minmax(6rem,1fr)_8.5rem_3.5rem_minmax(8rem,1.4fr)]';
const CELL = 'h-10 w-full rounded-ctl border bg-surface px-3 text-fg outline-none transition placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand-soft';

const Row = memo(function Row({ line: l, typed, change, go, paste, remove }: {
  line: SheetLine;
  typed: Typed | undefined;
  change: (c: Record<string, Partial<Typed>>) => void;
  go: (id: string, step: number, column: 'counted' | 'note') => void;
  paste: (id: string, column: 'counted' | 'note', clip: string) => boolean;
  remove: (id: string) => void;
}) {
  const v = typed ?? shown(l);
  const problem = wrong(l, v.counted);
  const todo = l.recount && !v.counted.trim();
  const cell = (column: 'counted' | 'note') => ({
    'data-cell': `${column}:${l.id}`,
    value: v[column],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change({ [l.id]: { [column]: e.target.value } }),
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
    onPaste: (e: React.ClipboardEvent) => { if (paste(l.id, column, e.clipboardData.getData('text'))) e.preventDefault(); },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.nativeEvent.isComposing) return;
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); go(l.id, e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1 : 1, column); }
    },
  });
  return (
    <div role="row" className={`${COLUMNS} grid grid-cols-[minmax(0,1fr)_8.5rem] gap-y-2 border-b border-line/50 px-4 py-3 [contain-intrinsic-size:auto_64px] [content-visibility:auto] focus-within:bg-brand-soft/40 md:px-0 md:py-1.5 ${todo ? 'bg-warn/5' : ''}`}>
      <span role="cell" className="hidden pl-5 text-xs tabular-nums text-muted md:block">{l.position + 1}</span>
      <div role="cell" className="min-w-0">
        <p className="font-medium text-fg md:truncate" title={l.product}>{l.product}</p>
        <p className="text-xs text-muted md:truncate">{l.sku}{l.batch && <span className="md:hidden">, batch {l.batch}</span>}{l.expiresAt && <span className="md:hidden">, expires {day(l.expiresAt)}</span>}</p>
        {l.recount && <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-warn"><RotateCcw className="h-3 w-3" />Count again{l.earlier.length ? `. Before: ${num(l.earlier.at(-1)!.counted)}` : ''}</p>}
      </div>
      <div role="cell" className="hidden min-w-0 md:block">{l.batch ? <><p className="truncate text-fg">{l.batch}</p>{l.expiresAt && <p className="truncate text-xs text-muted">{day(l.expiresAt)}</p>}</> : <span className="text-muted">—</span>}</div>
      <div role="cell">
        <input {...cell('counted')} type="text" inputMode="decimal" autoComplete="off" enterKeyHint="next" aria-label={`Counted, ${l.product}${l.batch ? `, batch ${l.batch}` : ''}`} aria-invalid={!!problem} placeholder={l.unit}
          onBlur={() => { const n = readCount(v.counted); if (n !== null && !problem && String(n) !== v.counted) change({ [l.id]: { counted: String(n) } }); }}
          className={`${CELL} text-right text-base font-semibold tabular-nums md:text-sm md:placeholder:text-transparent ${problem ? 'border-bad' : v.counted.trim() ? 'border-ok/50' : 'border-line'}`} />
        {problem && <p role="alert" className="mt-1 text-right text-xs text-bad">{problem}</p>}
      </div>
      <span role="cell" className="hidden text-xs text-muted md:block">{l.unit}</span>
      <div role="cell" className="col-span-2 flex items-center gap-1 md:col-span-1 md:pr-5">
        <input {...cell('note')} type="text" maxLength={300} aria-label={`Note, ${l.product}`} placeholder="Note" className={`${CELL} border-transparent bg-transparent hover:border-line max-md:h-9 max-md:border-line/60`} />
        {l.added && !l.earlier.length && <Button size="icon" variant="ghost" aria-label={`Take ${l.product} off the sheet`} icon={<Trash2 className="h-4 w-4" />} onClick={() => remove(l.id)} />}
      </div>
    </div>
  );
});

function SaveState({ saver, bad }: { saver: Saver; bad: number }) {
  if (bad) return <Badge tone="bad" dot={false}><CircleAlert className="h-3.5 w-3.5" />{bad === 1 ? '1 cell to correct' : `${bad} cells to correct`}</Badge>;
  if (saver.state === 'failed') return <Badge tone="warn" dot={false}><CircleAlert className="h-3.5 w-3.5" />Kept on this device</Badge>;
  return <span role="status"><Badge tone={saver.state === 'saved' ? 'ok' : 'neutral'} dot={false}>{saver.state === 'saved' ? <><Check className="h-3.5 w-3.5" />Saved</> : <><CloudUpload className="h-3.5 w-3.5" />Saving</>}</Badge></span>;
}

function AddLine({ sheet, before, onClose, onDone }: { sheet: Sheet; before: () => Promise<boolean>; onClose: () => void; onDone: (s: Sheet) => void }) {
  const { busy, error, run } = useSave();
  const [product, setProduct] = useState<ProductOption | null>(null);
  const [batchId, setBatch] = useState('');
  return (
    <FormDialog title="Add something that is on the shelf" submitLabel="Add to the sheet" onClose={onClose} busy={busy} error={error}
      onSubmit={() => run(async () => { await before(); onDone(await api<Sheet>(`/stock-counts/${sheet.id}/lines`, { method: 'POST', body: { productId: product?.id, ...(product?.isBatchTracked && { batchId: batchId || null }) } })); })}>
      <SearchSelect label="Product" required placeholder="Search name, SKU or barcode" value={product} onChange={(p) => { setProduct(p); setBatch(''); }} url={productsUrl} toOption={toProduct} />
      {product?.isBatchTracked && <Batches key={product.id} productId={product.id} value={batchId} onChange={setBatch} />}
    </FormDialog>
  );
}
function Batches({ productId, value, onChange }: { productId: string; value: string; onChange: (id: string) => void }) {
  const s = useSession();
  const list = useList<{ id: string; batchNumber: string; expiresAt: string | null }>('/batches', { productId }, 200);
  if (!s.can('inventory.view')) return <Notice tone="info">This product is kept in batches, and you may not see them. Ask whoever started the count to add it.</Notice>;
  if (list.error) return <Notice>{list.error}</Notice>;
  return <ListSelect label="Batch" required placeholder={list.loading ? 'Loading…' : 'Search batches'} empty="This product has no batches yet. Bring it in with a goods receipt." value={value} onChange={onChange} options={(list.rows ?? []).map((b) => ({ id: b.id, label: b.batchNumber, note: b.expiresAt ? `expires ${day(b.expiresAt)}` : undefined }))} />;
}
