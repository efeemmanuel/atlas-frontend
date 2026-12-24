/** The 3D packs as small pictures, to choose one, or to tick several (what a plan or a business may use). */
'use client';
import { useEffect, useRef, useState } from 'react';
import { CARD, Caption, NotInPlan } from '@/components/theme-choice';
import { SCENE_PACKS, ScenePack } from '@/lib/appearance';
import { useBrand, YardScene } from './lazy';

export function SceneChoice({ value, onChange, allowed, offers, motion }: { value: ScenePack; onChange: (p: ScenePack) => void; allowed: string[]; /** What one outside the plan costs, as text. */ offers?: Record<string, string>; motion: boolean }) {
  return (
    <div role="radiogroup" aria-label="3D pack" className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
      {SCENE_PACKS.map((p) => (
        <button key={p.key} type="button" role="radio" aria-checked={value === p.key} onClick={() => onChange(p.key)} className={`${CARD} ${value === p.key ? 'border-brand' : 'border-transparent hover:border-line'}`}>
          <Preview pack={p.key} motion={motion && value === p.key} />
          {!allowed.includes(p.key) && <NotInPlan price={offers?.[`scene:${p.key}`]} />}
          <Caption item={p} on={value === p.key} />
        </button>
      ))}
    </div>
  );
}

export function SceneTicks({ value, onChange }: { value: string[]; onChange: (p: string[]) => void }) {
  return (
    <div role="group" aria-label="3D packs" className="grid gap-4 sm:grid-cols-2">
      {SCENE_PACKS.map((p) => {
        const on = value.includes(p.key);
        return (
          <button key={p.key} type="button" role="checkbox" aria-checked={on} onClick={() => onChange(SCENE_PACKS.map((x) => x.key).filter((k) => (k === p.key ? !on : value.includes(k))))} className={`${CARD} ${on ? 'border-brand' : 'border-transparent opacity-60 hover:border-line hover:opacity-100'}`}>
            <Preview pack={p.key} motion={false} />
            <Caption item={p} on={on} />
          </button>
        );
      })}
    </div>
  );
}

/** Drawn once it has come into view: a browser keeps only so many 3D pictures at a time. Only the chosen one moves. */
function Preview({ pack, motion }: { pack: ScenePack; motion: boolean }) {
  const brand = useBrand();
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '100px' });
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={box} aria-hidden className="pointer-events-none h-40 overflow-hidden rounded-ctl" style={{ background: pack === 'night' ? 'linear-gradient(#111a33, #1d2947)' : pack === 'hologram' ? 'linear-gradient(#08131a, #0d1d26)' : 'linear-gradient(var(--surface-2), var(--surface))' }}>
      {near && <YardScene pack={pack} brand={brand} motion={motion} zoom={26} />}
    </div>
  );
}
