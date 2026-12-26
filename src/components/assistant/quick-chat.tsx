/**
 * The small round button at the bottom right of every screen, and the quick chat it opens. Only for who may ask, and only once an AI is connected
 * (the full page answers without one). Not on the full page itself.
 */
'use client';
import { Maximize2, MessageSquarePlus, Sparkles } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Button, Corner, Notice, Skeleton } from '@/components/ui';
import { num } from '@/lib/format';
import { useWide } from '@/lib/look';
import { useSession } from '@/lib/session';
import { AskBar } from './ask-bar';
import { useChat } from './chat';
import { Conversation } from './conversation';
import { Spark } from './spark';
import { Tools } from './tools';
import { readyFor, Start, useAssistantRights } from './types';

export function QuickChat() {
  const path = usePathname();
  const { ask } = useAssistantRights();
  const tools = useGet<Tools>(ask ? '/assistant/tools' : null);
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  // An AI may have been connected, or taken away, on that screen: look again after it.
  const connecting = path.startsWith('/integrations'), { reload } = tools, was = useRef(connecting);
  useEffect(() => {
    if (was.current && !connecting) reload();
    was.current = connecting;
  }, [connecting, reload]);
  if (!ask || !tools.data?.orders.by || path === '/ask') return null;
  return (
    <>
      {!open && (
        // After closing, the keyboard is back where it was.
        <button type="button" autoFocus={closed} onClick={() => setOpen(true)} aria-label="Ask Atlas" className="ask-dot ai-spark fixed right-4 z-30 flex h-[52px] w-[52px] items-center justify-center rounded-full text-brand-fg shadow-lg outline-none transition hover:scale-105 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-bg md:right-6">
          <Sparkles aria-hidden className="h-[22px] w-[22px]" />
        </button>
      )}
      {open && <Panel path={path} onClose={() => { setOpen(false); setClosed(true); }} />}
    </>
  );
}

function Panel({ path, onClose }: { path: string; onClose: () => void }) {
  const s = useSession();
  const router = useRouter();
  const wide = useWide(768);
  const c = useChat();
  const start = useGet<Start>('/assistant');
  const { reload } = start, n = c.list.length, before = useRef(n);
  // How many questions are left changes with every answer.
  useEffect(() => {
    if (n > before.current) reload();
    before.current = n;
  }, [n, reload]);
  const x = start.data, left = x?.left, talks = !!x?.ai && !x.consent && (!left || left.used < left.of);
  const empty = !c.list.length && !c.asking;
  const ready = x && readyFor(path, x.ready).filter((r) => !c.list.some((a) => a.question === r.text)).slice(0, empty ? 4 : 2);
  const full = () => { router.push('/ask'); onClose(); };
  return (
    <Corner
      title="Ask Atlas" icon={<Spark size="sm" />} onClose={onClose}
      // On a phone it lies over the screen a link goes to.
      onLink={wide ? undefined : onClose}
      actions={<>
        {!empty && <Button variant="ghost" size="icon" aria-label="New question" disabled={!!c.asking} icon={<MessageSquarePlus className="h-4 w-4" />} onClick={c.clear} />}
        <Button variant="ghost" size="icon" aria-label="Open in Ask Atlas" icon={<Maximize2 className="h-4 w-4" />} onClick={full} />
      </>}
      footer={<>
        <AskBar onAsk={(q) => c.ask({ question: q }, q)} busy={!!c.asking} autoFocus placeholder={n ? 'Ask another question' : 'Ask anything about your business'} />
        {talks && <p className="mt-2 text-xs text-muted">Your question and the figures go to {x?.ai}, never phone numbers, addresses or codes.{left && ` ${num(left.of - left.used)} questions left this month.`}</p>}
        {left && left.used >= left.of && <p className="mt-2 text-xs text-muted">This month&apos;s {num(left.of)} AI questions are used up. Atlas still answers with the figures.</p>}
      </>}
    >
      {start.error && <Notice>{start.error}</Notice>}
      {x?.consent && <Notice tone="info">Somebody has to agree first to what goes to the AI. Until then Atlas answers with the figures only. <button type="button" className="font-medium text-brand hover:underline" onClick={full}>Open Ask Atlas</button></Notice>}
      {empty && <p className="text-[15px] font-medium text-fg">What do you want to know, {s.user.fullName.split(' ')[0]}?</p>}
      <Conversation ai={talks} onFull={full} />
      {!x && !start.error && empty && <Skeleton className="h-32 w-full" />}
      {!c.asking && !c.fresh && !!ready?.length && (
        <div className="flex flex-wrap gap-2">
          {ready.map((r) => <Button key={r.key} size="sm" variant="secondary" className="!h-auto min-h-9 !whitespace-normal py-1.5 text-left" onClick={() => c.ask({ ready: r.key }, r.text)}>{r.text}</Button>)}
        </div>
      )}
    </Corner>
  );
}
