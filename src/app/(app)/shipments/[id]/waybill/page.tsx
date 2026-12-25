'use client';
import { useParams } from 'next/navigation';
import { OfficeWaybill } from '@/components/waybills/waybill-pages';

export default function WaybillRoute() {
  const { id } = useParams<{ id: string }>();
  return <OfficeWaybill id={id} />;
}
