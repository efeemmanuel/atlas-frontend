/** A rider's page opens on one phone. Here they say this is theirs, or ask the office to let this one in. */
'use client';
import { Phone, Smartphone } from 'lucide-react';
import { BusinessHeader } from '@/components/client-page/business-header';
import { Button, EmptyState, LinkButton, Notice, Panel } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';

export interface Locked { phone: 'first' | 'other' | 'asked'; rider: string; business: string; logoUrl: string | null; brandColor: string | null; office: { phone: string | null } }

export function PhoneGate({ token, x, onDone, children }: { token: string; x: Locked; onDone: () => Promise<void>; children?: React.ReactNode }) {
  const { busy, error, run } = useSave();
  const say = () => run(async () => { await api('/rider-phone', { method: 'POST', body: { token } }); await onDone(); });
  const look = () => run(onDone);
  const call = x.office.phone && <LinkButton href={`tel:${x.office.phone}`} icon={<Phone className="h-4 w-4" />}>Call the office</LinkButton>;
  return (
    <div className="space-y-4">
      <BusinessHeader business={{ name: x.business, logoUrl: x.logoUrl, brandColor: x.brandColor }}>Deliveries of {x.rider}</BusinessHeader>
      {children}
      {error && <Notice>{error}</Notice>}
      <Panel>
        {x.phone === 'first' && <EmptyState icon={<Smartphone />} title={`Are you ${x.rider}?`} action={<Button busy={busy} onClick={say}>Yes, this is my phone</Button>}>Your deliveries will open on this phone only. Not {x.rider}? Then close this page.</EmptyState>}
        {x.phone === 'other' && <EmptyState icon={<Smartphone />} title="This page is open on another phone" action={<div className="flex flex-wrap justify-center gap-2"><Button busy={busy} onClick={say}>Ask the office</Button>{call}</div>}>Do you have a new phone, {x.rider}? The office can let this one in.</EmptyState>}
        {x.phone === 'asked' && <EmptyState icon={<Smartphone />} title="The office was asked" action={<div className="flex flex-wrap justify-center gap-2"><Button variant="secondary" busy={busy} onClick={look}>Look again</Button>{call}</div>}>Your deliveries open here as soon as they say yes.</EmptyState>}
      </Panel>
    </div>
  );
}
