'use client';
import { useParams, useRouter } from 'next/navigation';
import { LeaveDetail } from '@/components/staff/leave-detail';

export default function LeaveRequestRoute() {
  const { id } = useParams<{ id: string }>();
  return <LeaveDetail key={useRouter().bfcacheId} id={id} />;
}
