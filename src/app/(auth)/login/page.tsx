/** Sign in: email and password, then a code where one is needed (on a new phone or computer). Somebody with a temporary password chooses their own before going on. */
'use client';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { AuthCode, CodeAsked, codeAsked } from '@/components/auth-code';
import { AuthFrame } from '@/components/auth-frame';
import { NewPassword, useNewPassword } from '@/components/new-password';
import { Button, Input, Notice, PasswordInput, TextLink } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { emailProblem } from '@/lib/checks';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [asked, setAsked] = useState<CodeAsked | null>(null);
  const mine = useNewPassword();

  /** `code` left out: the first time, or for a new code. */
  const go = async (change: boolean, code?: { code: string; remember: boolean }) => {
    setBusy(true);
    setError('');
    try {
      const who = { email: email.trim(), ...(change ? { currentPassword: password, newPassword: mine.value } : { password }) };
      await api('/session', { method: change ? 'PATCH' : 'POST', body: { ...who, ...code } });
      window.location.href = '/home';
      await new Promise(() => {}); // stays busy until the next page is there
    } catch (e) {
      const need = codeAsked(e);
      if (need) setAsked(need);
      else if (e instanceof ApiError && e.code === 'PASSWORD_CHANGE_REQUIRED') setTemporary(true);
      else setError((e as Error).message);
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const w = { email: emailProblem(email), password: password ? undefined : 'Type your password.' };
    setWrong(w);
    if (!w.email && !w.password) void go(false);
  };

  if (asked) return <AuthCode asked={asked} busy={busy} error={error} clear={() => setError('')} onCode={(code, remember) => go(temporary, { code, remember })} onAgain={() => go(temporary)} onBack={() => { setError(''); setAsked(null); setTemporary(false); setPassword(''); }} />;

  if (temporary)
    return (
      <AuthFrame title="Choose your own password" subtitle="The one you were given works only once.">
        <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (mine.check()) void go(true); }}>
          {error && <Notice>{error}</Notice>}
          <NewPassword {...mine} autoFocus />
          <Button type="submit" busy={busy} size="lg" className="w-full">Save and go in</Button>
        </form>
      </AuthFrame>
    );

  return (
    <AuthFrame title="Sign in" subtitle={(look) => (look ? `Welcome to ${look.name}.` : <>New to Atlas? <TextLink href="/start">Start free</TextLink></>)}>
      <form noValidate onSubmit={submit} className="space-y-5">
        {error && <Notice>{error}</Notice>}
        <Input big label="Email" type="email" name="email" autoComplete="email" placeholder="you@company.com" value={email} error={wrong.email} onChange={(e) => { setEmail(e.target.value); setWrong({ ...wrong, email: undefined }); }} />
        <PasswordInput big label="Password" name="password" autoComplete="current-password" value={password} error={wrong.password} onChange={(e) => { setPassword(e.target.value); setWrong({ ...wrong, password: undefined }); }} />
        <Button type="submit" busy={busy} size="lg" className="w-full">Sign in</Button>
      </form>
      <p className="text-center"><Link href="/forgot-password" className="rounded text-sm font-medium text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand">Forgot your password?</Link></p>
    </AuthFrame>
  );
}
