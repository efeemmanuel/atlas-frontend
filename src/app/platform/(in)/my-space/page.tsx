'use client';
import { useRouter } from 'next/navigation';
import { MySpace } from '@/components/staff/my-space';

export default function MySpacePage() {
  return <MySpace key={useRouter().bfcacheId} />;
}
