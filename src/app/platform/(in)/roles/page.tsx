/** What the people who run Atlas can be allowed to do. People get roles on the Team screen. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Role } from '@/components/admin/types';
import { usePlatform } from '@/components/platform/session';
import { useGet } from '@/components/platform/types';
import { Badge, Button, DataTable, Notice, PageHeader, Panel } from '@/components/ui';
import { num } from '@/lib/format';

export default function PlatformRolesPage() {
  const router = useRouter();
  const { can } = usePlatform();
  const { data: roles, error, loading } = useGet<Role[]>('/platform/roles');
  return (
    <div>
      <PageHeader title="Roles" subtitle="What each person who runs Atlas can see and do" actions={can('team.roles') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/platform/roles/new')}>Add role</Button>} />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <Panel pad={false}>
        <DataTable
          rows={roles}
          loading={loading}
          rowKey={(r) => r.id}
          rowHref={(r) => `/platform/roles/${r.id}`}
          columns={[
            { key: 'name', header: 'Role', cell: (r) => <><span className="flex items-center gap-2 font-medium">{r.name}{r.isSystem && <Badge tone="brand" dot={false}>Built in</Badge>}</span>{r.description && <span className="block text-xs text-muted">{r.description}</span>}</> },
            { key: 'permissions', header: 'Permissions', align: 'right', cell: (r) => (r.isSystem ? 'All' : num(r.permissions.length)) },
            { key: 'people', header: 'People', align: 'right', cell: (r) => num(r.userCount) },
          ]}
        />
      </Panel>
    </div>
  );
}
