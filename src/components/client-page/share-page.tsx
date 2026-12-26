/** On a client in the office: the link to the client's own page. */
'use client';
import { OwnPageLink } from '@/components/own-page-link';
import { useSession } from '@/lib/session';

export function ClientPageLink({ id, name, phone }: { id: string; name: string; phone: string | null }) {
  const s = useSession();
  // The page shows prices and phone numbers, so only somebody who may see them hands it out.
  if (!['shipments.manage', 'private.prices', 'private.customers'].every((p) => s.can(p))) return null;
  return <OwnPageLink closes path={`/client-pages/${id}`} name={name} phone={phone} sees="their deliveries and money" about={`${name} sends deliveries, follows them and sees what they owe, without signing in.`} message="Send us your deliveries, follow them and see your bills here:" />;
}
