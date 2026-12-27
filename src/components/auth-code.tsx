/** The second step at sign-in: the code from the email, or from the authenticator app. */
'use client';
import { FormEvent, useEffect, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { Button, Checkbox, CodeInput, Notice } from '@/components/ui';
import { ApiError } from '@/lib/api';

export interface CodeAsked { app: boolean; message: string }
/** What a sign-in answered, when a code is what it waits for. */
export const codeAsked = (e: unknown): CodeAsked | null =>
  e instanceof ApiError && (e.code === 'CODE_BY_EMAIL' || e.code === 'CODE_FROM_APP') ? { app: e.code === 'CODE_FROM_APP', message: e.message } : null;

/** The API sends one email a minute. */
const WAIT = 60;

export function AuthCode({ asked, busy, error, clear, onCode, onAgain, onBack }: { asked: CodeAsked; busy: boolean; error: string; clear: () => void; onCode: (code: string, remember: boolean) => Promise<void>; onAgain: () => Promise<void>; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [remember, setRemember] = useState(true);
  const [left, setLeft] = useState(WAIT);
  const [again, setAgain] = useState(false);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const send = (typed: string) => {
    if (busy || typed.length < 6) return;
    setAgain(false);
    void onCode(typed, remember).then(() => setCode('')); // it only comes back when the code was wrong
  };
  const resend = async () => {
    setCode('');
    await onAgain();
    setLeft(WAIT);
    setAgain(true);
  };
  return (
    <AuthFrame title={asked.app ? 'Enter your code' : 'Check your email'} subtitle={asked.message}>
      <form noValidate className="space-y-5" onSubmit={(e: FormEvent) => { e.preventDefault(); send(code); }}>
        {again && !error && !busy && <Notice tone="ok">A new code is on its way. The old one no longer works.</Notice>}
        <CodeInput label="Code" length={6} autoFocus value={code} error={error || undefined} onChange={(v) => { setCode(v); clear(); }} onFull={send} help={asked.app ? undefined : 'It works for 10 minutes. Never tell it to anybody.'} />
        <Checkbox label="Remember this phone or computer for 30 days" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        <Button type="submit" busy={busy} disabled={code.length < 6} size="lg" className="w-full">Sign in</Button>
        {asked.app
          ? <p className="text-sm text-muted">Lost the phone with the app? The owner of your business can switch you back to codes by email.</p>
          : <Button variant="ghost" className="w-full" disabled={left > 0 || busy} onClick={() => void resend()}>{left > 0 ? `Send another code in ${left} s` : 'Send another code'}</Button>}
        <Button variant="ghost" className="w-full" onClick={onBack}>Use another account</Button>
      </form>
    </AuthFrame>
  );
}
