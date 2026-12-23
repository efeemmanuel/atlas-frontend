/** Roles: named sets of permissions. People get them on the Employees screen. */
'use client';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { RoleForm } from '@/components/admin/role-form';
import { Role } from '@/components/admin/types';
import { Badge, Button, DataTable, EmptyState, Notice, PageHeader, Panel } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { useSession } from '@/lib/session';

export default function RolesPage() {
  const s = useSession();
  const [roles, setRoles] = useState<Role[]>();
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Role | 'new' | null>(null);
  const load = useCallback(() => api('/roles').then(setRoles, (e) => setError(e.message)), []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader title="Roles" subtitle="What people in your business can see and do" actions={s.can('roles.manage') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('new')}>Add role</Button>} />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <Panel pad={false}>
        <DataTable
          rows={roles}
          loading={!roles && !error}
          rowKey={(r) => r.id}
          onRowClick={setOpen}
          columns={[
            { key: 'name', header: 'Role', cell: (r) => <><span className="flex items-center gap-2 font-medium">{r.name}{r.isSystem && <Badge tone="brand" dot={false}>Built in</Badge>}</span>{r.description && <span className="block text-xs text-muted">{r.description}</span>}</> },
            { key: 'permissions', header: 'Permissions', align: 'right', cell: (r) => (r.isSystem ? 'All' : num(r.permissions.length)) },
            { key: 'people', header: 'People', align: 'right', cell: (r) => num(r.userCount) },
          ]}
          empty={<EmptyState title="No roles yet">Add a role such as Dispatcher or Storekeeper.</EmptyState>}
        />
      </Panel>
      {open && <RoleForm key={open === 'new' ? 'new' : open.id} role={open === 'new' ? null : open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); }} />}
    </div>
  );
}
