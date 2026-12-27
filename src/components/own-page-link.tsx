/** In the office: the link to somebody's own page without a sign-in (a client's, a rider's), to send, renew or close. */
'use client';
import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Confirm, Dialog, Input, Notice, Panel, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { isHidden } from '@/lib/format';
import { useSave } from '@/lib/records';

/** `path` gives the address (POST), another one (POST /renew) and, with `closes`, shuts it (DELETE). */
export function OwnPageLink({ path, name, phone, about, sees, message, closes, children, onNew }: { path: string; name: string; phone: string | null; /** What it is for. */ about: string; /** What whoever has the link gets to see. */ sees: string; message: string; closes?: boolean; children?: React.ReactNode; /** Another address was made. */ onNew?: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState<'renew' | 'close' | null>(null);
  const post = async (at: string) => setUrl((await api<{ url: string }>(at, { method: 'POST' })).url);
  const shut = () => { setUrl(''); setCopied(false); };
  const sure = () => run(async () => {
    if (asking === 'renew') { await post(`${path}/renew`); setCopied(false); toast('New link made. The old one no longer works.'); onNew?.(); }
    else { await api(path, { method: 'DELETE' }); shut(); toast('Their page is closed.'); }
    setAsking(null);
  });
  return (
    <Panel title="Their own page" action={<Button size="sm" variant="secondary" busy={busy && !url} icon={<Share2 className="h-3.5 w-3.5" />} onClick={() => run(() => post(path))}>Get the link</Button>}>
      {error && !url && <div className="mb-3"><Notice>{error}</Notice></div>}
      <p className="text-sm text-muted">{about}</p>
      {children}
      <Dialog open={!!url && !asking} onClose={shut} title={`Page of ${name}`} footer={<>{closes && <Button variant="ghost" onClick={() => setAsking('close')}>Cut them off</Button>}<Button variant="ghost" onClick={() => setAsking('renew')}>New link</Button><Button variant="secondary" onClick={shut}>Done</Button></>}>
        <p className="text-sm text-muted">Send it only to {name}: whoever has the link sees {sees}.</p>
        <div className="mt-4 flex items-end gap-2">
          <div className="min-w-0 flex-1"><Input label="Link" readOnly value={url} onFocus={(e) => e.target.select()} /></div>
          <Button variant="secondary" icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => null)}>{copied ? 'Copied' : 'Copy'}</Button>
        </div>
        <div className="mt-4"><Button icon={<MessageCircle className="h-4 w-4" />} onClick={() => window.open(`https://wa.me/${(isHidden(phone) ? '' : (phone ?? '')).replace(/\D/g, '')}?text=${encodeURIComponent(`${message} ${url}`)}`, '_blank', 'noopener')}>Send from my WhatsApp</Button></div>
      </Dialog>
      <Confirm open={!!asking} onClose={() => setAsking(null)} onConfirm={sure} busy={busy} danger title={asking === 'renew' ? 'Make a new link?' : `Cut ${name} off?`} confirmLabel={asking === 'renew' ? 'New link' : 'Cut them off'}>
        {asking === 'renew' ? 'The links they have now stop working at once. Send them the new one.' : `Their links stop working at once${closes ? ' and they are signed out. Messages about deliveries still go to them' : ''}. “Get the link” lets them in again.`}
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </Panel>
  );
}
