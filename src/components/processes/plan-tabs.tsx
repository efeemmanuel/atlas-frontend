/** Plans and the processes they follow are one place with two tabs. */
'use client';
import { useRouter } from 'next/navigation';
import { Tabs } from '@/components/ui';

export function PlanTabs({ at }: { at: 'plans' | 'processes' }) {
  const router = useRouter();
  return <div className="mb-4"><Tabs value={at} onChange={(to) => router.push(`/${to}`)} items={[{ value: 'plans', label: 'Plans' }, { value: 'processes', label: 'How work goes' }]} /></div>;
}
