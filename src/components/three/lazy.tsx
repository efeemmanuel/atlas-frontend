/**
 * Lazy 3D: the 3D code downloads only when a page shows a scene, never on the server,
 * and falls back to a flat look when the business has 3D switched off.
 */
'use client';
import { Package, Store, Truck, Warehouse } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { ScenePack } from '@/lib/appearance';
import { useLook } from '@/lib/look';
import type { ModelKind } from './scenes';

const placeholder = () => <div className="h-full w-full animate-pulse rounded-[inherit] bg-surface-2/40" />;
export const CityScene = dynamic(() => import('./scenes').then((m) => m.CityScene), { ssr: false, loading: placeholder });
export const SupplyChainScene = dynamic(() => import('./scenes').then((m) => m.SupplyChainScene), { ssr: false, loading: placeholder });
const CityYard = dynamic(() => import('./scenes').then((m) => m.YardScene), { ssr: false, loading: placeholder });
const PackScene = dynamic(() => import('./packs').then((m) => m.PackScene), { ssr: false, loading: placeholder });
const PackModel = dynamic(() => import('./packs').then((m) => m.PackModel), { ssr: false, loading: placeholder });

/** The big scene of the business's 3D pack (or of the one named). */
export function YardScene({ pack, ...rest }: { brand: string; motion?: boolean; zoom?: number; pack?: ScenePack }) {
  const own = useLook().pack;
  const p = pack ?? own;
  return p === 'city' ? <CityYard {...rest} /> : <PackScene key={p} pack={p} {...rest} />;
}
const ModelScene = dynamic(() => import('./scenes').then((m) => m.ModelScene), { ssr: false, loading: placeholder });

/** The brand colour as the browser resolved it (3D needs a real colour value). */
export function useBrand() {
  const [brand, setBrand] = useState('#0f766e');
  useEffect(() => {
    const read = () => setBrand(getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#0f766e');
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    return () => obs.disconnect();
  }, []);
  return brand;
}

const FLAT = { warehouse: Warehouse, store: Store, truck: Truck, van: Truck, parcel: Package };

/** A small model (3D on) or a flat icon tile (3D off). */
export function Model({ kind, show3d, motion, size = 96, color, pack }: { kind: ModelKind; show3d: boolean; motion: boolean; size?: number; /** Instead of the brand colour. */ color?: string; /** Instead of the business's 3D pack. */ pack?: ScenePack }) {
  const own = useBrand();
  const look = useLook().pack;
  const p = pack ?? look;
  const brand = color ?? own;
  if (!show3d) {
    const I = FLAT[kind];
    return (
      <span className="flex items-center justify-center rounded-panel bg-brand-soft text-brand" style={{ width: size, height: size }}>
        <I style={{ width: size * 0.42, height: size * 0.42 }} />
      </span>
    );
  }
  return <div style={{ width: size, height: size }}>{p === 'city' ? <ModelScene kind={kind} brand={brand} motion={motion} size={size} /> : <PackModel key={p} pack={p} kind={kind} brand={brand} motion={motion} size={size} />}</div>;
}
