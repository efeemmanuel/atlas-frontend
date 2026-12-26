/** On the page of the receiver, or of the client who answers for them: will somebody be there? One tap for yes; otherwise who receives it, who to leave it with, or when they leave. Also while it is on the way. */
'use client';
import { useState } from 'react';
import { Button, ChoiceChips, Input, Notice, Panel, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { clock, day } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import type { Answer } from './types';

export interface Ready { answer: Answer | null; day: string | null; note: string | null; person: string | null; before: string | null; today: string; /** It is on the way already. */ left: boolean }
const next = (d: string) => new Date(new Date(d).getTime() + 86_400_000).toISOString().slice(0, 10);

function said(r: Ready, zone: string, code: boolean, client: boolean) {
  const give = code ? ' Send them the code: the rider asks for it when the goods are in their hands.' : '';
  switch (r.answer!) {
    case 'yes': return 'Thank you. You said somebody will be there.';
    case 'someone_else': return `Thank you. The rider knows that ${r.person} receives it.${give}`;
    case 'leave_with': return `Thank you. The rider reads: “${r.note}”.${give}`;
    case 'before': return `Thank you. We know that ${client ? 'they leave' : 'you leave'} at ${clock(r.before!, zone)}, and try to come before that.`;
    case 'another_day': return `Thank you. You asked for ${day(r.day!)}. We will confirm it.`;
    case 'wrong_address': return 'Thank you. We will look at the address.';
  }
}

export function AreYouReady({ path, ready, dueBy, zone, code, client = false, onSaved }: { client?: boolean; path: string; ready: Ready; dueBy: string | null; zone: string; /** They have a code to give to the rider. */ code: boolean; onSaved: () => void }) {
  const { busy, error, setError, run } = useSave();
  const [changing, setChanging] = useState(false);
  const [answer, setAnswer] = useState<Answer | ''>('');
  const { f, bind } = useForm({ on: '', note: '', person: '', phone: '', time: '' });
  const send = (body: object) => run(async () => { await api(path, { method: 'POST', body }); setChanging(false); setAnswer(''); onSaved(); });
  if (ready.answer && !changing) {
    return (
      <Panel>
        <div className="flex flex-col items-start gap-3 text-sm text-fg sm:flex-row sm:items-center sm:justify-between">
          <p role="status" className="min-w-0">{said(ready, zone, code, client)}</p>
          <Button size="sm" variant="secondary" className="shrink-0" onClick={() => setChanging(true)}>Change my answer</Button>
        </div>
      </Panel>
    );
  }
  const submit = () => void send({
    answer, note: text(f.note) ?? undefined,
    ...(answer === 'another_day' && { day: f.on }), ...(answer === 'someone_else' && { person: f.person.trim(), personPhone: f.phone.trim() }), ...(answer === 'before' && { time: f.time }),
  });
  const note = answer === 'wrong_address' ? 'The right address' : answer === 'leave_with' ? 'Who can we leave it with?' : 'Want to add something?';
  return (
    <Panel title={ready.left ? 'Will somebody be there?' : dueBy ? `Will somebody be there on ${day(dueBy)}?` : 'Will somebody be there to receive it?'}>
      {client && <p className="mb-4 text-sm text-muted">Ask your customer first. The rider sees your answer.</p>}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy && answer) submit(); }}>
        <Button size="lg" type="button" className="w-full" busy={busy && !answer} onClick={() => { setAnswer(''); void send({ answer: 'yes' }); }}>Yes, somebody will be there</Button>
        <ChoiceChips label="If not" value={answer} onChange={(a) => { setAnswer(a as Answer); setError(''); }} items={[
          { value: 'someone_else', label: 'Somebody else receives it' }, { value: 'leave_with', label: 'Leave it with the gate or a neighbour' }, { value: 'before', label: client ? 'They are going out soon' : 'I am going out soon' },
          { value: 'another_day', label: 'Another day' }, { value: 'wrong_address', label: 'The address is wrong' },
        ]} />
        {answer === 'someone_else' && <div className="grid gap-4 sm:grid-cols-2"><Input label="Their name" required maxLength={150} {...bind('person')} /><Input label="Their phone" type="tel" required maxLength={20} {...bind('phone')} /></div>}
        {answer === 'before' && <Input label={client ? 'What time do they leave?' : 'What time do you leave?'} type="time" required {...bind('time')} />}
        {answer === 'another_day' && <Input label="Which day?" type="date" required min={next(ready.today)} {...bind('on')} />}
        {answer && <Textarea label={note} required={answer === 'wrong_address' || answer === 'leave_with'} rows={2} maxLength={300} placeholder={answer === 'leave_with' ? 'The security man at the gate' : undefined} {...bind('note')} />}
        {error && <Notice>{error}</Notice>}
        {answer && <Button type="submit" variant="secondary" size="lg" className="w-full" busy={busy}>Send my answer</Button>}
      </form>
    </Panel>
  );
}
