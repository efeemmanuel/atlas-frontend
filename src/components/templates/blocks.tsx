/** An email put together from blocks: add, change, move (by dragging or with the arrows), copy and take away. */
'use client';
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Copy, GripVertical, Heading, Image as Picture, LucideIcon, Minus, MousePointerClick, MoveVertical, Plus, Sparkles, Trash2, Type } from 'lucide-react';
import { ChangeEvent, useState } from 'react';
import { Button, Checkbox, Input, Menu, MenuItem, Segmented, Select, Switch } from '@/components/ui';
import { api } from '@/lib/api';
import { FieldText } from './field-text';
import { Block, BlockType, Design, Field, FONTS, useTemplates } from './types';

const KINDS: Record<BlockType, { name: string; icon: LucideIcon; start: Block }> = {
  logo: { name: 'Logo', icon: Sparkles, start: { type: 'logo' } },
  heading: { name: 'Heading', icon: Heading, start: { type: 'heading', text: 'A heading' } },
  text: { name: 'Text', icon: Type, start: { type: 'text', text: 'Write here.' } },
  button: { name: 'Button', icon: MousePointerClick, start: { type: 'button', text: 'Open', link: 'https://' } },
  picture: { name: 'Picture', icon: Picture, start: { type: 'picture', url: '', text: '', width: 100 } },
  line: { name: 'Line', icon: Minus, start: { type: 'line' } },
  space: { name: 'Space', icon: MoveVertical, start: { type: 'space' } },
};
const ORDER = Object.keys(KINDS) as BlockType[];
const ICON = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-ctl text-muted outline-none hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-30 [&>svg]:h-4 [&>svg]:w-4';

export function BlockEditor({ design, onChange, fields }: { design: Design; onChange: (d: Design) => void; fields: Field[] }) {
  const { blocks } = design;
  const [open, setOpen] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);
  const set = (next: Block[]) => onChange({ ...design, blocks: next });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= blocks.length || from === to) return;
    const next = [...blocks];
    next.splice(to, 0, ...next.splice(from, 1));
    set(next);
    if (open === from) setOpen(to);
    else if (open !== null) setOpen(null);
  };
  const add = (t: BlockType) => {
    // A small closing text stays last: new blocks go in under the open one, else at the end.
    const at = open === null ? blocks.length : open + 1;
    const start = { ...KINDS[t].start };
    if (t === 'button' && fields.some((f) => f.type === 'link')) start.link = `{{${fields.find((f) => f.type === 'link')!.key}}}`;
    set([...blocks.slice(0, at), start, ...blocks.slice(at)]);
    setOpen(at);
  };
  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {blocks.map((b, i) => {
          const { name, icon: Icon } = KINDS[b.type];
          const shown = open === i;
          const plain = b.type === 'line' || b.type === 'space';
          return (
            <li key={i} onDragOver={(e) => { if (drag) { e.preventDefault(); if (drag.over !== i) setDrag({ ...drag, over: i }); } }} onDrop={(e) => { e.preventDefault(); if (drag) move(drag.from, i); setDrag(null); }}
              className={`rounded-ctl border bg-surface ${drag && drag.over === i && drag.from !== i ? 'border-brand ring-2 ring-brand-soft' : shown ? 'border-brand' : 'border-line'} ${drag?.from === i ? 'opacity-50' : ''}`}>
              <div className="flex items-center gap-1 p-1.5">
                <span draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); setDrag({ from: i, over: i }); }} onDragEnd={() => setDrag(null)} title="Drag to move" className="hidden cursor-grab px-1 text-muted sm:block"><GripVertical className="h-4 w-4" aria-hidden /></span>
                <button type="button" disabled={plain} aria-expanded={plain ? undefined : shown} onClick={() => setOpen(shown ? null : i)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-ctl px-1.5 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <Icon className="h-4 w-4 shrink-0 text-brand" aria-hidden />
                  <span className="shrink-0 text-sm font-medium text-fg">{name}</span>
                  {!shown && b.text && <span className="truncate text-sm text-muted">{b.text}</span>}
                </button>
                <button type="button" className={ICON} aria-label={`Move ${name.toLowerCase()} up`} disabled={!i} onClick={() => move(i, i - 1)}><ArrowUp /></button>
                <button type="button" className={ICON} aria-label={`Move ${name.toLowerCase()} down`} disabled={i === blocks.length - 1} onClick={() => move(i, i + 1)}><ArrowDown /></button>
                <button type="button" className={`${ICON} max-sm:hidden`} aria-label={`Copy ${name.toLowerCase()}`} onClick={() => { set([...blocks.slice(0, i + 1), { ...b }, ...blocks.slice(i + 1)]); setOpen(i + 1); }}><Copy /></button>
                <button type="button" className={ICON} aria-label={`Take away ${name.toLowerCase()}`} disabled={blocks.length === 1} onClick={() => { set(blocks.filter((_, x) => x !== i)); setOpen(null); }}><Trash2 /></button>
              </div>
              {shown && !plain && <div className="space-y-4 border-t border-line p-4"><BlockFields b={b} fields={fields} onChange={(c) => set(blocks.map((x, n) => (n === i ? { ...x, ...c } : x)))} /></div>}
            </li>
          );
        })}
      </ol>
      <Menu align="left" trigger={() => <Button variant="secondary" size="sm" icon={<Plus className="h-4 w-4" />}>Add a block</Button>}>
        {ORDER.map((t) => { const Icon = KINDS[t].icon; return <MenuItem key={t} icon={<Icon />} onClick={() => add(t)}>{KINDS[t].name}</MenuItem>; })}
      </Menu>
    </div>
  );
}

function BlockFields({ b, fields, onChange }: { b: Block; fields: Field[]; onChange: (c: Partial<Block>) => void }) {
  const t = useTemplates();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    e.target.value = '';
    setBusy(true);
    setError('');
    const form = new FormData();
    form.append('file', f);
    await api<{ url: string }>('/files', { method: 'POST', body: form }).then((r) => onChange({ url: r.url }), (x) => setError(x.message));
    setBusy(false);
  }
  const links = fields.filter((f) => f.type === 'link');
  const words = fields.filter((f) => f.type !== 'link' && f.key !== 'logo');
  return (
    <>
      {b.type === 'heading' && <FieldText label="Words" value={b.text ?? ''} onChange={(text) => onChange({ text })} fields={words} maxLength={4000} />}
      {b.type === 'text' && <FieldText label="Words" rows={4} value={b.text ?? ''} onChange={(text) => onChange({ text })} fields={words} maxLength={4000} help="Two stars around words make them bold: **like this**." />}
      {b.type === 'button' && (
        <>
          <FieldText label="Words on the button" value={b.text ?? ''} onChange={(text) => onChange({ text })} fields={words.filter((f) => f.type === 'text')} maxLength={200} />
          <FieldText label="What it opens" value={b.link ?? ''} onChange={(link) => onChange({ link })} fields={links} maxLength={1000} help={links.length ? 'Leave {{link}} here, or write an address that starts with https://.' : 'An address that starts with https://.'} />
        </>
      )}
      {b.type === 'picture' && (
        <>
          <Input label="Address of the picture" value={b.url ?? ''} onChange={(e) => onChange({ url: e.target.value })} placeholder="https://" error={error} help="It has to be on the internet, so mail programs can load it." />
          {t.upload && <label className="inline-flex h-8 cursor-pointer items-center rounded-ctl border border-line bg-surface px-3 text-xs font-medium text-fg focus-within:ring-2 focus-within:ring-brand hover:bg-surface-2">{busy ? 'Uploading…' : 'Upload a picture'}<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={upload} /></label>}
          <Input label="What it shows" value={b.text ?? ''} onChange={(e) => onChange({ text: e.target.value })} help="Read out, or shown when pictures are off." maxLength={200} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Width" value={String(b.width ?? 100)} onChange={(e) => onChange({ width: Number(e.target.value) })}>{[25, 50, 75, 100].map((n) => <option key={n} value={n}>{n}%</option>)}</Select>
            <Input label="Opens (optional)" value={b.link ?? ''} onChange={(e) => onChange({ link: e.target.value })} placeholder="https://" />
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Segmented label="Place" value={b.align ?? 'left'} onChange={(align) => onChange({ align })} items={[{ value: 'left', label: <AlignLeft className="h-4 w-4" />, title: 'Left' }, { value: 'center', label: <AlignCenter className="h-4 w-4" />, title: 'Middle' }, { value: 'right', label: <AlignRight className="h-4 w-4" />, title: 'Right' }]} />
        {b.type === 'text' && <Checkbox label="Small print" checked={!!b.small} onChange={(e) => onChange({ small: e.target.checked })} />}
      </div>
    </>
  );
}

/** Colours and letters of the whole email. */
export function DesignLook({ design: d, onChange, brand }: { design: Design; onChange: (d: Design) => void; brand: string }) {
  const colour = (label: string, key: 'page' | 'card' | 'ink') => <Input label={label} type="color" className="cursor-pointer p-1" value={d[key]} onChange={(e) => onChange({ ...d, [key]: e.target.value })} />;
  return (
    <>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {colour('Around it', 'page')}
        {colour('Background', 'card')}
        {colour('Text', 'ink')}
        <Select label="Font" value={d.font} onChange={(e) => onChange({ ...d, font: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</Select>
      </div>
      <Switch checked={d.accent === null} onChange={(on) => onChange({ ...d, accent: on ? null : brand })} label="Buttons in the brand colour" help="Follows the brand colour when it changes." />
      {d.accent !== null && <div className="max-w-40"><Input label="Colour of buttons" type="color" className="cursor-pointer p-1" value={d.accent} onChange={(e) => onChange({ ...d, accent: e.target.value })} /></div>}
    </>
  );
}
