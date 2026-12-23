/** The branch a vehicle or driver belongs to. Hidden when the user can't see branches. */
'use client';
import { ChangeEvent } from 'react';
import { Select } from '@/components/ui';
import { useSession } from '@/lib/session';

/** The branch to start a new record with: the one picked in the top bar, or the only one. */
export function useFirstBranch() {
  const s = useSession();
  const active = s.branches.filter((b) => b.status === 'active');
  return (active.find((b) => b.id === s.branchId) ?? (active.length === 1 ? active[0] : undefined))?.id ?? '';
}

export function BranchField({ current, ...bind }: { current?: string; value: string; onChange: (e: ChangeEvent<HTMLSelectElement>) => void }) {
  const s = useSession();
  const branches = s.branches.filter((b) => b.status === 'active' || b.id === current);
  if (!branches.length) return null;
  return (
    <Select label="Branch" required {...bind}>
      <option value="" disabled>Choose…</option>
      {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
    </Select>
  );
}
