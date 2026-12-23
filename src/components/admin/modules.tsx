/** Switch parts of Atlas on or off for the whole business. Nothing is deleted when one goes off. */
'use client';
import { useEffect, useState } from 'react';
import { Confirm, Notice, Panel, Select, Skeleton, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Module { key: string; name: string; enabled: boolean; requires: string[]; requiredBy: string[] }
const PRESETS = { distributor: 'Distributor', transport: 'Transport company', manufacturer: 'Manufacturer', retailer: 'Retailer' };

export function Modules({ readOnly }: { readOnly: boolean }) {
  const s = useSession();
  const toast = useToast();
  const [modules, setModules] = useState<Module[]>();
  const [loadError, setLoadError] = useState('');
  const [asking, setAsking] = useState<{ off: Module } | { preset: keyof typeof PRESETS } | null>(null);
  const { busy, error, setError, run } = useSave();
  useEffect(() => {
    api('/settings/modules').then(setModules, (e) => setLoadError(e.message));
  }, []);

  const send = (path: string, method: string, body: object, said: string) =>
    run(async () => {
      setModules(await api(path, { method, body }));
      setAsking(null);
      await s.reloadBranding(); // the side menu follows
      toast(said);
    });
  const set = (m: Module, enabled: boolean) => send(`/settings/modules/${m.key}`, 'PATCH', { enabled }, `${m.name} switched ${enabled ? 'on' : 'off'}.`);
  const names = (keys: string[], on: boolean) => modules!.filter((m) => keys.includes(m.key) && m.enabled === on).map((m) => m.name).join(', ');
  const ask = (what: NonNullable<typeof asking>) => {
    setError('');
    setAsking(what);
  };

  if (loadError) return <Notice>{loadError}</Notice>;
  if (!modules) return <Skeleton className="h-64 w-full" />;
  return (
    <div className="space-y-4">
      {error && !asking && <Notice>{error}</Notice>}
      {!readOnly && (
        <Panel title="Start from a type of business">
          <div className="max-w-xs">
            <Select aria-label="Type of business" value="" onChange={(e) => ask({ preset: e.target.value as keyof typeof PRESETS })}>
              <option value="" disabled>Choose…</option>
              {Object.entries(PRESETS).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
            </Select>
          </div>
        </Panel>
      )}
      <Panel title="Modules">
        <div className="space-y-5">
          {modules.map((m) => {
            const missing = names(m.requires, false);
            const users = names(m.requiredBy, true);
            const help = m.enabled ? users && `Needed by ${users}` : missing && `Switch on first: ${missing}`;
            return <Switch key={m.key} label={m.name} help={help || undefined} checked={m.enabled} disabled={readOnly || busy || !!(m.enabled ? users : missing)} onChange={(on) => (on ? set(m, true) : ask({ off: m }))} />;
          })}
        </div>
      </Panel>
      <Confirm
        open={!!asking}
        onClose={() => setAsking(null)}
        onConfirm={() => asking && ('off' in asking ? set(asking.off, false) : send('/settings/preset', 'POST', { preset: asking.preset }, `Modules set for a ${PRESETS[asking.preset].toLowerCase()}.`))}
        title={asking && 'preset' in asking ? `Use the ${PRESETS[asking.preset].toLowerCase()} modules?` : `Switch off ${asking && 'off' in asking ? asking.off.name : ''}?`}
        confirmLabel={asking && 'preset' in asking ? 'Use these modules' : 'Switch off'}
        danger={!!asking && 'off' in asking}
        busy={busy}
      >
        <p>{asking && 'preset' in asking ? 'Modules this type of business uses go on and all the others go off, for everyone. Nothing is deleted.' : 'Its screens disappear for everyone in your business. Nothing is deleted, and you can switch it on again.'}</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </div>
  );
}
