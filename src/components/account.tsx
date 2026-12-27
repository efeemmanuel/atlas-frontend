/** A person's own sign-in: how they get their code, and the phones and computers they are signed in on. */
'use client';
import { Laptop, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, CodeInput, Confirm, Fact, Facts, FormDialog, Notice, PageHeader, Panel, PasswordInput, Skeleton, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, day } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Device { id: string; name: string; lastSeenAt: string; trustedUntil: string | null; here: boolean }
interface Security { app: boolean; needed: boolean; devices: Device[] }

export function AccountPage() {
  const s = useSession();
  const got = useGet<Security>('/auth/security');
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [removing, setRemoving] = useState<Device | 'others' | null>(null);
  const [app, setApp] = useState<'on' | 'off' | null>(null);
  const x = got.data;
  const done = (now: Security, said: string) => { got.set(now); toast(said); setApp(null); setRemoving(null); };
  const remove = () => run(async () => done(await api(`/auth/devices${removing === 'others' ? '' : `/${(removing as Device).id}`}`, { method: 'DELETE' }), 'Signed out there.'));

  return (
    <>
      <PageHeader title="Your account" subtitle="How you sign in, and where you are signed in." />
      {got.error && <Notice>{got.error}</Notice>}
      {!x && !got.error && <Skeleton className="h-64 w-full" />}
      {x && (
        <div className="space-y-5">
          <Panel title="Signing in">
            <Facts>
              <Fact label="Name">{s.user.fullName}</Fact>
              <Fact label="Email">{s.user.email}</Fact>
              <Fact label="Code at sign-in">{x.app ? 'From your authenticator app' : x.needed ? 'By email' : 'Not asked'}</Fact>
            </Facts>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-xl text-sm text-muted">{x.app ? 'The code comes from the app on your phone, also when your email is not working.' : 'An authenticator app on your phone is safer than email: somebody who gets into your email still can’t sign in here.'}</p>
              <Button variant="secondary" onClick={() => setApp(x.app ? 'off' : 'on')}>{x.app ? 'Take the app off' : 'Use an authenticator app'}</Button>
            </div>
          </Panel>
          <Panel title="Phones and computers" action={x.devices.length > 1 && <Button size="sm" variant="secondary" onClick={() => { setError(''); setRemoving('others'); }}>Sign out everywhere else</Button>}>
            <ul className="divide-y divide-line text-sm">
              {x.devices.map((d) => {
                const Icon = /Android|iPhone|iPad/.test(d.name) ? Smartphone : Laptop;
                return (
                  <li key={d.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon aria-hidden className="h-5 w-5 shrink-0 text-muted" />
                      <span className="min-w-0 text-fg">
                        {d.name}
                        <span className="block text-xs text-muted">{d.here ? 'In use now' : `Last used ${ago(d.lastSeenAt)}`}{d.trustedUntil && `, no code until ${day(d.trustedUntil.slice(0, 10))}`}</span>
                      </span>
                    </span>
                    {d.here ? <Badge tone="brand" dot={false}>This one</Badge> : <Button size="sm" variant="ghost" aria-label={`Sign out ${d.name}`} onClick={() => { setError(''); setRemoving(d); }}>Sign out</Button>}
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-sm text-muted">Is one of these not yours? Sign it out, then <TextLink href="/forgot-password">choose a new password</TextLink>.</p>
          </Panel>
        </div>
      )}
      <Confirm open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} title={removing === 'others' ? 'Sign out everywhere else?' : `Sign out ${removing?.name}?`} confirmLabel="Sign out" danger busy={busy}>
        <p>{removing === 'others' ? 'Every other phone and computer is' : 'It is'} signed out at once, and has to give the password and a code to come back.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      {app === 'on' && <AppOn onClose={() => setApp(null)} onDone={(n) => done(n, 'Your authenticator app is on.')} />}
      {app === 'off' && <AppOff onClose={() => setApp(null)} onDone={(n) => done(n, 'The app is off.')} />}
    </>
  );
}

/** First their password, then the key for the app, and a code from it to know that it works. */
function AppOn({ onClose, onDone }: { onClose: () => void; onDone: (s: Security) => void }) {
  const { busy, error, run } = useSave();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [made, setMade] = useState<{ key: string; link: string }>();
  const [picture, setPicture] = useState('');
  useEffect(() => {
    if (made) void import('qrcode').then((q) => q.toDataURL(made.link, { margin: 2, width: 360 })).then(setPicture, () => undefined);
  }, [made]);
  if (!made)
    return (
      <FormDialog title="Use an authenticator app" submitLabel="Continue" busy={busy} error={error} onClose={onClose} onSubmit={() => run(async () => setMade(await api('/auth/app/start', { method: 'POST', body: { password } })))}>
        <p className="text-sm text-muted">You need an app that makes codes, such as Google Authenticator or Microsoft Authenticator. Install it on your phone first.</p>
        <PasswordInput label="Your password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </FormDialog>
    );
  return (
    <FormDialog title="Add Atlas to the app" submitLabel="Turn it on" busy={busy} error={error} onClose={onClose} onSubmit={() => run(async () => onDone(await api('/auth/app/on', { method: 'POST', body: { code } })))}>
      <p className="text-sm text-fg">1. In the app, add an account and scan this picture.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- made here, in the browser */}
      {picture ? <img src={picture} alt="The picture to scan with the app" className="mx-auto h-44 w-44 rounded-ctl border border-line" /> : <Skeleton className="mx-auto h-44 w-44" />}
      <p className="text-sm text-muted">Reading this on the same phone? <TextLink href={made.link}>Open it in the app</TextLink>, or type this key there: <code data-key={made.key} className="break-words font-mono text-fg">{made.key.match(/.{1,4}/g)!.join(' ')}</code></p>
      <p className="text-sm text-fg">2. Type the code the app shows now.</p>
      <CodeInput label="Code" length={6} value={code} onChange={setCode} />
    </FormDialog>
  );
}

function AppOff({ onClose, onDone }: { onClose: () => void; onDone: (s: Security) => void }) {
  const { busy, error, run } = useSave();
  const [password, setPassword] = useState('');
  return (
    <FormDialog title="Take the app off?" submitLabel="Take it off" danger busy={busy} error={error} onClose={onClose} onSubmit={() => run(async () => onDone(await api('/auth/app/off', { method: 'POST', body: { password } })))}>
      <p className="text-sm text-muted">If you need a code, it comes by email again.</p>
      <PasswordInput label="Your password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
    </FormDialog>
  );
}
