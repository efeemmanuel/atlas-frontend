'use client';
import { useParams } from 'next/navigation';
import { GuidePage } from '@/components/support/guide-page';

export default function GuideRoute() {
  const { slug } = useParams<{ slug: string }>();
  return <GuidePage key={slug} slug={slug} />;
}
