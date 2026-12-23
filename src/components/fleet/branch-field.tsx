/** The branch a vehicle or driver belongs to. Hidden when the user can't see branches or the business doesn't use them. */
'use client';
import { ListSelect, Option } from '@/components/ui';
import { useSession } from '@/lib/session';

/** The branch to start a new record with: the one picked in the top bar, or the only one. */
export function useFirstBranch() {
  const s = useSession();
  const active = s.branches.filter((b) => b.status === 'active');
  return (active.find((b) => b.id === s.branchId) ?? (active.length === 1 ? active[0] : undefined))?.id ?? '';
}

/** Branches as choices for a ListSelect. */
export const toBranch = (b: { id: string; name: string; code: string }): Option => ({ id: b.id, label: b.name, note: b.code });

export function BranchField({ current, value, onChange }: { current?: string; value: string; onChange: (id: string) => void }) {
  const s = useSession();
  const branches = s.branches.filter((b) => b.status === 'active' || b.id === current);
  if (!branches.length || !s.moduleOn('branches')) return null;
  return <ListSelect label="Branch" required options={branches.map(toBranch)} value={value} onChange={onChange} />;
}
