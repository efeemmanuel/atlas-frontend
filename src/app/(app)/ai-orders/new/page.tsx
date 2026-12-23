/** Paste a customer's message, or upload a screenshot of it. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FilePicker, FormPage, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';

export default function NewAiOrderRoute() {
  const router = useRouter();
  return <ReadMessage key={router.bfcacheId} />;
}

function ReadMessage() {
  const router = useRouter();
  const { busy, error, setError, run } = useSave();
  const [message, setMessage] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const read = () => {
    if (!message.trim() && !image) return setError('Paste the message or choose a screenshot.');
    run(async () => {
      const body = new FormData();
      if (message.trim()) body.append('text', message.trim());
      if (image) body.append('image', image);
      const c = await api<{ id: string }>('/order-captures', { method: 'POST', body });
      router.replace(`/ai-orders/${c.id}`);
    });
  };
  return (
    <FormPage back={{ href: '/ai-orders', label: 'AI orders' }} title="Read a message" submitLabel="Read it" onClose={() => router.replace('/ai-orders')} onSubmit={read} busy={busy} error={error} dirty={!!message || !!image}>
      <p className="text-sm text-muted">The message goes to your business&apos;s AI provider. Your customers and products are matched here in Atlas and are not sent.</p>
      <Textarea label="Message" rows={8} maxLength={5000} placeholder={'Good morning, please send 20 cartons of noodles and 5 bags of rice to our Ikeja shop on Friday.'} value={message} onChange={(e) => setMessage(e.target.value)} />
      <FilePicker label="Or a screenshot" accept="image/jpeg,image/png,image/webp" help="JPG, PNG or WEBP, up to 5 MB" file={image} onChange={setImage} />
      {busy && <p role="status" className="text-sm text-muted">Reading the message. This can take a little while.</p>}
    </FormPage>
  );
}
