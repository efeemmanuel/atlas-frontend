/** Processes and the templates they follow are one place with two tabs. */
'use client';
import { useRouter } from 'next/navigation';
import { Tabs } from '@/components/ui';

export function PlanTabs({ at }: { at: 'plans' | 'processes' }) {
  const router = useRouter();
  return <div className="mb-4"><Tabs value={at} onChange={(to) => router.push(`/${to}`)} items={[{ value: 'plans', label: 'Processes' }, { value: 'processes', label: 'Templates' }]} /></div>;
}
