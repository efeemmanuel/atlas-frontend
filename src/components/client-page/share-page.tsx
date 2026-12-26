/** On a client in the office: the link to the client's own page, to send, renew or close. */
'use client';
import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Confirm, Dialog, Input, Notice, Panel, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { isHidden } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

export function ClientPageLink({ id, name, phone }: { id: string; name: string; phone: string | null }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState<'renew' | 'close' | null>(null);
  // The page shows prices and phone numbers, so only somebody who may see them hands it out.
  if (!['shipments.manage', 'private.prices', 'private.customers'].every((p) => s.can(p))) return null;
  const get = () => run(async () => setUrl((await api<{ url: string }>(`/client-pages/${id}`, { method: 'POST' })).url));
  const shut = () => { setUrl(''); setCopied(false); };
  const sure = () => run(async () => {
    if (asking === 'renew') { setUrl((await api<{ url: string }>(`/client-pages/${id}/renew`, { method: 'POST' })).url); setCopied(false); toast('New link made. The old one no longer works.'); }
    else { await api(`/client-pages/${id}`, { method: 'DELETE' }); shut(); toast('The page is closed.'); }
    setAsking(null);
  });
  const words = `Send us your deliveries, follow them and see your bills here: ${url}`;
  return (
    <Panel title="Their own page" action={<Button size="sm" variant="secondary" busy={busy && !url} icon={<Share2 className="h-3.5 w-3.5" />} onClick={get}>Get the link</Button>}>
      {error && !url && <div className="mb-3"><Notice>{error}</Notice></div>}
      <p className="text-sm text-muted">{name} sends deliveries, follows them and sees what they owe, without signing in.</p>
      <Dialog open={!!url && !asking} onClose={shut} title={`Page of ${name}`} footer={<><Button variant="ghost" onClick={() => setAsking('close')}>Close the page</Button><Button variant="ghost" onClick={() => setAsking('renew')}>New link</Button><Button variant="secondary" onClick={shut}>Done</Button></>}>
        <p className="text-sm text-muted">Send it only to {name}: whoever has the link sees their deliveries and money.</p>
        <div className="mt-4 flex items-end gap-2">
          <div className="min-w-0 flex-1"><Input label="Link" readOnly value={url} onFocus={(e) => e.target.select()} /></div>
          <Button variant="secondary" icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => null)}>{copied ? 'Copied' : 'Copy'}</Button>
        </div>
        <div className="mt-4"><Button icon={<MessageCircle className="h-4 w-4" />} onClick={() => window.open(`https://wa.me/${(isHidden(phone) ? '' : (phone ?? '')).replace(/\D/g, '')}?text=${encodeURIComponent(words)}`, '_blank', 'noopener')}>Send from my WhatsApp</Button></div>
      </Dialog>
      <Confirm open={!!asking} onClose={() => setAsking(null)} onConfirm={sure} busy={busy} danger title={asking === 'renew' ? 'Make a new link?' : 'Close the page?'} confirmLabel={asking === 'renew' ? 'New link' : 'Close the page'}>
        {asking === 'renew' ? 'The link they have now stops working at once. Send them the new one.' : `The link stops working at once. You can give ${name} a new one later.`}
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </Panel>
  );
}
