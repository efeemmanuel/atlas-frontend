'use client';
import { useParams, useRouter } from 'next/navigation';
import { usePlatform } from '@/components/platform/session';
import { Conversation } from '@/components/support/conversation';
import { Fact, TextLink } from '@/components/ui';

export default function PlatformSupportRequestPage() {
  const { id } = useParams<{ id: string }>();
  const { admin, can } = usePlatform();
  return (
    <Conversation
      key={useRouter().bfcacheId}
      path={`/platform/support/${id}`}
      side="atlas"
      me={admin.id}
      readOnly={!can('support.reply')}
      back={{ href: '/platform/support', label: 'Support' }}
      about={(r) => <Fact label="Business">{can('businesses.view') ? <TextLink href={`/platform/tenants/${r.tenantId}`}>{r.tenant}</TextLink> : r.tenant}</Fact>}
    />
  );
}
