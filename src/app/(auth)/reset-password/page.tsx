'use client';
import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { NewPassword, useNewPassword } from '@/components/new-password';
import { Button, LinkButton, Notice, TextLink } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';

function Reset() {
  const token = useSearchParams().get('token') ?? '';
  const { busy, error, run } = useSave();
  const mine = useNewPassword();
  const [done, setDone] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mine.check()) void run(async () => { await api('/auth/reset-password', { method: 'POST', body: { token, newPassword: mine.value } }); setDone(true); });
  };
  if (!token) return <AuthFrame atlas title="This link is not complete" subtitle="Open it straight from the email, or ask for a new one."><LinkButton href="/forgot-password" variant="primary" size="lg" className="w-full">Get a new link</LinkButton></AuthFrame>;
  if (done) return <AuthFrame atlas title="Password changed" subtitle="Sign in with the new one."><LinkButton href="/login" variant="primary" size="lg" className="w-full">Sign in</LinkButton></AuthFrame>;
  return (
    <AuthFrame atlas title="Choose a new password">
      <form noValidate onSubmit={submit} className="space-y-5">
        {error && <Notice>{error} <TextLink href="/forgot-password">Get a new link</TextLink></Notice>}
        <NewPassword {...mine} autoFocus />
        <Button type="submit" busy={busy} size="lg" className="w-full">Save password</Button>
      </form>
      <p className="text-center text-sm"><TextLink href="/login">Back to sign in</TextLink></p>
    </AuthFrame>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><Reset /></Suspense>;
}
