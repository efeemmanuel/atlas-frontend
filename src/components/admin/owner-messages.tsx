/** Settings, Business: what the owners get told by themselves, in the morning and in the evening. */
'use client';
import { useState } from 'react';
import { Notice, Panel, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { Organisation } from './types';

const EACH = [
  { on: 'morningMessage', at: 'morningAt', hours: [5, 6, 7, 8, 9, 10, 11], usual: 7, label: 'Morning message for the owners', when: 'morning', help: 'How many deliveries wait today, which have no rider, who still has cash and who is late to pay. In the app and by email. Nothing is sent when there is nothing to tell.' },
  { on: 'eveningSummary', at: 'eveningAt', hours: [15, 16, 17, 18, 19, 20, 21, 22, 23], usual: 19, label: 'Evening summary for the owners', when: 'evening', help: 'What went out, what is late or missing, and what waits for a decision. In the app and by email. Nothing is sent on a day without anything to tell.' },
] as const;

export function OwnerMessages({ org, readOnly }: { org: Organisation; readOnly: boolean }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const o = org.settings;
  const [f, setF] = useState({ morningMessage: o.morningMessage ?? true, morningAt: o.morningAt ?? 7, eveningSummary: o.eveningSummary ?? false, eveningAt: o.eveningAt ?? 19 });
  const save = (change: Partial<typeof f>, said: string) =>
    run(async () => {
      await api('/settings/organisation', { method: 'PATCH', body: { settings: change } });
      setF((x) => ({ ...x, ...change }));
      toast(said);
    });
  return (
    <Panel>
      <div className="space-y-5">
        {error && <Notice>{error}</Notice>}
        {EACH.map((m) => {
          const said = (hour: number) => `The owners get it every ${m.when} from ${hour}:00.`;
          return (
            <div key={m.on} className="space-y-3">
              <Switch checked={f[m.on]} disabled={readOnly || busy} onChange={(v) => save({ [m.on]: v, [m.at]: f[m.at] }, v ? said(f[m.at]) : `${m.label.split(' for')[0]} switched off.`)} label={m.label} help={m.help} />
              {f[m.on] && <div className="sm:w-60"><Select label="From" aria-label={`${m.label.split(' for')[0]} from`} disabled={readOnly || busy} value={String(f[m.at])} onChange={(e) => save({ [m.at]: Number(e.target.value) }, said(Number(e.target.value)))}>{m.hours.map((h) => <option key={h} value={h}>{h}:00</option>)}</Select></div>}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
