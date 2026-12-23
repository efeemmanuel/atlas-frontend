'use client';
import { ArrowLeft, Lock } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { Button, Input, Notice } from '@/components/ui';
import { api } from '@/lib/api';

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get('newPassword') !== f.get('confirm')) return setError('The two passwords do not match.');
    setBusy(true);
    setError('');
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, newPassword: f.get('newPassword') } });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  if (!token) return <Notice>This reset link is incomplete. Ask for a new one.</Notice>;
  if (done) return <Notice tone="ok">Your password has been changed. You can sign in now.</Notice>;
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Notice>{error}</Notice>}
      <Input label="New password" name="newPassword" type="password" autoComplete="new-password" required icon={<Lock />} help="At least 10 characters, with a letter and a number." />
      <Input label="Type it again" name="confirm" type="password" autoComplete="new-password" required icon={<Lock />} />
      <Button type="submit" busy={busy} size="lg" className="w-full">Change password</Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthFrame title="Choose a new password">
      <Suspense>
        <ResetForm />
      </Suspense>
      <Link href="/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"><ArrowLeft className="h-4 w-4" /> Back to sign in</Link>
    </AuthFrame>
  );
}
