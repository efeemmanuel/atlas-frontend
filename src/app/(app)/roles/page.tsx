/** Roles: named sets of permissions. People get them on the Employees screen. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Role } from '@/components/admin/types';
import { Badge, Button, DataTable, EmptyState, Notice, PageHeader, Panel } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { useSession } from '@/lib/session';

export default function RolesPage() {
  const s = useSession();
  const router = useRouter();
  const [roles, setRoles] = useState<Role[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    api('/roles').then(setRoles, (e) => setError(e.message));
  }, []);

  return (
    <div>
      <PageHeader title="Roles" subtitle="What people in your business can see and do" actions={s.can('roles.manage') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/roles/new')}>Add role</Button>} />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <Panel pad={false}>
        <DataTable
          rows={roles}
          loading={!roles && !error}
          rowKey={(r) => r.id}
          rowHref={(r) => `/roles/${r.id}`}
          columns={[
            { key: 'name', header: 'Role', cell: (r) => <><span className="flex items-center gap-2 font-medium">{r.name}{r.isSystem && <Badge tone="brand" dot={false}>Built in</Badge>}</span>{r.description && <span className="block text-xs text-muted">{r.description}</span>}</> },
            { key: 'permissions', header: 'Permissions', align: 'right', cell: (r) => (r.isSystem ? 'All' : num(r.permissions.length)) },
            { key: 'people', header: 'People', align: 'right', cell: (r) => num(r.userCount) },
          ]}
          empty={<EmptyState title="No roles yet">Add a role such as Dispatcher or Storekeeper.</EmptyState>}
        />
      </Panel>
    </div>
  );
}
