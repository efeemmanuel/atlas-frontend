/** Telling clients (or receivers, when the business tells them itself) from somebody's own WhatsApp: their page and the words come from the API, one tap opens WhatsApp. Works without any SMS or WhatsApp account. */
'use client';
import { CheckCircle2, MessageCircle, MessagesSquare } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, DataTable, EmptyState, LinkButton, Notice, PageHeader, Panel, TextLink } from '@/components/ui';
import { api } from '@/lib/api';
import { isHidden, when } from '@/lib/format';
import { useSession, useSay } from '@/lib/session';
import { type Delivery, statusWords } from './types';

export interface Share { to: 'client' | 'receiver'; url: string; phone: string | null; words: string }
interface Told extends Share { id: string; name: string | null; deliveries: { id: string; number: string; status: Delivery['status']; receiver: string | null }[]; told: boolean; toldAt: string | null; toldBy: string | null; openedAt: string | null; sentByAtlas: boolean }

/** A real link, so the phone opens WhatsApp itself and no browser blocks it. Without a number the person picks who gets it. */
export function TellButton({ told: saveAt, share, again, onTold }: { /** Where it is written down that they were told. */ told: string; share: Share; again?: boolean; onTold: () => void }) {
  const to = !share.phone || isHidden(share.phone) ? '' : share.phone.replace(/\D/g, '');
  const told = () => { api(saveAt, { method: 'POST' }).then(onTold, () => null); };
  return <LinkButton size="sm" variant={again ? 'ghost' : 'secondary'} icon={<MessageCircle className="h-4 w-4" />} href={`https://wa.me/${to}?text=${encodeURIComponent(share.words)}`} target="_blank" rel="noopener noreferrer" onClick={told}>{again ? 'Send again' : 'Send on WhatsApp'}</LinkButton>;
}

export function TellPage() {
  const say = useSay();
  const s = useSession();
  const zone = s.branding.timezone;
  const [now, setNow] = useState<Record<string, true>>({});
  const { data, error } = useGet<{ to: 'client' | 'receiver'; data: Told[] }>(`/receivers/to-tell${s.branchId ? `?branchId=${s.branchId}` : ''}`);
  const client = !s.branding.tellReceivers, code = s.branding.deliveryCode;
  const rows = data?.data, left = rows?.filter((r) => !r.told && !now[r.id]).length ?? 0;
  return (
    <div className="max-w-3xl">
      <PageHeader title={client ? 'Tell the client' : say('Tell receivers')} subtitle="Send each one their page from your own WhatsApp" back={{ href: '/today', label: "Today's deliveries" }} />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="mb-4"><Notice tone="info" title={rows ? (left ? `${left} still to tell` : 'Everybody was told') : 'Loading'}>{client ? `Each client gets one page with all of today${code ? ' and the delivery codes. They pass each code on to their own customer. Never send it to the rider' : ''}. It opens without signing in for 24 hours.` : code ? 'On their page they follow the delivery and find their code for the rider. Send it only to them, never to the rider.' : 'On their page they follow the delivery and see when it should arrive.'}</Notice></div>
      <Panel pad={false}>
        <DataTable<Told> rows={rows} loading={!rows && !error} rowKey={(r) => r.id}
          columns={[
            { key: 'who', header: client ? 'Client' : say('Receiver'), cell: (r) => <><span className="font-medium">{r.name ?? 'No name'}</span><span className="block text-xs text-muted">{r.phone ?? 'No phone number: pick them in WhatsApp'}</span></> },
            { key: 'number', header: client ? 'Deliveries' : 'Delivery', cell: (r) => <span className="flex max-w-72 flex-wrap gap-x-3 gap-y-0.5">{r.deliveries.slice(0, 4).map((d) => <TextLink key={d.id} href={`/shipments/${d.id}`}>{d.number}</TextLink>)}{r.deliveries.length > 4 && <span className="text-muted">and {r.deliveries.length - 4} more</span>}</span> },
            { key: 'told', header: 'Told', cell: (r) => (
              r.told || now[r.id] ? <span className="flex items-start gap-1.5"><CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-ok" /><span>{r.toldAt ? when(r.toldAt, zone) : now[r.id] ? 'Just now' : 'By Atlas'}<span className="block text-xs text-muted">{r.openedAt ? `Opened ${when(r.openedAt, zone)}` : client ? (r.toldBy ?? '') : 'Not opened yet'}</span></span></span> : <span className="text-muted">Not yet</span>
            ) },
            { key: 'do', header: '', align: 'right', cell: (r) => <TellButton told={client ? `/receivers/clients/${r.id}/told` : `/shipments/${r.id}/told`} share={r} again={r.told || now[r.id]} onTold={() => setNow((x) => ({ ...x, [r.id]: true }))} /> },
            ...(client ? [] : [{ key: 'status', header: 'Status', cell: (r: Told) => <Badge status={r.deliveries[0].status}>{statusWords(r.deliveries[0].status)}</Badge> }]),
          ]}
          empty={<EmptyState icon={<MessagesSquare />} title="Nobody to tell">{client ? 'Clients' : say('Receivers')} show here once a rider has their delivery for today.</EmptyState>}
        />
      </Panel>
    </div>
  );
}
