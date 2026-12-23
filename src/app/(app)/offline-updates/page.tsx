/** Work done without a connection that was refused once it reached Atlas: your own, and drivers' on shipments you manage. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { OfflineUpdate, SENT_BY, titleOf } from '@/components/offline/types';
import { UpdateDrawer } from '@/components/offline/update-drawer';
import { Model } from '@/components/three/lazy';
import { DataTable, EmptyState, Notice, PageHeader, Panel } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useSession } from '@/lib/session';

export default function OfflineUpdatesPage() {
  const s = useSession();
  const [rows, setRows] = useState<OfflineUpdate[]>();
  const [error, setError] = useState('');
  const [open, setOpen] = useState<OfflineUpdate | null>(null);
  const load = useCallback(() => api('/sync/attention/office').then((r) => { setRows(r); setError(''); }, (e) => setError(e.message)), []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader title="Offline updates" subtitle="Work done without a connection that Atlas could not accept when it arrived" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      {(rows || !error) && (
        <Panel pad={false}>
          <DataTable
            rows={rows}
            loading={!rows}
            rowKey={(u) => u.key}
            onRowClick={setOpen}
            columns={[
              { key: 'what', header: 'Update', cell: (u) => <><span className="font-medium">{titleOf(u)}</span><span className="block text-xs text-muted">{SENT_BY[u.sentBy]}</span><span className="block text-xs text-muted">{when(u.happenedAt, s.branding.timezone)}</span></> },
              { key: 'reason', header: 'Why it was refused', cell: (u) => u.reason },
            ]}
            empty={<EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="Nothing to sort out">Work done offline that Atlas can&apos;t accept will show here.</EmptyState>}
          />
        </Panel>
      )}
      {open && <UpdateDrawer key={open.key} update={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); }} />}
    </div>
  );
}
