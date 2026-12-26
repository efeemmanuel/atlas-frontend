/** A client opens their page again: the phone number the business has for them, then a code by email or SMS. No password. */
'use client';
import { useState } from 'react';
import { useLive } from '@/components/command/data';
import { Button, EmptyState, Input, Notice, Panel, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { BusinessHeader } from './business-header';
import type { ClientBusiness, ClientPageAnswer } from './types';

export function ClientSignIn({ token, business: b, why, onDone, onCancel }: { token: string; business: ClientBusiness; why: string; onDone: () => void; onCancel?: () => void }) {
  const { busy, error, setError, run } = useSave();
  const [phone, setPhone] = useState('');
  const [asked, setAsked] = useState(false);
  const [code, setCode] = useState('');
  const ask = () => run(async () => { await api(`/client-page/${token}/code`, { method: 'POST', body: { phone } }); setAsked(true); setCode(''); });
  const enter = () => run(async () => { await api('/client-session', { method: 'POST', body: { token, code } }); onDone(); });
  return (
    <div className="mx-auto max-w-md space-y-4">
      <BusinessHeader business={b}>Your deliveries</BusinessHeader>
      <Panel title={asked ? 'Enter the code' : 'Is it you?'}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) void (asked ? enter() : ask()); }}>
          <p className="text-sm text-muted">{asked ? `If ${phone} is the number ${b.name} has for you, a code is on its way by email or SMS. It works for 10 minutes.` : why}</p>
          {asked
            ? <Input key="code" label="Code" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" title="6 digits" maxLength={6} placeholder="6 digits" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setError(''); }} />
            : <Input key="phone" label="Your phone number" type="tel" required autoComplete="tel" maxLength={25} placeholder="0803 123 4567" value={phone} onChange={(e) => { setPhone(e.target.value); setError(''); }} />}
          {error && <Notice>{error}</Notice>}
          <Button type="submit" size="lg" className="w-full" busy={busy}>{asked ? 'Open my deliveries' : 'Send me a code'}</Button>
          {asked && <Button variant="ghost" className="w-full" disabled={busy} onClick={() => { setAsked(false); setError(''); }}>No code? Try again</Button>}
          {!asked && onCancel && <Button variant="ghost" className="w-full" onClick={onCancel}>Not now</Button>}
        </form>
      </Panel>
      <p className="text-center text-sm text-muted">Nothing came? Ask {b.name} for a fresh link{b.phone && <>: <a href={`tel:${b.phone}`} className="font-medium text-fg hover:underline">{b.phone}</a></>}.</p>
    </div>
  );
}

/** A page under theirs that would not open: they sign in, or read why not. */
export function ClientGate({ token, why, onDone }: { token: string; why: string; onDone: () => void }) {
  const { data, error } = useLive<ClientPageAnswer>(`/client-page/${token}`, 600);
  if (!data) return <Panel>{error ? <EmptyState title="Can't show this page">{error}</EmptyState> : <Skeleton className="h-64 w-full" />}</Panel>;
  if ('signIn' in data) return <ClientSignIn token={token} business={data.business} why="This link was open for 48 hours. Enter your phone number to open it again." onDone={onDone} />;
  return <Panel><EmptyState title="Can't show this delivery">{why}</EmptyState></Panel>;
}
