'use client';
import { useParams, useRouter } from 'next/navigation';
import { JobDetail } from '@/components/processes/job-detail';

export default function JobRoute() {
  const { id } = useParams<{ id: string }>();
  return <JobDetail key={useRouter().bfcacheId} id={id} />;
}
