/** The conversation with Ask Atlas. Kept in the frame, so it goes along to every screen: the quick chat, the full page, the dashboard and the search all talk in the same one. */
'use client';
import { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Answer } from './types';

type What = { question: string } | { ready: string };
interface Chat {
  list: Answer[];
  /** The question that waits for its answer. */
  asking: string;
  error: string;
  /** The answer that came just now: it types itself out, once. */
  fresh: string | null;
  typed: () => void;
  ask: (what: What, text: string) => void;
  /** Goes on with an earlier one. */
  open: (chatId: string) => void;
  clear: () => void;
  rated: (id: string, helpful: boolean) => void;
}
const Context = createContext<Chat | null>(null);

export function useChat() {
  const c = useContext(Context);
  if (!c) throw new Error('useChat must be used inside <ChatProvider>');
  return c;
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const { branchId, motion } = useSession();
  const [list, setList] = useState<Answer[]>([]);
  const [asking, setAsking] = useState('');
  const [error, setError] = useState('');
  const [fresh, setFresh] = useState<string | null>(null);
  const busy = useRef(false);
  const chatId = list.at(-1)?.chatId;

  const ask = useCallback(async (what: What, text: string) => {
    if (busy.current) return;
    busy.current = true;
    setAsking(text);
    setError('');
    try {
      const a = await api<Answer>('/assistant/ask', { method: 'POST', body: { ...what, ...(chatId && { chatId }), ...(branchId && { branchId }) } });
      setList((l) => [...l, a]);
      setFresh(motion && a.answer ? a.id : null);
    } catch (e) {
      setError((e as Error).message);
    }
    busy.current = false;
    setAsking('');
  }, [chatId, branchId, motion]);

  const value = useMemo<Chat>(() => ({
    list, asking, error, fresh, ask,
    typed: () => setFresh(null),
    open: (id) => { api<Answer[]>(`/assistant/questions?chatId=${id}`).then((l) => { setFresh(null); setList(l.reverse()); setError(''); }, (e) => setError(e.message)); },
    clear: () => { setFresh(null); setList([]); setError(''); },
    rated: (id, helpful) => setList((l) => l.map((x) => (x.id === id ? { ...x, helpful } : x))),
  }), [list, asking, error, fresh, ask]);
  return <Context value={value}>{children}</Context>;
}
