/** A business in lists and headers: its logo or initials, its state and its packs. */
import { Avatar, Badge } from '@/components/ui';
import { STATES } from './inside-bar';
import { State, Tenant } from './types';

const TONE = { active: 'ok', quiet: 'warn', waiting: 'info', suspended: 'bad' } as const;
export const StateBadge = ({ state }: { state: State }) => <Badge tone={TONE[state]}>{STATES[state]}</Badge>;

export function TenantMark({ tenant: t }: { tenant: Pick<Tenant, 'name' | 'logoUrl'> }) {
  // eslint-disable-next-line @next/next/no-img-element
  return t.logoUrl ? <img src={t.logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-full border border-line bg-surface object-contain p-0.5" /> : <Avatar name={t.name} />;
}

export function PackDots({ packs }: { packs: Tenant['packs'] }) {
  if (!packs.length) return <>—</>;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {packs.map((p) => <span key={p.id} className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}</span>)}
    </span>
  );
}
