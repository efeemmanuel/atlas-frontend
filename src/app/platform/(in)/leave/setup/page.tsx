'use client';
import { useRouter } from 'next/navigation';
import { LeaveSetupPage } from '@/components/staff/leave-setup';

export default function LeaveSetupRoute() {
  return <LeaveSetupPage key={useRouter().bfcacheId} />;
}
