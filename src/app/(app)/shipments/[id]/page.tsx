'use client';
import { useParams, useRouter } from 'next/navigation';
import { ShipmentDetail } from '@/components/shipments/shipment-detail';

export default function ShipmentDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <ShipmentDetail key={useRouter().bfcacheId} id={id} />;
}
