'use client';
import { ArrowLeft, Mail } from 'lucide-react';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { Button, Input, Notice } from '@/components/ui';
import { api } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api('/auth/forgot-password', { method: 'POST', body: { email: new FormData(e.currentTarget).get('email') } });
      setDone(r.message);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <AuthFrame title="Reset your password" subtitle="We'll email you a link to choose a new one.">
      {done ? (
        <Notice tone="ok">{done}</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Notice>{error}</Notice>}
          <Input label="Email" name="email" type="email" autoComplete="email" required icon={<Mail />} placeholder="you@company.com" />
          <Button type="submit" busy={busy} size="lg" className="w-full">Send reset link</Button>
        </form>
      )}
      <Link href="/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"><ArrowLeft className="h-4 w-4" /> Back to sign in</Link>
    </AuthFrame>
  );
}
