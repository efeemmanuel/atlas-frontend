/** Platform admin sign-in: password, then a code from an authenticator app. The first time, it sets both up. */
'use client';
import { Copy, KeyRound, Lock, Mail } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { AuthFrame } from '@/components/auth-frame';
import { Button, Input, Notice, TextLink } from '@/components/ui';
import { api, ApiError } from '@/lib/api';

type At = { step: 'password' } | { step: 'code'; email: string; password: string } | { step: 'setup'; email: string; password: string; key: string; link: string };

export default function PlatformLogin() {
  const [at, setAt] = useState<At>({ step: 'password' });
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
    }
    setBusy(false);
  };
  const go = () => {
    window.location.href = '/platform';
  };
  const values = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    return (k: string) => String(f.get(k) ?? '');
  };

  const password = (e: FormEvent<HTMLFormElement>) => {
    const v = values(e);
    const who = { email: v('email'), password: v('password') };
    send(async () => {
      try {
        const r = await api('/platform-session', { method: 'POST', body: who });
        setAt({ step: 'setup', ...who, key: r.setUp.key, link: r.setUp.link });
      } catch (x) {
        if (!(x instanceof ApiError && x.code === 'CODE_REQUIRED')) throw x;
        setAt({ step: 'code', ...who });
      }
    });
  };

  if (at.step === 'password')
    return (
      <AuthFrame title="Platform admin" subtitle="For the people who run Atlas.">
        <form key="password" onSubmit={password} className="space-y-4">
          {error && <Notice>{error}</Notice>}
          <Input label="Email" name="email" type="email" autoComplete="username" required icon={<Mail />} />
          <Input label="Password" name="password" type="password" autoComplete="current-password" required icon={<Lock />} />
          <Button type="submit" busy={busy} size="lg" className="w-full">Continue</Button>
        </form>
      </AuthFrame>
    );

  const code = <Input label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus={at.step === 'code'} icon={<KeyRound />} />;
  const back = <Button variant="ghost" className="w-full" onClick={() => { setError(''); setAt({ step: 'password' }); }}>Use another account</Button>;

  if (at.step === 'code')
    return (
      <AuthFrame title="Enter your code" subtitle="Open your authenticator app and type the code for Atlas.">
        <form
          key="code"
          className="space-y-4"
          onSubmit={(e) => {
            const v = values(e);
            send(async () => {
              await api('/platform-session', { method: 'POST', body: { email: at.email, password: at.password, code: v('code') } });
              go();
            });
          }}
        >
          {error && <Notice>{error}</Notice>}
          {code}
          <Button type="submit" busy={busy} size="lg" className="w-full">Sign in</Button>
          {back}
        </form>
      </AuthFrame>
    );

  return (
    <AuthFrame title="Set up your account" subtitle="You do this once.">
      <form
        key="setup"
        className="space-y-5"
        onSubmit={(e) => {
          const v = values(e);
          if (v('newPassword') !== v('confirm')) return setError('The two passwords do not match.');
          send(async () => {
            await api('/platform-session', { method: 'PUT', body: { email: at.email, password: at.password, newPassword: v('newPassword'), code: v('code') } });
            go();
          });
        }}
      >
        {error && <Notice>{error}</Notice>}
        <div className="space-y-2 text-sm text-fg">
          <p>1. In an authenticator app (Google Authenticator, Microsoft Authenticator…), add an account and choose “Enter a setup key”. Type:</p>
          <div className="flex items-center gap-2 rounded-ctl border border-line bg-surface-2 p-3">
            <code data-key={at.key} className="min-w-0 flex-1 break-words font-mono text-sm">{at.key.match(/.{4}/g)!.join(' ')}</code>
            <Button variant="secondary" size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => navigator.clipboard.writeText(at.key).then(() => setCopied(true), () => setError('Could not copy. Type the key instead.'))}>{copied ? 'Copied' : 'Copy'}</Button>
          </div>
          <p className="text-xs text-muted">On this phone? <TextLink href={at.link}>Open it in the app</TextLink></p>
          <p className="pt-2">2. Type the code the app now shows, and choose your own password.</p>
        </div>
        {code}
        <Input label="New password" name="newPassword" type="password" autoComplete="new-password" required icon={<Lock />} help="At least 10 characters, with a letter and a number." />
        <Input label="Type it again" name="confirm" type="password" autoComplete="new-password" required icon={<Lock />} />
        <Button type="submit" busy={busy} size="lg" className="w-full">Finish and sign in</Button>
      </form>
    </AuthFrame>
  );
}
