/** One line to type a question in. Enter sends it. */
'use client';
import { ArrowUp, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button, Input } from '@/components/ui';

export function AskBar({ onAsk, busy, disabled, placeholder = 'Ask anything about your business', autoFocus }: { onAsk: (question: string) => void; busy?: boolean; disabled?: boolean; placeholder?: string; autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const ready = text.trim().length > 1 && !busy && !disabled;
  return (
    <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (ready) { onAsk(text.trim()); setText(''); } }}>
      <div className="min-w-0 flex-1"><Input aria-label="Your question" icon={<Sparkles />} placeholder={placeholder} maxLength={500} autoComplete="off" autoFocus={autoFocus} disabled={disabled} value={text} onChange={(e) => setText(e.target.value)} /></div>
      <Button type="submit" busy={busy} disabled={!ready} aria-label="Ask"><ArrowUp aria-hidden className="h-4 w-4" /></Button>
    </form>
  );
}
