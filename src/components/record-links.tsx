/** A name that opens its own page, for whoever may see that page; for everybody else just the name. */
'use client';
import { ReactNode } from 'react';
import { TextLink } from '@/components/ui';
import { useSession } from '@/lib/session';

interface To { id: string | null | undefined; children: ReactNode }
const linkTo = (path: string, permission: string) => function RecordLink({ id, children }: To) {
  const s = useSession();
  return id && children && s.can(permission) ? <TextLink href={`${path}/${id}`}>{children}</TextLink> : <>{children}</>;
};
export const ClientLink = linkTo('/customers', 'partners.view');
export const RiderLink = linkTo('/drivers', 'drivers.view');
export const VehicleLink = linkTo('/vehicles', 'vehicles.view');
