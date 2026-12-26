/** Settings, Atlas helps you: what the owners get told by themselves, in the morning and in the evening. */
'use client';
import { Select, Switch } from '@/components/ui';
import type { TopicProps } from './ways';

const EACH = [
  { on: 'morningMessage', at: 'morningAt', hours: [5, 6, 7, 8, 9, 10, 11], name: 'Morning message', when: 'morning', help: 'How many deliveries wait today, which have no rider, who still has cash and who is late to pay.' },
  { on: 'eveningSummary', at: 'eveningAt', hours: [15, 16, 17, 18, 19, 20, 21, 22, 23], name: 'Evening summary', when: 'evening', help: 'What went out, what is late or missing, what was closed without its code, and what waits for a decision.' },
] as const;

export function OwnerMessages({ o, save, off }: TopicProps) {
  return EACH.map((m) => {
    const said = (hour: number) => `The owners get it every ${m.when} from ${hour}:00.`;
    return (
      <div key={m.on} className="space-y-3">
        <Switch checked={o[m.on]} disabled={off} onChange={(v) => save({ [m.on]: v, [m.at]: o[m.at] }, v ? said(o[m.at]) : `${m.name} switched off.`)} label={`${m.name} for the owners`} help={`${m.help} In the app and by email, and only when there is something to tell.`} />
        {o[m.on] && <div className="sm:w-60"><Select label="From" aria-label={`${m.name} from`} disabled={off} value={String(o[m.at])} onChange={(e) => save({ [m.at]: Number(e.target.value) }, said(Number(e.target.value)))}>{m.hours.map((h) => <option key={h} value={h}>{h}:00</option>)}</Select></div>}
      </div>
    );
  });
}
