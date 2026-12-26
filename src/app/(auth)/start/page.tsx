/** Start free: a company signs up by itself. What they type, then the code from their email, then they are in. */
'use client';
import { ArrowLeft, Building2, Lock, Mail, Phone, UserRound } from 'lucide-react';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { ConsentText, ConsentWords } from '@/components/consent/consent-box';
import { useGet } from '@/components/platform/types';
import { Button, Checkbox, Dialog, Input, Notice, Skeleton } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useSave } from '@/lib/records';

interface Page { open: boolean; trialDays: number; terms: ConsentWords | null }
interface Sent { id: string; email: string; minutes: number; againIn: number }
/** Kept for this tab: a phone may load the page again when somebody comes back from their email. */
const KEEP = 'atlas-sign-up';
const EMPTY = { businessName: '', fullName: '', email: '', phone: '', password: '' };

const SignInLink = () => <p className="text-sm text-muted">Already on Atlas? <Link href="/login" className="font-medium text-brand hover:underline">Sign in</Link></p>;

export default function StartPage() {
  const page = useGet<Page>('/sign-up');
  const [sent, setSent] = useState<Sent | null>();
  const [f, setF] = useState(EMPTY);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => { try { setSent(JSON.parse(sessionStorage.getItem(KEEP) ?? 'null')); } catch { setSent(null); } });
    return () => clearTimeout(t);
  }, []);
  const keep = (s: Sent | null) => {
    if (s) sessionStorage.setItem(KEEP, JSON.stringify(s)); else sessionStorage.removeItem(KEEP);
    setSent(s);
  };

  if (waiting) return (
    <AuthFrame title="We have it" subtitle="Your email is confirmed.">
      <Notice tone="ok">Somebody from Atlas looks at every new company first. We email you as soon as you can sign in.</Notice>
      <SignInLink />
    </AuthFrame>
  );
  if (sent) return <Code sent={sent} onSent={keep} onWaiting={() => { keep(null); setWaiting(true); }} />;
  const p = page.data;
  return (
    <AuthFrame title="Start free" subtitle={p?.open ? `${p.trialDays ? `${p.trialDays} days free. ` : ''}No card needed.` : undefined}>
      {page.error ? <Notice>{page.error}</Notice> : !p || sent === undefined ? <Skeleton className="h-80 w-full" />
        : p.open ? <Details page={p} f={f} setF={setF} onSent={keep} reload={page.reload} />
        : <Notice tone="info">Companies can&apos;t sign up by themselves right now. Contact Atlas to join.</Notice>}
      <SignInLink />
    </AuthFrame>
  );
}

function Details({ page: { terms }, f, setF, onSent, reload }: { page: Page; f: typeof EMPTY; setF: (f: typeof EMPTY) => void; onSent: (s: Sent) => void; reload: () => void }) {
  const { busy, error, run } = useSave();
  const [agreed, setAgreed] = useState(false);
  const [reading, setReading] = useState(false);
  const bind = (key: keyof typeof EMPTY) => ({ value: f[key], onChange: (e: { target: { value: string } }) => setF({ ...f, [key]: e.target.value }) });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      try {
        onSent(await api<Sent>('/sign-up', { method: 'POST', body: { ...f, phone: f.phone.trim() || undefined, ...(terms && { termsVersion: terms.version }) } }));
      } catch (err) {
        if (err instanceof ApiError && err.code === 'CONSENT_CHANGED') { setAgreed(false); reload(); }
        throw err;
      }
    });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Notice>{error}</Notice>}
      <Input label="Business name" autoComplete="organization" required minLength={2} maxLength={150} autoFocus icon={<Building2 />} {...bind('businessName')} />
      <Input label="Your name" autoComplete="name" required minLength={2} maxLength={150} icon={<UserRound />} {...bind('fullName')} />
      <Input label="Email" type="email" autoComplete="email" required maxLength={254} icon={<Mail />} placeholder="you@company.com" help="We send a code to it." {...bind('email')} />
      <Input label="Phone (if you like)" type="tel" autoComplete="tel" maxLength={30} icon={<Phone />} placeholder="0803 123 4567" {...bind('phone')} />
      <Input label="Password" type="password" autoComplete="new-password" required icon={<Lock />} help="At least 10 characters, with a letter and a number." {...bind('password')} />
      {terms && (
        <div className="flex items-start justify-between gap-3">
          <Checkbox label={`I have read and agree to "${terms.title}"`} checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <button type="button" onClick={() => setReading(true)} className="shrink-0 rounded text-sm font-medium text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand">Read it</button>
        </div>
      )}
      <Button type="submit" busy={busy} disabled={!!terms && !agreed} size="lg" className="w-full">Continue</Button>
      {terms && reading && <Dialog open title={terms.title} onClose={() => setReading(false)} width="max-w-xl"><ConsentText words={terms} /></Dialog>}
    </form>
  );
}

function Code({ sent, onSent, onWaiting }: { sent: Sent; onSent: (s: Sent | null) => void; onWaiting: () => void }) {
  const { busy, error, setError, run } = useSave();
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(sent.againIn);
  const [again, setAgain] = useState('');
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const confirm = (typed: string) => run(async () => {
    setAgain('');
    try {
      const r = await api<{ waiting: boolean }>('/session/sign-up', { method: 'POST', body: { id: sent.id, code: typed } });
      if (r.waiting) return onWaiting();
      sessionStorage.removeItem(KEEP);
      window.location.href = '/home';
      await new Promise(() => {}); // stays busy until the next page is there
    } catch (e) {
      setCode('');
      if (e instanceof ApiError && e.code === 'SIGN_UP_GONE') setOver(true);
      throw e;
    }
  });
  const type = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && digits !== code && !busy) confirm(digits);
  };
  const resend = () => run(async () => {
    const s = await api<Sent>(`/sign-up/${sent.id}/again`, { method: 'POST' });
    onSent(s);
    setLeft(s.againIn);
    setAgain('A new code is on its way. The old one no longer works.');
  });

  return (
    <AuthFrame title="Check your email" subtitle={`We sent a 6-digit code to ${sent.email}.`}>
      <form onSubmit={(e) => { e.preventDefault(); if (code.length === 6) confirm(code); }} className="space-y-4">
        {error && <Notice>{error}</Notice>}
        {again && !error && <Notice tone="ok">{again}</Notice>}
        {!over && (
          <>
            <Input label="Code" value={code} onChange={(e) => type(e.target.value)} inputMode="numeric" autoComplete="one-time-code" required autoFocus placeholder="123456" help={`It works for ${sent.minutes} minutes. Look in your spam folder too.`} />
            <Button type="submit" busy={busy} disabled={code.length < 6} size="lg" className="w-full">Confirm and go in</Button>
            <Button variant="ghost" className="w-full" disabled={left > 0 || busy} onClick={resend}>{left > 0 ? `Send another code in ${left} s` : 'Send another code'}</Button>
          </>
        )}
      </form>
      <button type="button" onClick={() => { setError(''); onSent(null); }} className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand"><ArrowLeft className="h-4 w-4" /> {over ? 'Start again' : 'Change what you typed'}</button>
    </AuthFrame>
  );
}
