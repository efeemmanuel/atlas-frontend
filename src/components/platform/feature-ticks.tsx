/** Features as tick boxes. Ticking one ticks what it needs; clearing one clears what needs it. */
'use client';
import { Checkbox } from '@/components/ui';
import { Feature } from './types';

export function FeatureTicks({ features, only, value, onChange }: { features: Feature[]; /** Show just these. */ only?: Feature[]; value: string[]; onChange: (v: string[]) => void }) {
  const byKey = new Map(features.map((f) => [f.key, f]));
  const needs = (k: string): string[] => (byKey.get(k)?.requires ?? []).flatMap((r) => [r, ...needs(r)]);
  const set = (k: string, on: boolean) => {
    const next = on ? new Set([...value, k, ...needs(k)]) : new Set(value.filter((x) => x !== k && !needs(x).includes(k)));
    onChange(features.map((f) => f.key).filter((x) => next.has(x)));
  };
  return (
    <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {(only ?? features).map((f) => <Checkbox key={f.key} label={f.name} help={f.requires.length ? `Needs ${f.requires.map((r) => byKey.get(r)?.name).join(' and ')}` : undefined} checked={value.includes(f.key)} onChange={(e) => set(f.key, e.target.checked)} />)}
    </div>
  );
}
