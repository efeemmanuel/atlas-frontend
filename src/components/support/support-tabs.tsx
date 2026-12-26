/** Support in three parts: how to do something, what people often ask, and what this business asked Atlas. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ReactNode, useState } from 'react';
import { Button, Checkbox, FormDialog, Input, PageHeader, Select, Tabs, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { Kind, KINDS, SupportFull } from './types';

const TABS = { guides: '/support', questions: '/support/questions', requests: '/support/requests' };

export function SupportHead({ at, subtitle }: { at: keyof typeof TABS; subtitle: string }) {
  const router = useRouter();
  return (
    <>
      <PageHeader title="Support" subtitle={subtitle} actions={<ContactAtlas icon={<Plus className="h-4 w-4" />} />} />
      <div className="mb-5"><Tabs value={at} onChange={(to) => router.push(TABS[to])} items={[{ value: 'guides', label: 'Guides' }, { value: 'questions', label: 'Questions' }, { value: 'requests', label: 'My requests' }]} /></div>
    </>
  );
}

/** The button and the form to write to Atlas. `about`: what they were reading, so the subject is filled in. */
export function ContactAtlas({ about, variant, size, icon, label = 'Contact Atlas' }: { about?: string; variant?: 'primary' | 'secondary' | 'ghost'; size?: 'sm' | 'md'; icon?: ReactNode; label?: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} icon={icon} onClick={() => setAsking(true)}>{label}</Button>
      {asking && <AskDialog about={about} onClose={() => setAsking(false)} />}
    </>
  );
}

function AskDialog({ about, onClose }: { about?: string; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [f, setF] = useState({ kind: (about ? 'question' : 'problem') as Kind, subject: about?.slice(0, 150) ?? '', message: '', urgent: false });
  const send = () =>
    run(async () => {
      const r = await api<SupportFull>('/support', { method: 'POST', body: f });
      toast(`Sent to Atlas as ${r.number}.`);
      onClose();
      router.push(`/support/${r.id}`);
    });
  return (
    <FormDialog title="Contact Atlas" submitLabel="Send" onClose={onClose} onSubmit={send} busy={busy} error={error}>
      <Select label="What is it about?" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Kind })}>
        {Object.entries(KINDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </Select>
      <Input label="Subject" required minLength={3} maxLength={150} placeholder="A delivery page is empty" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />
      <Textarea label="Message" required rows={5} maxLength={5000} help="Say what you did and what happened. Never send a password." value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
      <Checkbox label="Urgent" help="Work has stopped because of this" checked={f.urgent} onChange={(e) => setF({ ...f, urgent: e.target.checked })} />
    </FormDialog>
  );
}
