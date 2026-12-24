/** After a customer's number is changed: which number delivery codes go to, and an owner's word that the new one is right. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Button, Confirm, Notice, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Change { id: string; oldPhone: string; newPhone: string; by: string | null; at: string; trustedFrom: string; waiting: boolean; canConfirm: boolean }

export function PhoneChanges({ partnerId, name }: { partnerId: string; name: string }) {
  const s = useSession();
  const toast = useToast();
  const { data, set } = useGet<{ rule: boolean; data: Change[] }>(`/partners/${partnerId}/phone-changes`);
  const { busy, error, setError, run } = useSave();
  const [asking, setAsking] = useState<Change | null>(null);
  const waiting = data?.rule ? data.data.filter((c) => c.waiting) : [];
  const confirm = () => run(async () => {
    set(await api(`/partners/${partnerId}/phone-changes/${asking!.id}/confirm`, { method: 'POST' }));
    toast('Delivery codes go to the new number now.');
    setAsking(null);
  });
  return (
    <>
      {waiting.map((c) => (
        <Notice key={c.id} tone="warn" title="A phone number was changed">
          <p>{c.by ?? 'Somebody from Atlas'} changed {c.oldPhone} to {c.newPhone} on {when(c.at, s.branding.timezone)}. Delivery codes go to the old number until {when(c.trustedFrom, s.branding.timezone)}.</p>
          {c.canConfirm && <div className="mt-3"><Button size="sm" onClick={() => { setError(''); setAsking(c); }}>The new number is right</Button></div>}
        </Notice>
      ))}
      <Confirm open={!!asking} onClose={() => setAsking(null)} onConfirm={confirm} busy={busy} title={`Is ${asking?.newPhone} really ${name}'s?`} confirmLabel="Yes, use it now">
        {error && <Notice>{error}</Notice>}
        Call the customer on a number you trust first. Delivery codes go to the new number straight away.
      </Confirm>
    </>
  );
}
