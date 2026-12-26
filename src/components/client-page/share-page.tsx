/** On a client in the office: today's address of the client's own page. */
'use client';
import { OwnPageLink } from '@/components/own-page-link';
import { useSession } from '@/lib/session';

export function ClientPageLink({ id, name, phone }: { id: string; name: string; phone: string | null }) {
  const s = useSession();
  // The page shows prices and phone numbers, so only somebody who may see them hands it out.
  if (!s.branding.switches.clientPages || !['shipments.manage', 'private.prices', 'private.customers'].every((p) => s.can(p))) return null;
  return <OwnPageLink closes path={`/client-pages/${id}`} name={name} phone={phone} sees="their deliveries of today, with the codes" about={`${name} follows their deliveries${s.branding.switches.clientRequests ? ', finds the codes and sends you new ones' : ' and finds the codes'}. The link opens for 48 hours; after that they sign in with their phone number and a code.`} message={s.branding.switches.clientRequests ? 'Follow your deliveries of today and send us new ones here:' : 'Follow your deliveries of today here:'} />;
}
