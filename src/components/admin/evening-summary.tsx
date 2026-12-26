/** Settings, Business: the owners' evening summary. */
'use client';
import { useState } from 'react';
import { Notice, Panel, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { Organisation } from './types';

export function EveningSummary({ org, readOnly }: { org: Organisation; readOnly: boolean }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [f, setF] = useState({ eveningSummary: org.settings.eveningSummary ?? false, eveningAt: org.settings.eveningAt ?? 19 });
  const save = (next: typeof f) =>
    run(async () => {
      await api('/settings/organisation', { method: 'PATCH', body: { settings: next } });
      setF(next);
      toast(next.eveningSummary ? `The owners get it every evening from ${next.eveningAt}:00.` : 'Evening summary switched off.');
    });
  return (
    <Panel>
      <div className="space-y-4">
        {error && <Notice>{error}</Notice>}
        <Switch checked={f.eveningSummary} disabled={readOnly || busy} onChange={(v) => save({ ...f, eveningSummary: v })} label="Evening summary for the owners" help="What went out, what is late or missing, and what waits for a decision. In the app and by email. Nothing is sent on a day without anything to tell." />
        {f.eveningSummary && <div className="sm:w-60"><Select label="From" disabled={readOnly || busy} value={String(f.eveningAt)} onChange={(e) => save({ ...f, eveningAt: Number(e.target.value) })}>{Array.from({ length: 9 }, (_, i) => i + 15).map((h) => <option key={h} value={h}>{h}:00</option>)}</Select></div>}
      </div>
    </Panel>
  );
}
