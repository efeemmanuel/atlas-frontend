/** Services and vehicle documents that are due soon or overdue. */
'use client';
import { useEffect, useState } from 'react';
import { Badge, DataTable, EmptyState, Notice, Select } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num } from '@/lib/format';
import { useSession } from '@/lib/session';

interface Due {
  services: { vehicleId: string; registrationNumber: string; scheduleId: string; name: string; nextDueAt: string | null; nextDueKm: number | null; odometerKm: number; overdue: boolean }[];
  documents: { vehicleId: string; registrationNumber: string; documentId: string; typeName: string | null; expiresAt: string; expired: boolean }[];
}
interface Row { key: string; vehicleId: string; reg: string; what: string; due: string; badge: 'overdue' | 'expired' | null }

export function DueTab({ onOpen }: { onOpen: (vehicleId: string) => void }) {
  const s = useSession();
  const [days, setDays] = useState('30');
  const [got, setGot] = useState<{ days: string; due?: Due; error?: string }>();
  useEffect(() => {
    let current = true;
    api<Due>(`/vehicles/due?days=${days}${s.branchId ? `&branchId=${s.branchId}` : ''}`).then((due) => current && setGot({ days, due }), (e) => current && setGot({ days, error: e.message }));
    return () => {
      current = false;
    };
  }, [days, s.branchId]);
  const ready = got?.days === days ? got : undefined;

  const rows: Row[] | undefined = ready?.due && [
    ...ready.due.documents.map((d): Row => ({ key: d.documentId, vehicleId: d.vehicleId, reg: d.registrationNumber, what: d.typeName ?? 'Document', due: day(d.expiresAt), badge: d.expired ? 'expired' : null })),
    ...ready.due.services.map((x): Row => ({ key: x.scheduleId, vehicleId: x.vehicleId, reg: x.registrationNumber, what: x.name, due: [x.nextDueAt && day(x.nextDueAt), x.nextDueKm != null && `${num(x.nextDueKm)} km (now ${num(x.odometerKm)} km)`].filter(Boolean).join(' or '), badge: x.overdue ? 'overdue' : null })),
  ].sort((a, b) => Number(!!b.badge) - Number(!!a.badge));

  return (
    <>
      <div className="border-b border-line p-4">
        <div className="w-52">
          <Select aria-label="Due within" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="7">Within 7 days</option>
            <option value="30">Within 30 days</option>
            <option value="90">Within 90 days</option>
          </Select>
        </div>
      </div>
      {ready?.error && <div className="p-4"><Notice>{ready.error}</Notice></div>}
      <DataTable
        rows={rows}
        loading={!ready}
        rowKey={(r) => r.key}
        onRowClick={(r) => onOpen(r.vehicleId)}
        columns={[
          { key: 'vehicle', header: 'Vehicle', cell: (r) => <span className="font-medium">{r.reg}</span> },
          { key: 'what', header: 'What', cell: (r) => r.what },
          { key: 'due', header: 'Due', cell: (r) => r.due },
          { key: 'state', header: 'Status', cell: (r) => (r.badge ? <Badge status={r.badge}>{r.badge === 'expired' ? 'Expired' : 'Overdue'}</Badge> : <Badge tone="warn">Due soon</Badge>) },
        ]}
        empty={<EmptyState title="Nothing due">No service or document needs attention in this time.</EmptyState>}
      />
    </>
  );
}
