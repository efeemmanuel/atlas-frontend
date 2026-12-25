/** Who did what, by name where the user may see employees. */
import { useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

export function usePeople(ids: (string | null | undefined)[]) {
  const s = useSession();
  const people = useRecords<{ id: string; fullName: string }>('/employees', s.can('employees.view') ? ids.filter((id) => id !== s.user.id) : []);
  return (id: string) => (id === s.user.id ? 'You' : (people[id]?.fullName ?? 'A colleague'));
}
