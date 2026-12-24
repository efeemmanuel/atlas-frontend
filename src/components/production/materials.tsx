/** The materials a production run takes out of stock: the recipe's amounts to start with, changed to what was really used. */
'use client';
import { useEffect, useState } from 'react';
import { Needs } from '@/components/recipes/types';
import { FormSection, Input, Notice, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { useSession } from '@/lib/session';

/** What was typed for a material; one that was never touched follows the recipe. */
export type Typed = Record<string, { quantity?: string; reason?: string }>;
export const materialsBody = (needs: Needs | undefined, typed: Typed) =>
  needs?.recipe ? needs.lines.filter((l) => typed[l.productId]?.quantity !== undefined).map((l) => ({ productId: l.productId, quantity: Number(typed[l.productId].quantity), reason: typed[l.productId].reason?.trim() || undefined })) : undefined;

/** Asks again shortly after the last change. */
export function useNeeds(productId?: string, quantity?: string, locationId?: string) {
  const path = productId ? `/recipes/needs/${productId}?quantity=${Number(quantity) || 0}${locationId ? `&locationId=${locationId}` : ''}` : null;
  const [got, setGot] = useState<{ productId: string; path: string; data?: Needs; error: string }>();
  useEffect(() => {
    if (!path || !productId) return;
    let current = true;
    const t = setTimeout(() => api<Needs>(path).then((data) => current && setGot({ productId, path, data, error: '' }), (e) => current && setGot({ productId, path, error: e.message })), 300);
    return () => { current = false; clearTimeout(t); };
  }, [path, productId]);
  // The last answer about this product stays while the next one is on its way.
  const mine = got?.productId === productId ? got : undefined;
  return { needs: mine?.data, error: mine?.error ?? '', fresh: !path || mine?.path === path };
}

export function Materials({ needs, error, made, typed, onChange }: { needs?: Needs; error: string; made: boolean; typed: Typed; onChange: (t: Typed) => void }) {
  const { protection } = useSession().branding;
  if (error) return <Notice>{error}</Notice>;
  if (!needs) return <Skeleton className="h-24 w-full" />;
  if (!needs.recipe) return <p className="text-sm text-muted">This product has no recipe, so no materials are taken out of stock.</p>;
  if (!made) return <p className="text-sm text-muted">Enter how many were made to see the materials.</p>;
  const { allowance } = needs.recipe;
  const change = (id: string, c: Typed[string]) => onChange({ ...typed, [id]: { ...typed[id], ...c } });
  return (
    <FormSection title="Materials used">
      <p className="text-sm text-muted">Filled in from the recipe, version {needs.recipe.version}. Change what was really used.</p>
      {needs.lines.map((l) => {
        const t = typed[l.productId], used = t?.quantity === undefined ? l.expected : Number(t.quantity);
        const off = Math.abs(used - l.expected) > (l.expected * allowance) / 100 + 1e-9;
        const short = l.available !== null && used > l.available;
        return (
          <div key={l.productId} role="group" aria-label={l.name} className="space-y-3 rounded-ctl border border-line p-3">
            <div className="grid items-end gap-3 sm:grid-cols-2">
              <div className="min-w-0 text-sm"><p className="font-medium text-fg">{l.name}</p><p className="text-xs text-muted">The recipe says {num(l.expected)} {l.unitCode}</p>{l.available !== null && <p className={`text-xs ${short ? 'text-bad' : 'text-muted'}`}>{num(l.available)} {l.unitCode} there</p>}</div>
              <Input label={`Used (${l.unitCode})`} type="number" required min={0} step="0.001" value={t?.quantity ?? String(l.expected)} onChange={(e) => change(l.productId, { quantity: e.target.value })} />
            </div>
            {off && (protection.losses && used > l.expected
              ? <Notice tone="warn">That is more than the recipe allows. Enter what went into the goods here, and report the rest under Damage &amp; losses.</Notice>
              : <Input label="Why was it different?" required maxLength={300} value={t?.reason ?? ''} onChange={(e) => change(l.productId, { reason: e.target.value })} />)}
          </div>
        );
      })}
    </FormSection>
  );
}
