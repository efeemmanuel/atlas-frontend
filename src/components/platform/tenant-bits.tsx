/** A business in lists and headers: its logo or initials, and its state. */
import { Avatar, Badge } from '@/components/ui';
import { STATES } from './inside-bar';
import { State, Tenant } from './types';

const TONE = { active: 'ok', quiet: 'warn', waiting: 'info', suspended: 'bad' } as const;
export const StateBadge = ({ state }: { state: State }) => <Badge tone={TONE[state]}>{STATES[state]}</Badge>;

export function TenantMark({ tenant: t }: { tenant: Pick<Tenant, 'name' | 'logoUrl'> }) {
  // eslint-disable-next-line @next/next/no-img-element
  return t.logoUrl ? <img src={t.logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-full border border-line bg-surface object-contain p-0.5" /> : <Avatar name={t.name} />;
}
