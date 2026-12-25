'use client';
import { ArrowLeft, Printer } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useGet } from '@/components/platform/types';
import { Button, EmptyState, Panel, RecordPage, Skeleton } from '@/components/ui';
import { PaperData } from './types';
import { WaybillPaper } from './waybill-paper';

const Print = () => <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print or save as PDF</Button>;

export function OfficeWaybill({ id }: { id: string }) {
  const { data: p, error } = useGet<PaperData>(`/shipments/${id}/waybill/paper`);
  return (
    <RecordPage back={{ href: `/shipments/${id}`, label: p?.shipment ?? 'Shipment' }} title={p ? `Waybill ${p.number}` : 'Waybill'} error={error} loading={!p} actions={p && <Print />}>
      {p && <WaybillPaper paper={p} />}
    </RecordPage>
  );
}

export function DriverWaybill() {
  const { token } = useParams<{ token: string }>();
  const { data: p, error } = useGet<PaperData>(`/delivery-links/${token}/load/paper`);
  return (
    <div className="space-y-4">
      <Link href={`/d/${token}`} className="inline-flex items-center gap-2 text-sm font-medium text-fg hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden />Back to the delivery</Link>
      {p ? <><WaybillPaper paper={p} /><Print /></> : <Panel>{error ? <EmptyState title="No waybill to show">{error}</EmptyState> : <Skeleton className="h-96 w-full" />}</Panel>}
    </div>
  );
}
