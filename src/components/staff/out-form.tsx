/** Going out of office without leave: a training, a site visit, a sick morning. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { FormDrawer, Input, Segmented, Switch, Textarea, useToast, type Option } from '@/components/ui';
import { api } from '@/lib/api';
import { todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { PersonSelect } from './bits';
import { LeaveSetup } from './types';
import { staffChanged, useWorkplace } from './workplace';

export function OutForm({ onClose }: { onClose: () => void }) {
  const w = useWorkplace();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [today] = useState(() => todayIn(w.timezone));
  const needed = useGet<LeaveSetup>(`${w.api}/leave-setup`).data?.reliefRequired;
  const { f, set, bind, dirty } = useForm({ startsOn: today, endsOn: today, until: 'day' as 'day' | 'open', note: '', passWork: true });
  const [relief, setRelief] = useState<Option | null>(null);
  const save = () =>
    run(async () => {
      await api(`${w.api}/out`, { method: 'POST', body: { startsOn: f.startsOn, endsOn: f.until === 'open' ? null : f.endsOn, reliefId: relief?.id ?? null, passWork: f.passWork, note: text(f.note) } });
      toast(f.startsOn === today ? 'You are out of office.' : 'Planned.');
      staffChanged();
      onClose();
    });
  return (
    <FormDrawer title="Go out of office" submitLabel={f.startsOn === today ? 'Go out of office' : 'Plan it'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <p className="text-sm text-muted">For a training, a visit or a short time away. Days off come out of your leave: use Ask for leave for those.</p>
      <Input label="From" type="date" required min={today} value={f.startsOn} onChange={(e) => set({ startsOn: e.target.value, ...(f.endsOn < e.target.value && { endsOn: e.target.value }) })} />
      <div className="space-y-3">
        <p className="text-sm font-medium text-fg">Until</p>
        <Segmented label="Until" value={f.until} onChange={(until) => set({ until })} items={[{ value: 'day', label: 'A day I choose' }, { value: 'open', label: 'I say I am back' }]} />
        {f.until === 'day' && <Input label="Last day" type="date" required min={f.startsOn} {...bind('endsOn')} />}
      </div>
      <PersonSelect label="Who takes over?" none={needed ? undefined : 'Nobody'} required={needed} value={relief} onChange={setRelief} help="Leave requests of your people go to them too. They get no extra permissions." />
      {relief && !w.atlas && <Switch label="Pass my open tasks to them" help="Also new ones that come in. What isn't finished comes back to you afterwards." checked={f.passWork} onChange={(passWork) => set({ passWork })} />}
      <Textarea label="Note for them" rows={3} maxLength={300} {...bind('note')} />
    </FormDrawer>
  );
}
