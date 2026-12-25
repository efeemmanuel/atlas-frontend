/** On a shipment for a customer: the page they can follow it on, and what they were told. */
'use client';
import { Check, Copy, MessageCircle, Send, Share2 } from 'lucide-react';
import { useState } from 'react';
import { MessageDialog } from '@/components/command/message-dialog';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Dialog, Input, Notice, Panel, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { isHidden, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

export const CHANNELS = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' };
export const MOMENTS = { ready: 'Are you ready?', on_the_way: 'On the way', where_now: 'Where it is', delayed: 'Running late', nearby: 'Almost there', delivered: 'Delivered', failed: "Couldn't deliver" };
interface Log {
  automatic: boolean;
  channels: (keyof typeof CHANNELS)[];
  /** Where it is, every so many minutes; null when the business has that off. */
  regular: { every: number; on: boolean } | null;
  refused: boolean;
  phone: string | null;
  messages: { id: string; moment: keyof typeof MOMENTS | 'by_hand' | 'written'; channel: keyof typeof CHANNELS; sentTo: string | null; text: string; status: 'sending' | 'sent' | 'failed'; problem: string | null; at: string; sentBy: string | null; /** How often this one went out: only the last is listed. */ times: number | null }[];
}

export function CustomerUpdates({ shipmentId, number, status }: { shipmentId: string; number: string; status: string }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { data: log, set, error: loadError } = useGet<Log>(`/shipments/${shipmentId}/customer-updates`);
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [writing, setWriting] = useState(false);
  const may = s.can('pod.record');
  const reload = async () => set(await api<Log>(`/shipments/${shipmentId}/customer-updates`));
  const share = () => run(async () => setUrl((await api<{ url: string }>(`/shipments/${shipmentId}/tracking-link`, { method: 'POST' })).url));
  const send = () =>
    run(async () => {
      try {
        const r = await api<{ sentTo: string }>(`/shipments/${shipmentId}/customer-updates`, { method: 'POST' });
        toast(`Sent to ${r.sentTo}.`);
      } finally {
        await reload();
      }
    });
  if (loadError) return <Notice>{loadError}</Notice>;
  if (!log) return null;
  const words = `Follow your delivery ${number} from ${s.branding.name} here: ${url}`;
  return (
    <Panel title="Customer updates" action={(may || s.can('messages.send')) && (
      <div className="flex flex-wrap gap-2">
        {s.can('messages.send') && !log.refused && <Button size="sm" variant="secondary" icon={<MessageCircle className="h-3.5 w-3.5" />} onClick={() => setWriting(true)}>Write a message</Button>}
        {may && ['draft', 'assigned', 'ready'].includes(status) && !log.refused && <Button size="sm" variant="secondary" busy={busy} icon={<Send className="h-3.5 w-3.5" />} onClick={send}>Ask if they are ready</Button>}
        {may && ['dispatched', 'in_transit', 'delivered', 'delivery_failed'].includes(status) && !log.refused && <Button size="sm" variant="secondary" busy={busy} icon={<Send className="h-3.5 w-3.5" />} onClick={send}>Send an update</Button>}
        {may && <Button size="sm" variant="secondary" busy={busy} icon={<Share2 className="h-3.5 w-3.5" />} onClick={share}>Share tracking link</Button>}
      </div>
    )}>
      {writing && <MessageDialog start={{ shipmentId, to: 'customer' }} onClose={() => setWriting(false)} onSent={reload} />}
      {error && <div className="mb-3"><Notice>{error}</Notice></div>}
      <p className="text-sm text-muted">{log.refused ? 'This customer chose not to get messages.' : log.automatic ? `Atlas tells the customer by ${log.channels.map((c) => (c === 'email' ? 'email' : CHANNELS[c])).join(' and ')} as things happen.` : 'Automatic messages are off. Turn them on in Settings, Deliveries.'}</p>
      {log.regular && !['delivered', 'returned', 'delivery_failed'].includes(status) && <div className="mt-4"><Switch checked={log.regular.on} disabled={!may || busy} onChange={(on) => run(async () => { set(await api<Log>(`/shipments/${shipmentId}/customer-updates`, { method: 'PUT', body: { on } })); toast(on ? 'They hear where it is again.' : 'They no longer hear where it is.'); })} label={`Tell them where it is every ${log.regular.every} minutes`} help="For this delivery, while it is on the road." /></div>}
      {log.messages.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {log.messages.map((m) => (
            <li key={m.id} className="py-3 text-sm last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-fg">{m.moment === 'by_hand' ? 'Sent by hand' : m.moment === 'written' ? 'Message' : MOMENTS[m.moment]}{!!m.times && m.times > 1 && <span className="font-normal text-muted">, {m.times} times. The last:</span>}</span>
                <Badge tone={m.status === 'sent' ? 'ok' : m.status === 'failed' ? 'bad' : 'neutral'}>{m.status === 'sent' ? 'Sent' : m.status === 'failed' ? 'Not sent' : 'Sending'}</Badge>
              </div>
              <p className="mt-0.5 text-fg">{m.text}</p>
              {m.problem && <p className="mt-0.5 text-bad">{m.problem}</p>}
              <p className="mt-0.5 text-xs text-muted">{[when(m.at, s.branding.timezone), `${CHANNELS[m.channel]}${m.sentTo ? ` to ${m.sentTo}` : ''}`, m.sentBy].filter(Boolean).join(' · ')}</p>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!url} onClose={() => { setUrl(''); setCopied(false); }} title="Tracking link" footer={<Button variant="secondary" onClick={() => { setUrl(''); setCopied(false); }}>Close</Button>}>
        <p className="text-sm text-muted">Anyone with this link sees where the delivery is and when it should arrive. It closes two days after the delivery.</p>
        <div className="mt-4 flex items-end gap-2">
          <div className="min-w-0 flex-1"><Input label="Link" readOnly value={url} onFocus={(e) => e.target.select()} /></div>
          <Button variant="secondary" icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => null)}>{copied ? 'Copied' : 'Copy'}</Button>
        </div>
        <div className="mt-4"><Button icon={<MessageCircle className="h-4 w-4" />} onClick={() => window.open(`https://wa.me/${(isHidden(log.phone) ? '' : (log.phone ?? '')).replace(/\D/g, '')}?text=${encodeURIComponent(words)}`, '_blank', 'noopener')}>Send from my WhatsApp</Button></div>
      </Dialog>
    </Panel>
  );
}
