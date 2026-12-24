/** One support request as a conversation. Both sides use it: the business, and the people who run Atlas. */
'use client';
import { Check, Send } from 'lucide-react';
import { FormEvent, ReactNode, useCallback, useEffect, useState } from 'react';
import { alertsChanged } from '@/components/notifications/types';
import { Avatar, Badge, Button, Fact, Facts, Notice, Panel, RecordPage, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { KINDS, Side, STATUS, SupportFull } from './types';

export function Conversation({ path, side, me, timeZone, back, about, readOnly }: {
  /** Its address in the API. */
  path: string;
  side: Side;
  me: string;
  timeZone?: string;
  back: { href: string; label: string };
  /** They may read it but not answer. */
  readOnly?: boolean;
  /** More facts for the side panel. */
  about?: (r: SupportFull) => ReactNode;
}) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [r, setR] = useState<SupportFull>();
  const [loadError, setLoadError] = useState('');
  const [text, setText] = useState('');

  const show = useCallback((next: SupportFull) => {
    setR(next);
    setLoadError('');
    alertsChanged(); // opening it marks it read, so the bell follows
  }, []);
  useEffect(() => {
    let current = true;
    const load = () => api<SupportFull>(path).then((next) => current && show(next), (e) => current && setLoadError(e.message));
    load();
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 20_000);
    return () => {
      current = false;
      clearInterval(t);
    };
  }, [path, show]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      show(await api<SupportFull>(`${path}/messages`, { method: 'POST', body: { message: text } }));
      setText('');
      toast('Sent.');
    });
  };
  const solve = () =>
    run(async () => {
      show(await api<SupportFull>(`${path}/solve`, { method: 'POST' }));
      toast('Marked as solved.');
    });
  const s = r && STATUS[side][r.status];

  return (
    <RecordPage
      back={back}
      title={r?.subject ?? 'Support request'}
      badge={r && s && <><Badge tone={s.tone}>{s.label}</Badge>{r.urgent && r.status !== 'solved' && <Badge tone="bad">Urgent</Badge>}</>}
      subtitle={r && `${r.number}. ${KINDS[r.kind]}`}
      error={r ? '' : loadError}
      loading={!r}
      actions={r && !readOnly && r.status !== 'solved' && <Button variant="secondary" busy={busy} icon={<Check className="h-4 w-4" />} onClick={solve}>Mark as solved</Button>}
      side={r && (
        <Panel title="About this request">
          <Facts>
            {about?.(r)}
            <Fact label="Started by">{r.createdByName}</Fact>
            {side === 'atlas' && <Fact label="Email">{r.createdByEmail && <TextLink href={`mailto:${r.createdByEmail}`}>{r.createdByEmail}</TextLink>}</Fact>}
            {side === 'atlas' && <Fact label="Phone">{r.createdByPhone && <TextLink href={`tel:${r.createdByPhone}`}>{r.createdByPhone}</TextLink>}</Fact>}
            <Fact label="Sent">{when(r.createdAt, timeZone)}</Fact>
          </Facts>
        </Panel>
      )}
    >
      {r && (
        <Panel title="Conversation">
          <ol className="space-y-5" aria-live="polite">
            {r.messages.map((m) => {
              const ours = m.side === side;
              const name = m.authorId === me ? 'You' : (m.author ?? 'Someone who has left');
              return (
                <li key={m.id} className={`flex gap-3 ${ours ? 'flex-row-reverse' : ''}`}>
                  <Avatar name={m.author ?? '?'} size="sm" />
                  <div className={`max-w-[85%] sm:max-w-[75%] ${ours ? 'text-right' : ''}`}>
                    <p className="mb-1 text-xs text-muted"><span className="font-medium text-fg">{name}</span>{m.side === 'atlas' && ', Atlas'} · {when(m.createdAt, timeZone)}</p>
                    <p className={`inline-block whitespace-pre-wrap break-words rounded-ctl px-4 py-2.5 text-left text-sm text-fg [overflow-wrap:anywhere] ${ours ? 'bg-brand-soft' : 'bg-surface-2'}`}>{m.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          {!readOnly && <form onSubmit={send} className="mt-6 space-y-3 border-t border-line pt-5">
            {error && <Notice>{error}</Notice>}
            <Textarea label={r.status === 'solved' ? 'Still need help? Write here to open it again' : 'Reply'} required rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="flex justify-end"><Button type="submit" busy={busy} disabled={!text.trim()} icon={<Send className="h-4 w-4" />}>Send</Button></div>
          </form>}
        </Panel>
      )}
    </RecordPage>
  );
}
