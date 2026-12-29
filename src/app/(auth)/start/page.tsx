/** Start free: a company signs up by itself in four short steps: what they deliver, the business, the person, then the code from their email. */
'use client';
import { FormEvent, useEffect, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { NewPassword } from '@/components/new-password';
import { ConsentText, ConsentWords } from '@/components/consent/consent-box';
import { useGet } from '@/components/platform/types';
import { Button, Checkbox, CodeInput, ChoiceCard, Dialog, Input, Notice, Skeleton, TextLink } from '@/components/ui';
import { Kind, KINDS } from '@/components/kinds';
import { api, ApiError } from '@/lib/api';
import { emailProblem, newPasswordProblem } from '@/lib/checks';
import { useSave } from '@/lib/records';

interface Page { open: boolean; trialDays: number; terms: ConsentWords | null }
interface Sent { id: string; email: string; minutes: number; againIn: number }
/** Kept for this tab: a phone may load the page again when somebody comes back from their email. */
const KEEP = 'atlas-sign-up';
const STEPS = 4;
const EMPTY = { delivers: '' as Kind | '', businessName: '', fullName: '', email: '', phone: '', password: '' };

type Details = typeof EMPTY;
type Wrong = Partial<Record<keyof Details, string>>;

const SignIn = () => <>Already on Atlas? <TextLink href="/login">Sign in</TextLink></>;

export default function StartPage() {
  const page = useGet<Page>('/sign-up');
  const [sent, setSent] = useState<Sent | null>();
  const [f, setF] = useState(EMPTY);
  const [step, setStep] = useState(1), [back, setBack] = useState(false);
  const go = (to: number) => { setBack(to < step); setStep(to); };
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => { try { setSent(JSON.parse(sessionStorage.getItem(KEEP) ?? 'null')); } catch { setSent(null); } });
    return () => clearTimeout(t);
  }, []);
  const keep = (s: Sent | null) => {
    if (s) sessionStorage.setItem(KEEP, JSON.stringify(s)); else sessionStorage.removeItem(KEEP);
    setSent(s);
  };

  if (waiting) return <AuthFrame atlas title="Thank you" subtitle="We look at every new company first. You get an email as soon as you can sign in.">{null}</AuthFrame>;
  if (sent) return <Code sent={sent} onSent={keep} onWaiting={() => { keep(null); setWaiting(true); }} />;
  const p = page.data;
  if (page.error) return <AuthFrame atlas title="Start free" subtitle={<SignIn />}><Notice>{page.error}</Notice></AuthFrame>;
  if (!p || sent === undefined) return <AuthFrame atlas title="Start free" subtitle={<SignIn />}><Skeleton className="h-64 w-full" /></AuthFrame>;
  if (!p.open) return <AuthFrame atlas title="Contact Atlas to join" subtitle="New companies can't sign up here right now."><p className="text-sm text-muted"><SignIn /></p></AuthFrame>;
  // One frame for all of them, so only the form slides and the drawings go on.
  const [title, subtitle] = [
    ['What do you deliver?', `${p.trialDays ? `Free for ${p.trialDays} days. ` : ''}No card needed.`], ['Your business', 'You can change this later.'], ['About you', 'You sign in with this email and password.'],
  ][step - 1];
  return (
    <AuthFrame atlas step={{ at: step, of: STEPS, back }} title={title} subtitle={subtitle}>
      {step === 1 && <WhatFor value={f.delivers} onPick={(delivers) => { setF({ ...f, delivers }); go(2); }} />}
      {step === 2 && <Business f={f} setF={setF} onBack={() => go(1)} onNext={() => go(3)} />}
      {step === 3 && <You terms={p.terms} f={f} setF={setF} onBack={() => go(2)} onSent={keep} reload={page.reload} />}
    </AuthFrame>
  );
}

function WhatFor({ value, onPick }: { value: Kind | ''; onPick: (k: Kind) => void }) {
  return (
    <>
      <div className="space-y-3">{KINDS.map((k) => <ChoiceCard key={k.value} icon={<k.icon className="h-6 w-6" />} title={k.title} chosen={value === k.value} onClick={() => onPick(k.value)}>{k.about}</ChoiceCard>)}</div>
      <p className="text-center text-sm text-muted"><SignIn /></p>
    </>
  );
}

/** What was typed in each field, and what is wrong with it. */
function useFields(f: Details, setF: (f: Details) => void) {
  const [wrong, setWrong] = useState<Wrong>({});
  const change = (key: keyof Details, v: string) => { setF({ ...f, [key]: v }); setWrong({ ...wrong, [key]: undefined }); };
  return {
    wrong, change,
    bind: (key: keyof Details) => ({ big: true, value: f[key], error: wrong[key], onChange: (e: { target: { value: string } }) => change(key, e.target.value) }),
    check: (w: Wrong) => { setWrong(w); return !Object.values(w).some(Boolean); },
  };
}

function Business({ f, setF, onBack, onNext }: { f: Details; setF: (f: Details) => void; onBack: () => void; onNext: () => void }) {
  const { bind, check } = useFields(f, setF);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const phone = f.phone.replace(/\D/g, '');
    if (check({ businessName: f.businessName.trim().length < 2 ? 'Type the name of your business.' : undefined, phone: f.phone.trim() && phone.length < 7 ? 'This number is too short.' : undefined })) onNext();
  };
  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <Input label="Business name" name="business" autoComplete="organization" maxLength={150} autoFocus {...bind('businessName')} />
      <Input label="Phone (you can leave it out)" name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="0803 123 4567" {...bind('phone')} />
      <Button type="submit" size="lg" className="w-full">Continue</Button>
        <Button variant="ghost" className="w-full" onClick={onBack}>Back</Button>
    </form>
  );
}

function You({ terms, f, setF, onBack, onSent, reload }: { terms: ConsentWords | null; f: Details; setF: (f: Details) => void; onBack: () => void; onSent: (s: Sent) => void; reload: () => void }) {
  const { busy, error, run } = useSave();
  const { bind, wrong, change, check } = useFields(f, setF);
  const [agreed, setAgreed] = useState(false);
  const [reading, setReading] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!check({ fullName: f.fullName.trim().length < 2 ? 'Type your name.' : undefined, email: emailProblem(f.email), password: newPasswordProblem(f.password) })) return;
    void run(async () => {
      try {
        onSent(await api<Sent>('/sign-up', { method: 'POST', body: { ...f, email: f.email.trim(), phone: f.phone.trim() || undefined, ...(terms && { termsVersion: terms.version }) } }));
      } catch (err) {
        if (err instanceof ApiError && err.code === 'CONSENT_CHANGED') { setAgreed(false); reload(); }
        throw err;
      }
    });
  };
  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      {error && <Notice>{error}</Notice>}
      <Input label="Your name" name="name" autoComplete="name" maxLength={150} autoFocus {...bind('fullName')} />
      <Input label="Email" name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@company.com" {...bind('email')} />
      <NewPassword label="Password" value={f.password} error={wrong.password} onValue={(v) => change('password', v)} />
      {terms && (
        <div className="flex items-start justify-between gap-3">
          <Checkbox label={`I have read and agree to "${terms.title}"`} checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <button type="button" onClick={() => setReading(true)} className="shrink-0 rounded text-sm font-medium text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand">Read it</button>
        </div>
      )}
      <Button type="submit" busy={busy} disabled={!!terms && !agreed} size="lg" className="w-full">Send my code</Button>
      <Button variant="ghost" className="w-full" onClick={onBack}>Back</Button>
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
  const resend = () => run(async () => {
    const s = await api<Sent>(`/sign-up/${sent.id}/again`, { method: 'POST' });
    onSent(s);
    setLeft(s.againIn);
    setAgain('A new code is on its way. The old one no longer works.');
  });

  return (
    <AuthFrame atlas step={{ at: STEPS, of: STEPS }} title="Check your email" subtitle={`We sent a 6-digit code to ${sent.email}.`}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (code.length === 6) void confirm(code); }} className="space-y-5">
        {again && !error && <Notice tone="ok">{again}</Notice>}
        {over ? <Notice>{error}</Notice> : (
          <>
            <CodeInput label="Code" length={6} autoFocus value={code} error={error || undefined} onChange={(v) => { setCode(v); setError(''); }} onFull={(v) => { if (!busy) void confirm(v); }} help={`It works for ${sent.minutes} minutes. Not there? Look in your spam folder.`} />
            <Button type="submit" busy={busy} disabled={code.length < 6} size="lg" className="w-full">Open Atlas</Button>
            <Button variant="ghost" className="w-full" disabled={left > 0 || busy} onClick={() => void resend()}>{left > 0 ? `Send another code in ${left} s` : 'Send another code'}</Button>
          </>
        )}
      </form>
      <p className="text-center"><button type="button" onClick={() => { setError(''); onSent(null); }} className="rounded text-sm font-medium text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand">{over ? 'Start again' : 'Wrong email? Change it'}</button></p>
    </AuthFrame>
  );
}
