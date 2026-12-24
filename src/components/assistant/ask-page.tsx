/** Ask Atlas: questions in plain words about the business, and ready-made ones that work without an AI. */
'use client';
import { History, MessageSquarePlus, Plug, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Model } from '@/components/three/lazy';
import { Button, Confirm, Notice, PageHeader, Panel, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { useSession } from '@/lib/session';
import { AnswerCard, Question, Thinking } from './answer';
import { AskBar } from './ask-bar';
import { Answer, onQuestion, Start, takeQuestion, useAssistantRights } from './types';

export function AskPage() {
  const s = useSession();
  const router = useRouter();
  const toast = useToast();
  const rights = useAssistantRights();
  const start = useGet<Start>('/assistant');
  const past = useGet<Answer[]>('/assistant/questions');
  const [chat, setChat] = useState<Answer[]>([]);
  const [asking, setAsking] = useState('');
  const [error, setError] = useState('');
  const [forget, setForget] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const ai = start.data?.ai ?? null;

  const ask = async (what: { question: string } | { ready: string }, text: string) => {
    setAsking(text);
    setError('');
    try {
      const a = await api<Answer>('/assistant/ask', { method: 'POST', body: { ...what, ...(chat.length && { chatId: chat[chat.length - 1].chatId }), ...(s.branchId && { branchId: s.branchId }) } });
      setChat((c) => [...c, a]);
      past.reload();
    } catch (e) {
      setError((e as Error).message);
    }
    setAsking('');
  };
  // Typed on another screen, or in the search box above this one.
  const heard = useEffectEvent(() => {
    const q = asking ? '' : takeQuestion();
    if (q) ask({ question: q }, q);
  });
  useEffect(() => {
    heard(); // eslint-disable-line react-hooks/set-state-in-effect
    return onQuestion(() => heard());
  }, []);
  useEffect(() => {
    if (chat.length || asking) end.current?.scrollIntoView({ behavior: s.motion ? 'smooth' : 'auto', block: 'nearest' });
  }, [chat.length, asking, s.motion]);

  const open = (a: Answer) => api<Answer[]>(`/assistant/questions?chatId=${a.chatId}`).then((list) => { setChat(list.reverse()); setError(''); }, (e) => setError(e.message));
  const rated = (id: string, helpful: boolean) => setChat((c) => c.map((x) => (x.id === id ? { ...x, helpful } : x)));
  const clear = async () => {
    try {
      await api('/assistant/questions', { method: 'DELETE' });
      setChat([]);
      past.reload();
      toast('Your questions are gone.');
    } catch (e) { toast((e as Error).message, 'bad'); }
    setForget(false);
  };
  // One line per conversation: how it began.
  const chats = [...new Map((past.data ?? []).map((a) => [a.chatId, a])).values()];
  const empty = !chat.length && !asking;

  const ready = start.data && (
    <div className={empty ? 'grid gap-3 sm:grid-cols-2' : 'flex flex-wrap gap-2'}>
      {start.data.ready.filter((r) => !chat.some((c) => c.question === r.text)).slice(0, empty ? 10 : 4).map((r) => (
        <Button key={r.key} variant="secondary" size={empty ? 'md' : 'sm'} disabled={!!asking} onClick={() => ask({ ready: r.key }, r.text)} className={empty ? '!h-auto !justify-start !whitespace-normal py-3 text-left' : ''}>{r.text}</Button>
      ))}
    </div>
  );

  return (
    <div>
      <PageHeader title="Ask Atlas" subtitle="Answers from your own records, with the figures behind them" actions={!empty && <Button variant="secondary" icon={<MessageSquarePlus className="h-4 w-4" />} disabled={!!asking} onClick={() => { setChat([]); setError(''); }}>New question</Button>} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          {start.error && <Notice>{start.error}</Notice>}
          {start.data && !ai && (
            <Notice tone="info" title="Your own questions need an AI">
              The questions below work without one. To ask in your own words, {rights.connect ? 'connect your AI account.' : 'ask your administrator to connect one under Integrations.'}
              {rights.connect && <span className="mt-2 block"><Button size="sm" variant="secondary" icon={<Plug className="h-3.5 w-3.5" />} onClick={() => router.push('/integrations?kind=ai')}>Connect AI</Button></span>}
            </Notice>
          )}
          {empty && (
            <Panel>
              <div className="flex flex-col items-center gap-4 pb-5 text-center sm:flex-row sm:text-left">
                <Model kind="warehouse" show3d={s.branding.show3d} motion={s.motion} size={110} />
                <div>
                  <h2 className="text-lg font-semibold text-fg">What do you want to know, {s.user.fullName.split(' ')[0]}?</h2>
                  <p className="mt-1 max-w-lg text-sm text-muted">Atlas looks it up in the records you may see. It never guesses a figure, and it changes nothing.</p>
                </div>
              </div>
              {ready ?? (!start.error && <Skeleton className="h-40 w-full" />)}
            </Panel>
          )}
          {chat.map((a) => <div key={a.id} className="space-y-3"><Question>{a.question}</Question><AnswerCard a={a} onRated={(h) => rated(a.id, h)} /></div>)}
          {asking && <div className="space-y-3"><Question>{asking}</Question><Thinking ai={!!ai} /></div>}
          {error && <Notice>{error}</Notice>}
          {!empty && !asking && ready}
          <div ref={end} />
          <div className="sticky bottom-[calc(var(--foot,0px)+12px)] z-10">
            <div className="panel solid !p-3">
              <AskBar onAsk={(q) => ask({ question: q }, q)} busy={!!asking} disabled={!ai} autoFocus={!!ai} placeholder={ai ? (chat.length ? 'Ask on' : 'Which customer owes me the most?') : 'Connect an AI to ask in your own words'} />
              {ai && <p className="mt-2 px-1 text-xs text-muted">Your question and the figures behind the answer go to {ai}, the AI account of {s.branding.name}. Phone numbers and addresses don&apos;t.</p>}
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
                <button type="button" disabled={!!asking} onClick={() => open(a)} className={`w-full rounded-ctl px-2 py-2 text-left hover:bg-surface-2 ${chat[0]?.chatId === a.chatId ? 'bg-brand-soft' : ''}`}>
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
