/** The looks as small pictures, to choose one, or to tick several. */
'use client';
import { Check, Lock } from 'lucide-react';
import { DEFAULT_BRAND, Theme, THEMES } from '@/lib/appearance';

const CARD = 'group relative rounded-panel border-2 p-2 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-brand';

/** One theme. Those outside `allowed` carry a lock: they can be tried, but saving is up to the screen. */
export function ThemeChoice({ value, onChange, color, allowed }: { value: Theme; onChange: (t: Theme) => void; color: string; allowed?: string[] }) {
  return (
    <div role="radiogroup" aria-label="Theme" className="grid gap-4 sm:grid-cols-2">
      {THEMES.map((t) => {
        const locked = !!allowed && !allowed.includes(t.key);
        return (
          <button key={t.key} type="button" role="radio" aria-checked={value === t.key} onClick={() => onChange(t.key)} className={`${CARD} ${value === t.key ? 'border-brand' : 'border-transparent hover:border-line'}`}>
            <ThemePreview theme={t.key} color={color} />
            {locked && <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-bg px-2.5 py-1 text-xs font-medium text-fg shadow-sm"><Lock aria-hidden className="h-3 w-3" />Not in your plan</span>}
            <Caption theme={t} on={value === t.key} />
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
            <Caption theme={t} on={on} />
          </button>
        );
      })}
    </div>
  );
}

function Caption({ theme: t, on }: { theme: (typeof THEMES)[number]; on: boolean }) {
  return (
    <div className="flex items-center justify-between px-1 pt-3">
      <div>
        <p className="text-sm font-semibold text-fg">{t.name}</p>
        <p className="text-xs text-muted">{t.about}</p>
      </div>
      {on && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg"><Check className="h-3.5 w-3.5" /></span>}
    </div>
  );
}

/** A small drawing of the theme. */
function ThemePreview({ theme, color }: { theme: Theme; color: string }) {
  const look = {
    glass: { bg: 'linear-gradient(135deg,#e6ecf7,#d8e2f3)', side: 'rgba(255,255,255,.6)', card: 'rgba(255,255,255,.7)', line: '#cbd5e1', radius: 10 },
    clean: { bg: '#f4f6fa', side: '#ffffff', card: '#ffffff', line: '#e4e7ec', radius: 6 },
    midnight: { bg: '#07080b', side: '#0d0f14', card: '#13161c', line: '#262a33', radius: 7 },
    command: { bg: 'linear-gradient(135deg,#dfe7f5,#c9d6ee)', side: 'rgba(255,255,255,.6)', card: 'rgba(255,255,255,.75)', line: '#cbd5e1', radius: 12 },
    tower: { bg: '#05090c', side: '#0a1014', card: 'rgba(13,20,25,.88)', line: '#24323a', radius: 4 },
  }[theme];
  return (
    <div className="flex h-32 gap-2 overflow-hidden rounded-ctl p-2" style={{ background: look.bg }}>
      <div className={`flex ${theme === 'tower' ? 'w-6' : 'w-10'} flex-col gap-1.5 p-1.5`} style={{ background: look.side, borderRadius: look.radius }}>
        <span className="h-3 rounded" style={{ background: color }} />
        {[1, 2, 3, 4].map((i) => <span key={i} className="h-1.5 rounded" style={{ background: look.line }} />)}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        {theme === 'command' ? (
          <div className="relative flex-1 overflow-hidden" style={{ background: 'linear-gradient(160deg,#eef3fb,#c3d2ec)', borderRadius: look.radius }}>
            <span className="absolute bottom-3 left-6 h-5 w-10 rounded-sm bg-white/90 shadow" style={{ transform: 'skewY(-20deg)' }} />
            <span className="absolute bottom-5 left-16 h-7 w-12 rounded-sm bg-white shadow" style={{ transform: 'skewY(-20deg)' }} />
            <span className="absolute right-2 top-2 h-6 w-14 rounded bg-white/80 shadow" />
            <span className="absolute bottom-2 left-2 h-1.5 w-8 rounded" style={{ background: color }} />
          </div>
        ) : theme === 'tower' ? (
          <div className="relative flex-1 overflow-hidden" style={{ borderRadius: look.radius, border: `1px solid ${look.line}`, background: `repeating-linear-gradient(0deg,${look.line}55 0 1px,transparent 1px 16px),repeating-linear-gradient(90deg,${look.line}55 0 1px,transparent 1px 16px)` }}>
            <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" fill="none"><path d="M10 90 C60 70 70 40 110 50 S170 40 195 10" stroke={look.line} strokeWidth="5" /><path d="M10 90 C60 70 70 40 110 50" stroke={color} strokeWidth="2.5" /></svg>
            <span className="absolute left-[54%] top-[42%] h-3 w-3 rounded-full ring-4 ring-white/20" style={{ background: color }} />
            {['left-1.5 top-1.5 h-16 w-14', 'right-1.5 top-1.5 h-10 w-12', 'bottom-1.5 right-1.5 h-8 w-12'].map((at) => (
              <span key={at} className={`absolute flex flex-col gap-1 p-1.5 ${at}`} style={{ background: look.card, border: `1px solid ${look.line}`, borderRadius: look.radius }}>
                <span className="h-1 w-5 rounded" style={{ background: color }} />
                <span className="h-1 rounded" style={{ background: look.line }} />
                <span className="h-1 rounded" style={{ background: look.line }} />
              </span>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-9 p-1.5" style={{ background: look.card, borderRadius: look.radius, border: `1px solid ${look.line}` }}>
                  <span className="block h-1 w-6 rounded" style={{ background: look.line }} />
                  <span className="mt-1.5 block h-2 w-8 rounded" style={{ background: i === 1 ? color : theme === 'midnight' ? '#e5e7eb' : '#334155' }} />
                </div>
              ))}
            </div>
            <div className="flex flex-1 items-end gap-1 p-2" style={{ background: look.card, borderRadius: look.radius, border: `1px solid ${look.line}` }}>
              {[40, 65, 35, 80, 55, 90, 60].map((h, i) => <span key={i} className="flex-1 rounded-t" style={{ height: `${h}%`, background: color, opacity: theme === 'midnight' ? 0.9 : 0.75, boxShadow: theme === 'midnight' ? `0 0 8px ${color}` : undefined }} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
