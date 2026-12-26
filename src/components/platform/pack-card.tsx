/** A sector pack as a card: its picture and colour, what it is for, its main features and how many businesses use it. */
'use client';
import { Check } from 'lucide-react';
import { CSSProperties, ReactNode, useState } from 'react';
import { Model } from '@/components/three/lazy';
import { businesses, Feature, Pack } from './types';
import { usePlatform } from './session';

/** Browsers draw only so many 3D scenes at once; cards after these show the flat picture. */
const MAX_3D = 8;
const SHOWN = 4;
/** The vehicles sit small in their picture, so theirs is drawn larger. */
const SIZE = { truck: 250, van: 250, warehouse: 150, store: 150, parcel: 130 };

export function PackCard({ pack, features, index = 0, selected, onToggle, menu, usedBy = true, kinds = [] }: {
  pack: Omit<Pack, 'id' | 'key' | 'tenants' | 'status' | 'standard' | 'allowed' | 'withoutKind'> & Partial<Pick<Pack, 'tenants' | 'status'>>;
  features: Feature[];
  index?: number;
  /** For choosing: the whole card is one tick box. */
  selected?: boolean;
  onToggle?: () => void;
  /** For managing: its actions, top right. */
  menu?: ReactNode;
  usedBy?: boolean;
  /** The names of its kinds of business: they say more than a list of features. */
  kinds?: string[];
}) {
  const { motion } = usePlatform();
  const [over, setOver] = useState(false); // it turns only under the pointer: a page of turning models is hard on small phones
  const names = kinds.length ? kinds : features.filter((f) => pack.features.includes(f.key)).map((f) => f.name);
  const more = names.length - SHOWN;
  // The card takes the pack's own colour: everything "brand" inside it follows.
  const colour = { '--brand': pack.color, '--brand-soft': `color-mix(in srgb, ${pack.color} 16%, transparent)` } as CSSProperties;

  const face = (
    <>
      <div className="relative h-36 overflow-hidden rounded-t-[inherit]" style={{ background: `radial-gradient(120% 140% at 85% 0%, color-mix(in srgb, ${pack.color} 55%, transparent), transparent 70%), linear-gradient(135deg, color-mix(in srgb, ${pack.color} 34%, transparent), color-mix(in srgb, ${pack.color} 8%, transparent))` }}>
        <span aria-hidden className="absolute -right-6 -top-10 h-36 w-36 rounded-full border border-white/25" />
        <span aria-hidden className="absolute -right-14 top-2 h-44 w-44 rounded-full border border-white/15" />
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition duration-300 group-hover:scale-105"><Model kind={pack.art} color={pack.color} show3d={index < MAX_3D} motion={motion && over} size={index < MAX_3D ? SIZE[pack.art] : 88} /></div>
        {onToggle && (
          <span aria-hidden className={`absolute left-4 top-4 flex h-6 w-6 items-center justify-center rounded-full border-2 transition ${selected ? 'border-brand bg-brand text-brand-fg' : 'border-fg/25 bg-surface'}`}>
            {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
          </span>
        )}
        {pack.status === 'retired' && <span className="absolute left-4 top-4 rounded-full bg-fg px-2.5 py-0.5 text-xs font-medium text-bg">Retired</span>}
      </div>
      <div className="flex flex-1 flex-col p-5 pt-4">
        <h3 className="text-base font-semibold tracking-tight text-fg">{pack.name || 'New pack'}</h3>
        <p className="mt-1 min-h-10 text-sm text-muted">{pack.description}</p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {names.slice(0, SHOWN).map((n) => <li key={n} className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-fg">{n}</li>)}
          {more > 0 && <li className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">+{more} more</li>}
          {!names.length && <li className="text-xs text-muted">No features yet</li>}
        </ul>
        {usedBy && <p className="mt-auto pt-4 text-xs text-muted">{pack.tenants ? `Used by ${businesses(pack.tenants)}` : 'Not used yet'}</p>}
      </div>
    </>
  );
  const hover = { onPointerEnter: () => setOver(true), onPointerLeave: () => setOver(false) };
  const look = `panel rise group relative flex w-full flex-col text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-lg ${pack.status === 'retired' ? 'opacity-70' : ''}`;
  return onToggle ? (
    <button type="button" role="checkbox" aria-checked={!!selected} aria-label={pack.name} onClick={onToggle} {...hover} style={colour} className={`${look} outline-none ring-offset-2 ring-offset-bg focus-visible:ring-2 focus-visible:ring-fg ${selected ? 'ring-2 ring-brand' : ''}`}>{face}</button>
  ) : (
    <article aria-label={pack.name} {...hover} style={colour} className={look}>
      {face}
      {menu && <div className="absolute right-3 top-3 z-10">{menu}</div>}
    </article>
  );
}
