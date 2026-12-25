'use client';
import { Lock } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { Button, Input, Notice, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';

function AcceptForm() {
  const frame = (children: React.ReactNode) => <AuthFrame title="Accept your invitation" subtitle="Set a password to finish setting up your account." look={invite?.look ?? null}>{children}</AuthFrame>;
  const token = useSearchParams().get('token') ?? '';
  const [invite, setInvite] = useState<any>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (token) api(`/invitations/accept/${encodeURIComponent(token)}`).then(setInvite).catch((e) => setError(e.message));
  }, [token]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get('password') !== f.get('confirm')) return setError('The two passwords do not match.');
    setBusy(true);
    setError('');
    try {
      await api('/invitations/accept', { method: 'POST', body: { token, password: f.get('password') } });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  if (!token) return frame(<Notice>This invitation link is incomplete.</Notice>);
  if (done) return frame(<><Notice tone="ok">You&apos;re all set. Sign in with your email and new password.</Notice><Link href="/login"><Button size="lg" className="w-full">Go to sign in</Button></Link></>);
  return frame(
    <form onSubmit={submit} className="space-y-4">
      {error && <Notice>{error}</Notice>}
      {invite ? (
        <div className="panel p-4 text-sm">
          <p className="text-muted">You&apos;re joining</p>
          <p className="text-base font-semibold text-fg">{invite.businessName}</p>
          <p className="text-muted">as {invite.email}</p>
        </div>
      ) : !error && <Skeleton className="h-20 w-full" />}
      <Input label="Choose a password" name="password" type="password" autoComplete="new-password" required icon={<Lock />} help="At least 10 characters, with a letter and a number." />
      <Input label="Type it again" name="confirm" type="password" autoComplete="new-password" required icon={<Lock />} />
      <Button type="submit" busy={busy} disabled={!invite} size="lg" className="w-full">Join the team</Button>
    </form>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense>
      <AcceptForm />
    </Suspense>
  );
}
