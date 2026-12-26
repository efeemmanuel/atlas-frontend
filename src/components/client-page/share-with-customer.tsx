/** The client passes a delivery on to their own customer: a page that shows only this one, and the words with the code. One tap opens their WhatsApp. */
'use client';
import { Copy, MessageCircle, Share2 } from 'lucide-react';
import { useState } from 'react';
import { type ButtonProps, Button, Dialog, LinkButton, Notice, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';

export function ShareWithCustomer({ token, id, name, size, className, onOpen }: { token: string; id: string; name: string | null; size?: ButtonProps['size']; className?: string; onOpen?: () => void }) {
  const toast = useToast();
  const { error, run } = useSave();
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState('');
  const [phone, setPhone] = useState<string | null>(null);
  const start = () => {
    setOpen(true);
    onOpen?.();
    void run(async () => { const r = await api<{ words: string; phone: string | null }>(`/client-page/${token}/deliveries/${id}/share`, { method: 'POST' }); setWords(r.words); setPhone(r.phone); });
  };
  const copy = () => navigator.clipboard?.writeText(words).then(() => toast('Copied.'), () => toast('Copy it by hand from the box.', 'bad'));
  return (
    <>
      <Button size={size} variant="secondary" className={className} icon={<Share2 aria-hidden className="h-4 w-4" />} aria-label={`Share the delivery to ${name ?? 'your customer'}`} onClick={start}>Share with my customer</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Send this to ${name ?? 'your customer'}`} footer={<Button variant="secondary" onClick={() => setOpen(false)}>Done</Button>}>
        {error ? <Notice>{error}</Notice> : !words ? <Skeleton className="h-28 w-full" /> : (
          <div className="space-y-4">
            <Textarea label="Message" rows={6} maxLength={700} value={words} onChange={(e) => setWords(e.target.value)} help="The page in it shows only this delivery, and says when it arrived. Your other deliveries and prices stay out." />
            <div className="flex flex-wrap gap-2">
              <LinkButton variant="primary" href={`https://wa.me/${(phone ?? '').replace(/\D/g, '')}?text=${encodeURIComponent(words)}`} target="_blank" rel="noopener noreferrer" icon={<MessageCircle aria-hidden className="h-4 w-4" />}>Send on WhatsApp</LinkButton>
              <Button variant="secondary" icon={<Copy aria-hidden className="h-4 w-4" />} onClick={copy}>Copy</Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
