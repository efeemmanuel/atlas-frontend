'use client';
import { useParams, useRouter } from 'next/navigation';
import { ServicePage } from '@/components/integrations/service-page';

export default function IntegrationRoute() {
  const { provider } = useParams<{ provider: string }>();
  return <ServicePage key={useRouter().bfcacheId} provider={provider} />;
}
