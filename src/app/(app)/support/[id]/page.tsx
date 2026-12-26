'use client';
import { useParams, useRouter } from 'next/navigation';
import { Conversation } from '@/components/support/conversation';
import { useSession } from '@/lib/session';

export default function SupportRequestPage() {
  const { id } = useParams<{ id: string }>();
  const s = useSession();
  // A platform admin working inside a business writes as Atlas.
  return <Conversation key={useRouter().bfcacheId} path={`/support/${id}`} side={s.platform ? 'atlas' : 'business'} me={s.user.id} timeZone={s.branding.timezone} back={{ href: '/support/requests', label: 'My requests' }} />;
}
