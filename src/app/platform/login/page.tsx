/** Platform admin sign-in: password, then a code from an authenticator app. The first time, it sets both up. */
'use client';
import { Copy } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { NewPassword, useNewPassword } from '@/components/new-password';
import { Button, CodeInput, Input, Notice, PasswordInput, TextLink } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { emailProblem } from '@/lib/checks';

type At = { step: 'password' } | { step: 'code' } | { step: 'setup'; key: string; link: string };

export default function PlatformLogin() {
  const [at, setAt] = useState<At>({ step: 'password' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState<{ email?: string; password?: string }>({});
  const [digits, setDigits] = useState('');
  const mine = useNewPassword();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const send = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
      setDigits('');
    }
    setBusy(false);
  };
  const who = { email: email.trim(), password };
  const go = async (method: 'POST' | 'PUT', more: object) => {
    await api('/platform-session', { method, body: { ...who, ...more } });
    window.location.href = '/platform';
    await new Promise(() => {}); // stays busy until the next page is there
  };

  const first = (e: FormEvent) => {
    e.preventDefault();
    const w = { email: emailProblem(email), password: password ? undefined : 'Type your password.' };
    setWrong(w);
    if (w.email || w.password) return;
    void send(async () => {
      try {
        const r = await api('/platform-session', { method: 'POST', body: who });
        setAt({ step: 'setup', key: r.setUp.key, link: r.setUp.link });
      } catch (x) {
        if (!(x instanceof ApiError && x.code === 'CODE_REQUIRED')) throw x;
        setAt({ step: 'code' });
      }
    });
  };

  if (at.step === 'password')
    return (
      <AuthFrame atlas title="Atlas team" subtitle="For the people who run Atlas.">
        <form key="password" noValidate onSubmit={first} className="space-y-5">
          {error && <Notice>{error}</Notice>}
          <Input big label="Email" name="email" type="email" autoComplete="username" value={email} error={wrong.email} onChange={(e) => { setEmail(e.target.value); setWrong({ ...wrong, email: undefined }); }} />
          <PasswordInput big label="Password" name="password" autoComplete="current-password" value={password} error={wrong.password} onChange={(e) => { setPassword(e.target.value); setWrong({ ...wrong, password: undefined }); }} />
          <Button type="submit" busy={busy} size="lg" className="w-full">Continue</Button>
        </form>
      </AuthFrame>
    );

  if (at.step === 'code') {
    const enter = (code: string) => { if (!busy) void send(() => go('POST', { code })); };
    return (
      <AuthFrame atlas title="Enter your code" subtitle="Open your authenticator app and type the code for Atlas.">
        <form key="code" noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (digits.length === 6) enter(digits); }}>
          <CodeInput label="Code" length={6} autoFocus value={digits} error={error || undefined} onChange={(v) => { setDigits(v); setError(''); }} onFull={enter} />
          <Button type="submit" busy={busy} disabled={digits.length < 6} size="lg" className="w-full">Sign in</Button>
          <Button variant="ghost" className="w-full" onClick={() => { setError(''); setDigits(''); setAt({ step: 'password' }); }}>Use another account</Button>
        </form>
      </AuthFrame>
    );
  }

  const finish = (e: FormEvent) => {
    e.preventDefault();
    if (digits.length < 6) return setError('Type the 6-digit code from the app.');
    if (mine.check()) void send(() => go('PUT', { newPassword: mine.value, code: digits }));
  };
  return (
    <AuthFrame atlas title="Set up your account" subtitle="You do this once.">
      <form key="setup" noValidate className="space-y-5" onSubmit={finish}>
        {error && <Notice>{error}</Notice>}
        <div className="space-y-2 text-sm text-fg">
          <p>1. In an authenticator app (Google or Microsoft Authenticator), add an account, choose “Enter a setup key” and type:</p>
          <div className="flex items-center gap-2 rounded-ctl border border-line bg-surface-2 p-3">
            <code data-key={at.key} className="min-w-0 flex-1 break-words font-mono text-sm">{at.key.match(/.{4}/g)!.join(' ')}</code>
            <Button variant="secondary" size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => navigator.clipboard.writeText(at.key).then(() => setCopied(true), () => setError('Could not copy. Type the key instead.'))}>{copied ? 'Copied' : 'Copy'}</Button>
          </div>
          <p className="text-xs text-muted">On this phone? <TextLink href={at.link}>Open it in the app</TextLink></p>
          <p className="pt-2">2. Type the code the app now shows, and choose your own password.</p>
        </div>
        <CodeInput label="Code" length={6} value={digits} onChange={(v) => { setDigits(v); setError(''); }} />
        <NewPassword {...mine} />
        <Button type="submit" busy={busy} size="lg" className="w-full">Finish and sign in</Button>
      </form>
    </AuthFrame>
  );
}
