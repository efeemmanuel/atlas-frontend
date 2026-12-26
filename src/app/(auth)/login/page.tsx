'use client';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { Button, Input, Notice } from '@/components/ui';
import { api, ApiError } from '@/lib/api';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  // Signed in with a temporary password: they must choose their own before going on.
  const [temporary, setTemporary] = useState<{ email: string; currentPassword: string } | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('/session', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } });
      window.location.href = '/home';
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PASSWORD_CHANGE_REQUIRED') setTemporary({ email: String(f.get('email')), currentPassword: String(f.get('password')) });
      else setError((err as Error).message);
      setBusy(false);
    }
  }

  async function choosePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get('newPassword') !== f.get('confirm')) return setError('The two passwords do not match.');
    setBusy(true);
    setError('');
    try {
      await api('/session', { method: 'PATCH', body: { ...temporary, newPassword: f.get('newPassword') } });
      window.location.href = '/home';
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (temporary)
    return (
      <AuthFrame title="Choose your password" subtitle="Your temporary password worked. Set your own to continue.">
        <form key="new" onSubmit={choosePassword} className="space-y-4">
          {error && <Notice>{error}</Notice>}
          <Input label="New password" name="newPassword" type="password" autoComplete="new-password" required autoFocus icon={<Lock />} help="At least 10 characters, with a letter and a number." />
          <Input label="Type it again" name="confirm" type="password" autoComplete="new-password" required icon={<Lock />} />
          <Button type="submit" busy={busy} size="lg" className="w-full">Save and sign in</Button>
        </form>
      </AuthFrame>
    );

  return (
    <AuthFrame title="Welcome back" subtitle="Sign in to your workspace.">
      <form onSubmit={submit} className="space-y-4" noValidate={false}>
        {error && <Notice>{error}</Notice>}
        <Input label="Email" name="email" type="email" autoComplete="email" required icon={<Mail />} placeholder="you@company.com" />
        <div className="relative">
          <Input label="Password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" required icon={<Lock />} />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-[34px] text-muted hover:text-fg" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium text-brand hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" busy={busy} size="lg" className="w-full">Sign in</Button>
      </form>
      <p className="text-sm text-muted">New to Atlas? <Link href="/start" className="font-medium text-brand hover:underline">Start free</Link></p>
    </AuthFrame>
  );
}
