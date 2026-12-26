/** What was asked and answered, with the one that is on its way. `onFull`: inside the quick chat, where a wide table shows its first columns and this opens the page with all of them. */
'use client';
import { useEffect, useRef } from 'react';
import { Notice } from '@/components/ui';
import { useSession } from '@/lib/session';
import { AnswerCard, Question, Thinking } from './answer';
import { useChat } from './chat';

export function Conversation({ ai, onFull }: { ai: boolean; onFull?: () => void }) {
  const small = !!onFull;
  const c = useChat(), { motion } = useSession();
  const last = useRef<HTMLDivElement>(null);
  const n = c.list.length + (c.asking ? 1 : 0);
  // The newest question on top, its answer under it.
  useEffect(() => {
    if (n) last.current?.scrollIntoView({ behavior: motion ? 'smooth' : 'auto', block: 'start' });
  }, [n, motion]);
  return (
    <div className={small ? 'space-y-4' : 'space-y-5'}>
      {c.list.map((a, i) => (
        <div key={a.id} ref={i === n - 1 ? last : undefined} className={`space-y-3 ${small ? '' : 'scroll-mt-[var(--top)]'}`}>
          <Question>{a.question}</Question>
          <AnswerCard a={a} onFull={onFull} typing={c.fresh === a.id} onTyped={c.typed} onRated={(h) => c.rated(a.id, h)} />
        </div>
      ))}
      {c.asking && <div ref={last} className={`space-y-3 ${small ? '' : 'scroll-mt-[var(--top)]'}`}><Question>{c.asking}</Question><Thinking ai={ai} /></div>}
      {c.error && <Notice>{c.error}</Notice>}
    </div>
  );
}
