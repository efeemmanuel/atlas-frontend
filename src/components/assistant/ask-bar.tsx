/** One line to type or say a question in. Enter sends it. */
'use client';
import { ArrowUp, MessageCircleQuestion } from 'lucide-react';
import { useState } from 'react';
import { Button, Input } from '@/components/ui';
import { Speak } from './tools';

export function AskBar({ onAsk, busy, placeholder = 'Ask anything about your business', autoFocus }: { onAsk: (question: string) => void; busy?: boolean; placeholder?: string; autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const ready = text.trim().length > 1 && !busy;
  return (
    <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (ready) { onAsk(text.trim()); setText(''); } }}>
      <div className="min-w-0 flex-1"><Input aria-label="Your question" icon={<MessageCircleQuestion />} placeholder={placeholder} maxLength={500} autoComplete="off" autoFocus={autoFocus} value={text} onChange={(e) => setText(e.target.value)} /></div>
      <Speak label="Ask by speaking" disabled={busy} onWords={(said) => setText(`${text} ${said}`.trim().slice(0, 500))} />
      <Button type="submit" busy={busy} disabled={!ready} aria-label="Ask"><ArrowUp aria-hidden className="h-4 w-4" /></Button>
    </form>
  );
}
