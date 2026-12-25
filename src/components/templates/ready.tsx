/** Says so when emails or texts can't go out at all, so nobody designs or sends messages that never arrive. */
'use client';
import Link from 'next/link';
import { Notice } from '@/components/ui';
import { Ready, useTemplates } from './types';

export function CantSend({ ready, channel }: { ready: Ready | undefined; /** Only this one; without it, either. */ channel?: 'email' | 'sms' }) {
  const t = useTemplates();
  if (!ready) return null;
  const missing = (channel ? [channel] : (['email', 'sms'] as const)).filter((c) => !ready[c]);
  if (!missing.length) return null;
  const what = missing.map((c) => (c === 'email' ? 'Emails' : 'Text messages')).join(' and ');
  return (
    <Notice tone="warn" title={`${what} can't go out yet`}>
      {t.atlas ? (
        <p>No email account is set up on the server, so nothing is sent. Templates are still saved.</p>
      ) : (
        <p>
          No {missing.map((c) => (c === 'email' ? 'email' : 'SMS')).join(' or ')} service is connected, so nothing is sent. Templates are still saved.{' '}
          {t.integrations && <Link href="/integrations" className="font-medium underline underline-offset-2">Connect one in Integrations</Link>}
        </p>
      )}
    </Notice>
  );
}

/** A message the business's settings stop: it is saved and can be designed, but never goes out as things are. */
export function SwitchedOff({ why }: { why: string | null | undefined }) {
  const t = useTemplates();
  if (!why) return null;
  return (
    <Notice tone="warn" title="This message is switched off">
      <p>{why}</p>
      {t.settings && <p className="mt-1"><Link href="/settings?tab=deliveries" className="font-medium underline underline-offset-2">Open delivery settings</Link></p>}
    </Notice>
  );
}
