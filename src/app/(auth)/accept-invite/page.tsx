/** Somebody invited to a business chooses their password. */
'use client';
import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { NewPassword, useNewPassword } from '@/components/new-password';
import { useGet } from '@/components/platform/types';
import { Button, LinkButton, Notice, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import type { Look } from '@/lib/appearance';
import { useSave } from '@/lib/records';

function Accept() {
  const token = useSearchParams().get('token') ?? '';
  const invite = useGet<{ businessName: string; email: string; look: Look | null }>(token ? `/invitations/accept/${encodeURIComponent(token)}` : null);
  const { busy, error, run } = useSave();
  const mine = useNewPassword();
  const [done, setDone] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mine.check()) void run(async () => { await api('/invitations/accept', { method: 'POST', body: { token, password: mine.value } }); setDone(true); });
  };
  const signIn = <LinkButton href="/login" variant="primary" size="lg" className="w-full">Sign in</LinkButton>;
  if (!token) return <AuthFrame title="This link is not complete" subtitle="Open it straight from the email.">{signIn}</AuthFrame>;
  if (invite.error) return <AuthFrame title="You can't use this invitation" subtitle={invite.error}>{signIn}</AuthFrame>;
  const i = invite.data;
  if (!i) return <AuthFrame title="Your invitation"><Skeleton className="h-40 w-full" /></AuthFrame>;
  if (done) return <AuthFrame look={i.look} title="You're in" subtitle={`Sign in with ${i.email} and your new password.`}>{signIn}</AuthFrame>;
  return (
    <AuthFrame look={i.look} title={`Join ${i.businessName}`} subtitle={`You sign in with ${i.email}.`}>
      <form noValidate onSubmit={submit} className="space-y-5">
        {error && <Notice>{error}</Notice>}
        <NewPassword {...mine} label="Choose a password" autoFocus />
        <Button type="submit" busy={busy} size="lg" className="w-full">Join</Button>
      </form>
    </AuthFrame>
  );
}

export default function AcceptInvitePage() {
  return <Suspense><Accept /></Suspense>;
}
