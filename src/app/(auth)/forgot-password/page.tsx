'use client';
import { FormEvent, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { Button, Input, Notice, TextLink } from '@/components/ui';
import { api } from '@/lib/api';
import { emailProblem } from '@/lib/checks';
import { useSave } from '@/lib/records';

export default function ForgotPasswordPage() {
  const { busy, error, run } = useSave();
  const [email, setEmail] = useState('');
  const [wrong, setWrong] = useState<string>();
  const [done, setDone] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const w = emailProblem(email);
    setWrong(w);
    if (!w) void run(async () => setDone((await api('/auth/forgot-password', { method: 'POST', body: { email: email.trim() } })).message));
  };
  return (
    <AuthFrame atlas title={done ? 'Check your email' : 'Forgot your password?'} subtitle={done || 'We email you a link to choose a new one.'}>
      {!done && (
        <form noValidate onSubmit={submit} className="space-y-5">
          {error && <Notice>{error}</Notice>}
          <Input big label="Email" type="email" name="email" autoComplete="email" autoFocus placeholder="you@company.com" value={email} error={wrong} onChange={(e) => { setEmail(e.target.value); setWrong(undefined); }} />
          <Button type="submit" busy={busy} size="lg" className="w-full">Send me the link</Button>
        </form>
      )}
      <p className="text-center text-sm"><TextLink href="/login">Back to sign in</TextLink></p>
    </AuthFrame>
  );
}
