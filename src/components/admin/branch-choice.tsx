/** Where a role applies: every branch, or the ticked ones. */
'use client';
import { Checkbox, Segmented } from '@/components/ui';
import { useSession } from '@/lib/session';

/** null = every branch */
export function BranchChoice({ value, onChange }: { value: string[] | null; onChange: (ids: string[] | null) => void }) {
  const s = useSession();
  const branches = s.branches.filter((b) => b.status === 'active' || value?.includes(b.id));
  if (!s.moduleOn('branches') || (!value && branches.length < 2)) return null;
  return (
    <div className="space-y-3">
      <Segmented label="Where the role applies" value={value ? 'some' : 'all'} onChange={(v) => onChange(v === 'all' ? null : [])} items={[{ value: 'all', label: 'All branches' }, { value: 'some', label: 'Only some' }]} />
      {value && (
        <div className="space-y-2.5 rounded-ctl border border-line p-3">
          {branches.map((b) => <Checkbox key={b.id} label={b.name} checked={value.includes(b.id)} onChange={(e) => onChange(e.target.checked ? [...value, b.id] : value.filter((id) => id !== b.id))} />)}
        </div>
      )}
    </div>
  );
}
