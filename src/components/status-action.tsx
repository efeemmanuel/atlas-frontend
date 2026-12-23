/** Activate / Deactivate for a record. Deactivating asks first. */
'use client';
import { useState } from 'react';
import { Button, Confirm, Notice, useToast } from './ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';

export function StatusAction({ path, name, active, explain, onDone }: { path: string; name: string; active: boolean; explain: string; onDone: () => void }) {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const { busy, error, setError, run } = useSave();
  const change = (action: 'activate' | 'deactivate') =>
    run(async () => {
      await api(`${path}/${action}`, { method: 'POST' });
      toast(`${name} ${action}d.`);
      onDone();
    });

  if (!active)
    return (
      <div className="flex items-center gap-2">
        <Button variant="secondary" busy={busy} onClick={() => change('activate')}>Activate</Button>
        {error && <span role="alert" className="text-xs text-bad">{error}</span>}
      </div>
    );
  return (
    <>
      <Button variant="ghost" onClick={() => { setError(''); setAsking(true); }}>Deactivate</Button>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={() => change('deactivate')} title={`Deactivate ${name}?`} confirmLabel="Deactivate" danger busy={busy}>
        <p>{explain}</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}
