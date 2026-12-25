/** Bringing an invoice, a reminder or a receipt to the customer: by Atlas (email, SMS, WhatsApp) or from one's own WhatsApp. */
'use client';
import { Copy, MessageCircle, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { whatsapp } from '@/components/shipments/where-it-is';
import { Button, Checkbox, Dialog, Input, Notice, Segmented, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { byWay, FullSalesInvoice, SendResult, SendWay, SendWhat, WAYS, WHATS } from './types';

interface Share { url: string; text: string; phone: string | null; ways: { by: SendWay; problem: string | null }[] }

/** The customer's page, the words to send, and which ways work today. Null `what` asks nothing. */
export function useShare(id: string, what: SendWhat | null) {
  const [got, setGot] = useState<{ what: SendWhat; share?: Share; error?: string }>();
  useEffect(() => {
    if (!what) return;
    let current = true;
    api<Share>(`/invoices/${id}/share`, { method: 'POST', body: { what } }).then((share) => current && setGot({ what, share }), (e: Error) => current && setGot({ what, error: e.message }));
    return () => { current = false; };
  }, [id, what]);
  return got?.what === what ? got : undefined;
}

export const said = (r: SendResult[]) => r.map((x) => (x.sent ? `Sent by ${byWay(x.by)}.` : `${WAYS[x.by]} didn't go: ${x.problem}`)).join(' ');

export function SendDialog({ invoice: i, onClose, onSent }: { invoice: FullSalesInvoice; onClose: () => void; onSent: (i: FullSalesInvoice) => void }) {
  const toast = useToast();
  const paid = i.status === 'paid';
  const [what, setWhat] = useState<SendWhat>(paid ? 'receipt' : i.sent.length ? 'reminder' : 'invoice');
  const [off, setOff] = useState<SendWay[]>([]);
  const got = useShare(i.id, what), share = got?.share;
  const { busy, error, run } = useSave();
  const by = (share?.ways ?? []).filter((w) => !w.problem && !off.includes(w.by)).map((w) => w.by);
  const send = () => run(async () => {
    const r = await api<{ results: SendResult[]; invoice: FullSalesInvoice }>(`/invoices/${i.id}/send`, { method: 'POST', body: { what, by } });
    const all = r.results.every((x) => x.sent);
    toast(said(r.results), all ? undefined : 'bad');
    if (r.results.some((x) => x.sent)) onSent(r.invoice);
  });
  const copy = () => navigator.clipboard.writeText(share!.url).then(() => toast('Link copied.'), () => toast('Select the link and copy it.', 'bad'));
  const noAccount = !paid && !i.seller.accountNumber;
  return (
    <Dialog open onClose={onClose} title={`${what === 'receipt' ? 'Send a receipt' : `Send ${i.number}`} to ${i.customer}`} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Close</Button>
        <Button icon={<Send className="h-4 w-4" />} busy={busy} disabled={!by.length} onClick={send}>{WHATS[what].send}</Button>
      </>
    }>
      {!paid && (i.sent.length > 0 || i.overdue) && <Segmented label="What to send" value={what} onChange={setWhat} items={[{ value: 'reminder', label: 'A reminder' }, { value: 'invoice', label: 'The invoice again' }]} />}
      {noAccount && <Notice tone="warn">Your bank account isn&apos;t filled in yet, so they won&apos;t know where to pay. Add it under Settings, Invoices.</Notice>}
      {(error || got?.error) && <Notice>{error || got?.error}</Notice>}
      {!share ? !got?.error && <Skeleton className="h-40 w-full" /> : (
        <>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium text-fg">Atlas sends it by</legend>
            {share.ways.map((w) => <Checkbox key={w.by} label={WAYS[w.by]} help={w.problem ?? undefined} disabled={!!w.problem} checked={!w.problem && !off.includes(w.by)} onChange={(e) => setOff(e.target.checked ? off.filter((x) => x !== w.by) : [...off, w.by])} />)}
          </fieldset>
          <div className="space-y-3 border-t border-line pt-4">
            <p className="text-sm font-medium text-fg">Or send it yourself</p>
            <Button variant="secondary" icon={<MessageCircle className="h-4 w-4" />} onClick={() => whatsapp(share.phone, share.text)}>Send from my WhatsApp</Button>
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1"><Input label="Link for the customer" readOnly value={share.url} onFocus={(e) => e.target.select()} /></div>
              <Button variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={copy}>Copy</Button>
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}
