/** Words somebody has to agree to, the box they tick, and the button that goes on. The words come from the API; the box starts empty. */
'use client';
import { ReactNode, useState } from 'react';
import { Button, Checkbox, Notice, Panel } from '@/components/ui';
import { useSave } from '@/lib/records';

/** What the API asks: GET /consent/:kind, a delivery link, an AI service. */
export interface ConsentWords { kind: string; version: number; title: string; body: string; note: string }

export function ConsentText({ words }: { words: ConsentWords }) {
  return <div className="whitespace-pre-line break-words text-sm leading-relaxed text-fg">{words.body}</div>;
}

export function ConsentBox({ words, label, go, onAgree, more }: { words: ConsentWords; label: string; go: string; onAgree: () => Promise<unknown>; more?: ReactNode }) {
  const [ticked, setTicked] = useState(false);
  const { busy, error, run } = useSave();
  return (
    <Panel title={words.title}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ticked) run(async () => { await onAgree(); }); }}>
        {words.note && <Notice tone="info">{`What is new: ${words.note}`}</Notice>}
        <div className="max-h-[50vh] overflow-y-auto pr-1" tabIndex={0} role="region" aria-label={words.title}><ConsentText words={words} /></div>
        <div className="border-t border-line pt-4"><Checkbox label={label} checked={ticked} onChange={(e) => setTicked(e.target.checked)} /></div>
        {error && <Notice>{error}</Notice>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" busy={busy} disabled={!ticked}>{go}</Button>
          {more}
        </div>
      </form>
    </Panel>
  );
}
