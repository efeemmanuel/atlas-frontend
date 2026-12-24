/** The looks as small pictures, to choose one, or to tick several. */
'use client';
import { Check, Lock } from 'lucide-react';
import type React from 'react';
import { DEFAULT_BRAND, Theme, THEMES } from '@/lib/appearance';

export const CARD = 'group relative rounded-panel border-2 p-2 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-brand';

/** One theme. Those outside `allowed` carry a lock: they can be tried, but saving is up to the screen. */
export function ThemeChoice({ value, onChange, color, allowed, offers }: { value: Theme; onChange: (t: Theme) => void; color: string; allowed?: string[]; /** What one outside the plan costs, as text. */ offers?: Record<string, string> }) {
  return (
    <div role="radiogroup" aria-label="Theme" className="grid gap-4 sm:grid-cols-2">
      {THEMES.map((t) => {
        const locked = !!allowed && !allowed.includes(t.key);
        return (
          <button key={t.key} type="button" role="radio" aria-checked={value === t.key} onClick={() => onChange(t.key)} className={`${CARD} ${value === t.key ? 'border-brand' : 'border-transparent hover:border-line'}`}>
            <ThemePreview theme={t.key} color={color} />
            {locked && <NotInPlan price={offers?.[`theme:${t.key}`]} />}
            <Caption item={t} on={value === t.key} />
          </button>
        );
      })}
    </div>
  );
}

/** Any number of themes, for what a plan or a business may use. */
export function ThemeTicks({ value, onChange }: { value: string[]; onChange: (t: string[]) => void }) {
  return (
    <div role="group" aria-label="Themes" className="grid gap-4 sm:grid-cols-2">
      {THEMES.map((t) => {
        const on = value.includes(t.key);
        return (
          <button key={t.key} type="button" role="checkbox" aria-checked={on} onClick={() => onChange(THEMES.map((x) => x.key).filter((k) => (k === t.key ? !on : value.includes(k))))} className={`${CARD} ${on ? 'border-brand' : 'border-transparent opacity-60 hover:border-line hover:opacity-100'}`}>
            <ThemePreview theme={t.key} color={DEFAULT_BRAND} />
            <Caption item={t} on={on} />
          </button>
        );
      })}
    </div>
  );
}

export function NotInPlan({ price }: { price?: string }) {
  return <span className="absolute right-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-line bg-bg px-2.5 py-1 text-xs font-medium text-fg shadow-sm"><Lock aria-hidden className="h-3 w-3" />{price ?? 'Not in your plan'}</span>;
}

export function Caption({ item, on }: { item: { name: string; about: string }; on: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 px-1 pt-3">
      <div>
        <p className="text-sm font-semibold text-fg">{item.name}</p>
        <p className="text-xs text-muted">{item.about}</p>
      </div>
      {on && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg"><Check className="h-3.5 w-3.5" /></span>}
    </div>
  );
}

/** A small drawing of the theme's layout: where its menu is, and how it arranges a page. */
function ThemePreview({ theme, color }: { theme: Theme; color: string }) {
  const look = {
    glass: { bg: 'linear-gradient(135deg,#e6ecf7,#d3dff2)', menu: 'rgba(255,255,255,.65)', card: 'rgba(255,255,255,.75)', line: '#c3cede', ink: '#334155', radius: 8 },
    clean: { bg: '#ffffff', menu: '#ffffff', card: '#ffffff', line: '#dfe3ea', ink: '#1f2937', radius: 0 },
    midnight: { bg: '#07080b', menu: '#0d0f14', card: '#13161c', line: '#2b303a', ink: '#e5e7eb', radius: 6 },
    command: { bg: 'linear-gradient(160deg,#e3eaf7,#c3d1ea)', menu: 'rgba(255,255,255,.85)', card: 'rgba(255,255,255,.8)', line: '#bccadf', ink: '#334155', radius: 9 },
    tower: { bg: '#05090c', menu: '#0a1014', card: '#0d1519', line: '#24323a', ink: '#dbe5ea', radius: 2 },
  }[theme];
  const card = { background: look.card, border: `1px solid ${look.line}`, borderRadius: look.radius };
  const bar = (w: string, on = false, h = 4) => <span className="block shrink-0 rounded-full" style={{ width: w, height: h, background: on ? color : look.line }} />;
  const rows = (n: number, gap: number, boxed = false) => (
    <div className="flex flex-1 flex-col overflow-hidden" style={{ gap }}>
      {Array.from({ length: n }).map((_, i) => <div key={i} className="flex items-center justify-between px-1.5 py-1" style={boxed ? card : { borderBottom: `1px solid ${look.line}` }}>{bar('34%')}{bar('16%', i === 1)}</div>)}
    </div>
  );
  const numbers = (style: React.CSSProperties, gap: string) => <div className={`grid grid-cols-3 ${gap}`}>{[0, 1, 2].map((i) => <div key={i} className="space-y-1.5 p-1.5" style={style}>{bar('60%', false, 3)}<span className="block h-2 w-7 rounded-sm" style={{ background: i ? look.ink : color }} /></div>)}</div>;
  const frame = 'flex h-40 overflow-hidden rounded-ctl';

  if (theme === 'clean') {
    return (
      <div className={`${frame} flex-col border border-line`} style={{ background: look.bg }}>
        <div className="flex items-center gap-2 px-3 py-2"><span className="h-3 w-3 rounded" style={{ background: color }} />{bar('22%')}<span className="flex-1" />{bar('8%')}</div>
        <div className="flex gap-3 px-3 pb-1.5" style={{ borderBottom: `1px solid ${look.line}` }}>{bar('9%', true)}{bar('9%')}{bar('9%')}{bar('9%')}{bar('9%')}</div>
        <div className="flex flex-1 flex-col gap-2 px-5 pt-3"><span className="h-2.5 w-20 rounded-sm" style={{ background: look.ink }} />{numbers({ borderLeft: `1px solid ${look.line}` }, '')}{rows(3, 3)}</div>
      </div>
    );
  }
  if (theme === 'command') {
    return (
      <div className={`${frame} relative flex-col p-2`} style={{ background: look.bg }}>
        <div className="flex items-center gap-2 rounded-full px-2 py-1" style={{ background: look.menu }}><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{bar('20%')}<span className="flex-1" />{bar('8%')}</div>
        <div className="relative h-11 shrink-0">
          <span className="absolute left-2 top-4 h-3 w-16 rounded-sm" style={{ background: look.ink }} />
          {[['right-24', 'top-4 h-4 w-8'], ['right-14', 'top-2 h-6 w-9'], ['right-4', 'top-4 h-4 w-8']].map(([r, x]) => <span key={r} className={`absolute rounded-sm bg-white shadow ${r} ${x}`} style={{ transform: 'skewY(-18deg)', borderBottom: `2px solid ${color}` }} />)}
        </div>
        <div className="grid grid-cols-4 gap-1.5">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-7 space-y-1 p-1.5" style={card}>{bar('60%', i === 0, 3)}{bar('90%', false, 3)}</div>)}</div>
        <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-lg p-1.5 shadow-md" style={{ background: '#fff' }}>{[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-3.5 w-3.5 rounded" style={{ background: i ? look.line : color }} />)}</div>
      </div>
    );
  }
  if (theme === 'midnight') {
    return (
      <div className={frame} style={{ background: look.bg }}>
        <div className="flex w-7 flex-col items-center gap-1.5 py-2" style={{ background: look.menu, borderRight: `1px solid ${look.line}` }}>{[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-3.5 w-3.5 rounded" style={{ background: i === 1 ? color : look.line }} />)}</div>
        <div className="flex w-14 flex-col gap-2.5 px-2 py-3" style={{ background: look.menu, borderRight: `1px solid ${look.line}` }}>{bar('70%')}{bar('90%', true)}{bar('60%')}{bar('80%')}</div>
        <div className="flex flex-1 flex-col gap-2 p-2.5"><span className="h-2.5 w-16 rounded-sm" style={{ background: look.ink }} />{numbers({ ...card, borderTop: `2px solid ${color}` }, 'gap-1.5')}{rows(3, 4, true)}</div>
      </div>
    );
  }
  if (theme === 'tower') {
    return (
      <div className={`${frame} flex-col`} style={{ background: look.bg }}>
        <div className="flex min-h-0 flex-1">
          <div className="flex w-6 flex-col items-center gap-1 py-1.5" style={{ background: look.menu, borderRight: `1px solid ${look.line}` }}>{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="h-3 w-3" style={{ background: i === 2 ? color : look.line }} />)}</div>
          <div className="flex flex-1 flex-col">
            <div className="flex items-center gap-2 px-2 py-1.5" style={{ borderBottom: `1px solid ${look.line}` }}>{bar('12%')}{bar('16%', true)}</div>
            <div className="grid flex-1 grid-cols-4 gap-1 p-1">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="space-y-1 p-1" style={{ ...card, borderTop: i < 4 ? `2px solid ${color}` : card.border }}>{bar('70%', false, 3)}{bar(`${40 + ((i * 17) % 50)}%`, i % 5 === 0, 3)}</div>)}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 px-2 py-1" style={{ background: look.menu, borderTop: `1px solid ${look.line}` }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: '#22c55e' }} />{bar('14%', false, 3)}<span className="flex-1" />{bar('10%', false, 3)}</div>
      </div>
    );
  }
  return (
    <div className={`${frame} gap-2 p-2`} style={{ background: look.bg }}>
      <div className="flex w-14 flex-col gap-2.5 p-2" style={{ background: look.menu, borderRadius: look.radius }}><span className="h-3 w-3 rounded" style={{ background: color }} />{bar('90%', true)}{bar('70%')}{bar('80%')}{bar('60%')}</div>
      <div className="flex flex-1 flex-col gap-1.5">
        <div className="flex items-center justify-between px-2 py-1.5" style={card}>{bar('26%')}{bar('10%')}</div>
        {numbers(card, 'gap-1.5')}
        <div className="flex flex-1 items-end gap-1 p-1.5" style={card}>{[40, 65, 35, 80, 55, 90, 60].map((h, i) => <span key={i} className="flex-1 rounded-t" style={{ height: `${h}%`, background: color, opacity: 0.75 }} />)}</div>
      </div>
    </div>
  );
}
