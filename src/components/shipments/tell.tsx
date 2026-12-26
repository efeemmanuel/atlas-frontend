/** Telling receivers from somebody's own WhatsApp: their page and the words come from the API, one tap opens WhatsApp. Works without any SMS or WhatsApp account. */
'use client';
import { CheckCircle2, MessageCircle, MessagesSquare } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, DataTable, EmptyState, LinkButton, Notice, PageHeader, Panel, TextLink } from '@/components/ui';
import { api } from '@/lib/api';
import { isHidden, when } from '@/lib/format';
import { useSession } from '@/lib/session';
import { type Delivery, statusWords } from './types';

export interface Share { url: string; phone: string | null; words: string }
interface Receiver extends Share { id: string; number: string; status: Delivery['status']; receiver: string | null; told: boolean; toldAt: string | null; toldBy: string | null; openedAt: string | null; sentByAtlas: boolean }

/** A real link, so the phone opens WhatsApp itself and no browser blocks it. Without a number the person picks who gets it. */
export function TellButton({ shipmentId, share, again, onTold }: { shipmentId: string; share: Share; again?: boolean; onTold: () => void }) {
  const to = !share.phone || isHidden(share.phone) ? '' : share.phone.replace(/\D/g, '');
  const told = () => { api(`/shipments/${shipmentId}/told`, { method: 'POST' }).then(onTold, () => null); };
  return <LinkButton size="sm" variant={again ? 'ghost' : 'primary'} icon={<MessageCircle className="h-4 w-4" />} href={`https://wa.me/${to}?text=${encodeURIComponent(share.words)}`} target="_blank" rel="noopener noreferrer" onClick={told}>{again ? 'Send again' : 'Send on WhatsApp'}</LinkButton>;
}

export function TellPage() {
  const s = useSession();
  const zone = s.branding.timezone;
  const [now, setNow] = useState<Record<string, true>>({});
  const { data, error } = useGet<{ data: Receiver[] }>(`/receivers/to-tell${s.branchId ? `?branchId=${s.branchId}` : ''}`);
  const rows = data?.data, left = rows?.filter((r) => !r.told && !now[r.id]).length ?? 0;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Tell receivers" subtitle="Send each one their page from your own WhatsApp" back={{ href: '/today', label: 'Today' }} />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="mb-4"><Notice tone="info" title={rows ? (left ? `${left} still to tell` : 'Everybody was told') : 'Loading'}>{s.branding.deliveryCode ? 'On their page they follow the delivery and find their code for the rider. Send it only to the receiver, never to the rider.' : 'On their page they follow the delivery and see when it should arrive.'}</Notice></div>
      <Panel pad={false}>
        <DataTable<Receiver> rows={rows} loading={!rows && !error} rowKey={(r) => r.id}
          columns={[
            { key: 'who', header: 'Receiver', cell: (r) => <><span className="font-medium">{r.receiver ?? 'No name'}</span><span className="block text-xs text-muted">{r.phone ?? 'No phone number: pick them in WhatsApp'}</span></> },
            { key: 'number', header: 'Delivery', cell: (r) => <TextLink href={`/shipments/${r.id}`}>{r.number}</TextLink> },
            { key: 'told', header: 'Told', cell: (r) => (
              r.told || now[r.id] ? <span className="flex items-start gap-1.5"><CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-ok" /><span>{r.toldAt ? when(r.toldAt, zone) : now[r.id] ? 'Just now' : 'By Atlas'}<span className="block text-xs text-muted">{r.openedAt ? `Opened ${when(r.openedAt, zone)}` : 'Not opened yet'}</span></span></span> : <span className="text-muted">Not yet</span>
            ) },
            { key: 'do', header: '', align: 'right', cell: (r) => <TellButton shipmentId={r.id} share={r} again={r.told || now[r.id]} onTold={() => setNow((x) => ({ ...x, [r.id]: true }))} /> },
            { key: 'status', header: 'Status', cell: (r) => <Badge status={r.status}>{statusWords(r.status)}</Badge> },
          ]}
          empty={<EmptyState icon={<MessagesSquare />} title="Nobody to tell">Receivers show here once a rider has their delivery for today.</EmptyState>}
        />
      </Panel>
    </div>
  );
}
