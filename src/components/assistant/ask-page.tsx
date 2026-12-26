/** Ask Atlas: questions in plain words about the business, ready-made ones that work without an AI, and how things stand now. */
'use client';
import { AlertCircle, ArrowRight, CalendarCheck, History, MessageSquarePlus, Plug, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ConsentBox } from '@/components/consent/consent-box';
import { useGet } from '@/components/platform/types';
import { Button, Confirm, Notice, PageHeader, Panel, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, num } from '@/lib/format';
import { useSession } from '@/lib/session';
import { AskBar } from './ask-bar';
import { useChat } from './chat';
import { Conversation } from './conversation';
import { Answer, Start, useAssistantRights } from './types';

export function AskPage() {
  const s = useSession();
  const router = useRouter();
  const toast = useToast();
  const rights = useAssistantRights();
  const start = useGet<Start>('/assistant');
  const past = useGet<Answer[]>('/assistant/questions');
  const chat = useChat(), { list, asking } = chat;
  const [forget, setForget] = useState(false);
  const ai = start.data?.ai ?? null, left = start.data?.left;
  const talks = !!ai && !start.data?.consent && (!left || left.used < left.of);

  // Every answer is one more in the list beside it, and one question less.
  const { reload: readAgain } = past, { reload: countAgain } = start, before = useRef(list.length);
  useEffect(() => {
    if (list.length > before.current) { readAgain(); countAgain(); }
    before.current = list.length;
  }, [list.length, readAgain, countAgain]);

  const clear = async () => {
    try {
      await api('/assistant/questions', { method: 'DELETE' });
      chat.clear();
      past.reload();
      toast('Your questions are gone.');
    } catch (e) { toast((e as Error).message, 'bad'); }
    setForget(false);
  };
  // One line per conversation: how it began.
  const chats = [...new Map((past.data ?? []).map((a) => [a.chatId, a])).values()];
  const empty = !list.length && !asking;

  const ready = start.data && (
    <div className={empty ? 'grid gap-3 sm:grid-cols-2' : 'flex flex-wrap gap-2'}>
      {start.data.ready.filter((r) => !list.some((c) => c.question === r.text)).slice(0, empty ? 10 : 4).map((r) => (
        <Button key={r.key} variant="secondary" size={empty ? 'md' : 'sm'} disabled={!!asking} onClick={() => chat.ask({ ready: r.key }, r.text)} className={empty ? '!h-auto !justify-start !whitespace-normal py-3 text-left' : ''}>{r.text}</Button>
      ))}
    </div>
  );

  return (
    <div>
      <PageHeader title="Ask Atlas" subtitle="Answers from your own records, with the figures behind them" actions={!empty && <Button variant="secondary" icon={<MessageSquarePlus className="h-4 w-4" />} disabled={!!asking} onClick={chat.clear}>New question</Button>} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          {start.error && <Notice>{start.error}</Notice>}
          {start.data?.consent && (rights.agree
            ? <ConsentBox words={start.data.consent} label={`I agree that this may go to the AI service (now ${ai})`} go="Switch it on" onAgree={async () => start.set(await api<Start>('/assistant/agree', { method: 'POST', body: { version: start.data!.consent!.version } }))} />
            : <Notice tone="info">An owner has to agree first to what goes to the AI. Until then Atlas answers with the figures only.</Notice>)}
          {start.data && !ai && (
            <Notice tone="info" title="No AI is connected">
              Atlas answers with the figures only, and understands simple questions. {rights.connect ? 'Connect an AI of your choice to ask anything in your own words.' : 'An owner can connect one under Integrations.'}
              {rights.connect && <span className="mt-2 block"><Button size="sm" variant="secondary" icon={<Plug className="h-3.5 w-3.5" />} onClick={() => router.push('/integrations?kind=ai')}>Connect an AI</Button></span>}
            </Notice>
          )}
          {empty && !!start.data?.brief.length && (
            <Panel title="How things stand" pad={false}>
              <ul className="divide-y divide-line">
                {start.data.brief.map((l) => (
                  <li key={l.text}>
                    <Link href={l.href} className="flex items-center gap-3 px-5 py-3 text-sm text-fg outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand">
                      {l.act ? <AlertCircle aria-hidden className="h-4 w-4 shrink-0 text-warn" /> : <CalendarCheck aria-hidden className="h-4 w-4 shrink-0 text-muted" />}
                      <span className="min-w-0 flex-1">{l.text}</span><ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {empty && (
            <Panel title={`What do you want to know, ${s.user.fullName.split(' ')[0]}?`}>
              {ready ?? (!start.error && <Skeleton className="h-40 w-full" />)}
            </Panel>
          )}
          <Conversation ai={talks} />
          {!empty && !asking && !chat.fresh && ready}
          <div className="sticky bottom-[calc(var(--foot,0px)+12px)] z-10">
            <div className="panel solid ai-glow !p-3">
              <AskBar onAsk={(q) => chat.ask({ question: q }, q)} busy={!!asking} autoFocus placeholder={list.length ? 'Ask another question' : 'How many bags did we send out today?'} />
              {talks && <p className="mt-2 px-1 text-xs text-muted">Your question and the figures behind the answer go to {ai}. Atlas never adds phone numbers, addresses or delivery codes.{left && ` ${num(left.of - left.used)} of ${num(left.of)} AI questions left this month.`}</p>}
              {left && left.used >= left.of && <p className="mt-2 px-1 text-xs text-muted">The {num(left.of)} AI questions of this month are used up. Atlas still answers with the figures.</p>}
            </div>
          </div>
        </div>
        <Panel title={<span className="flex items-center gap-2"><History aria-hidden className="h-4 w-4 text-muted" />Asked before</span>} action={chats.length > 0 && <Button size="sm" variant="ghost" aria-label="Forget my questions" onClick={() => setForget(true)}><Trash2 aria-hidden className="h-4 w-4" /></Button>}>
          {past.error && <Notice>{past.error}</Notice>}
          {!past.data && !past.error && <Skeleton className="h-24 w-full" />}
          {past.data && !chats.length && <p className="text-sm text-muted">Your questions are kept here for 90 days. Only you see them.</p>}
          <ul className="-mx-2 max-h-[26rem] overflow-y-auto">
            {chats.map((a) => (
              <li key={a.chatId}>
                <button type="button" disabled={!!asking} onClick={() => chat.open(a.chatId)} className={`w-full rounded-ctl px-2 py-2 text-left hover:bg-surface-2 ${list[0]?.chatId === a.chatId ? 'bg-brand-soft' : ''}`}>
                  <span className="line-clamp-2 text-sm text-fg">{a.question}</span><span className="text-xs text-muted">{ago(a.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Confirm open={forget} onClose={() => setForget(false)} onConfirm={clear} title="Forget your questions?" confirmLabel="Forget them" danger>All your questions and their answers are deleted. Your records stay as they are.</Confirm>
    </div>
  );
}
