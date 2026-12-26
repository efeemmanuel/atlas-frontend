/** Sign in: email and password. Somebody with a temporary password chooses their own before going on. */
'use client';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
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
  const mine = useNewPassword();

  const go = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await work();
      window.location.href = '/home';
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PASSWORD_CHANGE_REQUIRED') setTemporary(true);
      else setError((e as Error).message);
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const w = { email: emailProblem(email), password: password ? undefined : 'Type your password.' };
    setWrong(w);
    if (!w.email && !w.password) void go(() => api('/session', { method: 'POST', body: { email: email.trim(), password } }));
  };

  if (temporary)
    return (
      <AuthFrame title="Choose your own password" subtitle="The one you were given works only once.">
        <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (mine.check()) void go(() => api('/session', { method: 'PATCH', body: { email: email.trim(), currentPassword: password, newPassword: mine.value } })); }}>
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
