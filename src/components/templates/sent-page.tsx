/** One message that was sent by hand: who got it, and who didn't. */
'use client';
import { useEffect, useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Confirm, DataTable, EmptyState, Fact, Facts, Notice, Panel, RecordPage, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { MessagePreview } from './preview';
import { toWhom } from './templates-page';
import { SENT_WORDS, SentDetail, useTemplates } from './types';

export function SentPage({ id }: { id: string }) {
  const t = useTemplates();
  const toast = useToast();
  const { data: s, error, set, reload } = useGet<SentDetail>(`${t.api}/sends/${id}`);
  const [stop, setStop] = useState(false);
  const { busy, error: failed, run } = useSave();
  const due = s?.status === 'sending' || (s?.status === 'waiting' && new Date(s.sendAt).getTime() < new Date(s.createdAt).getTime() + 60_000);
  useEffect(() => {
    if (!due) return;
    const timer = setInterval(reload, 3000);
    return () => clearInterval(timer);
  }, [due, reload]);
  const cancel = () => run(async () => {
    set(await api<SentDetail>(`${t.api}/sends/${id}/cancel`, { method: 'POST' }));
    toast('Cancelled. Nobody gets it.');
  }).then(() => setStop(false));
  return (
    <>
      <RecordPage back={{ href: `${t.home}?tab=sent`, label: 'Sent messages' }} title={s?.name ?? 'Message'} badge={s && <Badge tone={SENT_WORDS[s.status][1]}>{SENT_WORDS[s.status][0]}</Badge>} subtitle={s && `To ${toWhom(s).replace(/^A/, 'a')}, ${when(s.sendAt, t.timezone)}`}
        error={error} loading={!s} actions={s?.status === 'waiting' && !due && t.send && <Button variant="secondary" onClick={() => setStop(true)}>Cancel it</Button>}
        side={s && (
          <Panel title="Details">
            <Facts>
              <Fact label="Sent by">{s.createdBy ?? 'Somebody from Atlas'}</Fact>
              <Fact label="Made on">{when(s.createdAt, t.timezone)}</Fact>
              <Fact label="Got it">{s.total > 0 && `${s.sent} of ${s.total}`}</Fact>
              <Fact label="Did not go">{s.failed > 0 && s.failed}</Fact>
            </Facts>
          </Panel>
        )}>
        {failed && <Notice>{failed}</Notice>}
        {s && (s.status !== 'waiting' && s.status !== 'cancelled') && (
          <Panel title="Who it went to" pad={false}>
            <DataTable rows={s.people} rowKey={(p) => p.id} empty={<EmptyState title="Nobody yet">It is being prepared.</EmptyState>} columns={[
              { key: 'name', header: 'Name', cell: (p) => <span className="font-medium text-fg">{p.business || p.name}{p.business && <span className="block text-xs font-normal text-muted">{p.name}</span>}</span> },
              { key: 'email', header: 'Email', cell: (p) => p.email },
              { key: 'problem', header: 'What went wrong', cell: (p) => p.problem },
              { key: 'status', header: 'Status', cell: (p) => <Badge tone={p.status === 'sent' ? 'ok' : p.status === 'failed' ? 'bad' : 'info'}>{p.status === 'sent' ? 'Sent' : p.status === 'failed' ? 'Did not go' : 'Waiting'}</Badge> },
            ]} />
            {s.total > s.people.length && <p className="px-5 py-3 text-xs text-muted">The first {s.people.length} of {s.total}.</p>}
          </Panel>
        )}
        {s && <Panel title="The message"><MessagePreview channel="email" shown={s.preview} note="With made-up details. Each person got their own name." /></Panel>}
      </RecordPage>
      <Confirm open={stop} onClose={() => setStop(false)} onConfirm={cancel} busy={busy} title="Cancel this message?" confirmLabel="Cancel it" danger>Nobody gets it. The template stays.</Confirm>
    </>
  );
}
