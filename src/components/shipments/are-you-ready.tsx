/** On the customer's page, before it leaves: will somebody be there to receive it? One tap for yes. */
'use client';
import { useState } from 'react';
import { Button, ChoiceChips, Input, Notice, Panel, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { text, useSave } from '@/lib/records';

export interface Ready { answer: 'yes' | 'another_day' | 'wrong_address' | null; day: string | null; today: string }
const next = (d: string) => new Date(new Date(d).getTime() + 86_400_000).toISOString().slice(0, 10);

export function AreYouReady({ path, ready, dueBy, onSaved }: { path: string; ready: Ready; dueBy: string | null; onSaved: () => void }) {
  const { busy, error, setError, run } = useSave();
  const [changing, setChanging] = useState(false);
  const [answer, setAnswer] = useState('');
  const [on, setOn] = useState('');
  const [note, setNote] = useState('');
  const send = (body: object) => run(async () => { await api(path, { method: 'POST', body }); setChanging(false); setAnswer(''); onSaved(); });
  if (ready.answer && !changing) {
    return (
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-fg">
          <p role="status">{ready.answer === 'yes' ? 'Thank you. You said somebody will be there.' : ready.answer === 'another_day' ? `Thank you. You asked for ${day(ready.day!)}. We will confirm it.` : 'Thank you. We will look at the address you gave.'}</p>
          <Button size="sm" variant="secondary" onClick={() => setChanging(true)}>Change my answer</Button>
        </div>
      </Panel>
    );
  }
  return (
    <Panel title={dueBy ? `Will somebody be there on ${day(dueBy)}?` : 'Will somebody be there to receive it?'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) void send({ answer, day: answer === 'another_day' ? on : undefined, note: text(note) ?? undefined }); }}>
        <Button size="lg" type="button" className="w-full" busy={busy && !answer} onClick={() => { setAnswer(''); void send({ answer: 'yes' }); }}>Yes, somebody will be there</Button>
        <ChoiceChips label="Something else" value={answer} onChange={(a) => { setAnswer(a); setError(''); }} items={[{ value: 'another_day', label: 'Another day' }, { value: 'wrong_address', label: 'The address is wrong' }]} />
        {answer === 'another_day' && <Input label="Which day?" type="date" required min={next(ready.today)} value={on} onChange={(e) => setOn(e.target.value)} />}
        {answer && <Textarea label={answer === 'wrong_address' ? 'The right address' : 'Want to add something?'} required={answer === 'wrong_address'} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />}
        {error && <Notice>{error}</Notice>}
        {answer && <Button type="submit" variant="secondary" size="lg" className="w-full" busy={busy}>Send my answer</Button>}
      </form>
    </Panel>
  );
}
