/** Connect a service, change its details, or only replace its key. Saved keys are never shown again. */
'use client';
import { useState } from 'react';
import { Checkbox, FormDialog, Input, useToast } from '@/components/ui';
import { ConsentText } from '@/components/consent/consent-box';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { FIELDS, FullService, integrationsChanged } from './types';

export function ConnectForm({ service: x, onlyKey, onClose, onDone }: { service: FullService; onlyKey?: boolean; onClose: () => void; onDone: (saved: FullService) => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [settings, setSettings] = useState<Record<string, string>>(x.connection?.settings ?? {});
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const saved = !!x.connection;
  const typed = x.secrets.some((k) => secrets[k]?.trim());
  const filled = (keys: string[], from: Record<string, string>) => Object.fromEntries(keys.filter((k) => from[k]?.trim()).map((k) => [k, from[k].trim()]));
  const save = () =>
    run(async () => {
      const got = await api<FullService>(`/integrations/${x.key}`, { method: 'PUT', body: { settings: filled([...x.settings, ...(x.optionalSettings ?? [])], settings), ...(typed && { secrets: filled(x.secrets, secrets) }), ...(x.consent && { agreed: x.consent.version }) } });
      integrationsChanged();
      const { live, lastTestOk } = got.connection!;
      if (lastTestOk === false) toast(`${x.label} saved, but it did not accept these details.`, 'bad');
      else toast(live ? `${x.label} is connected and in use.` : `${x.label} saved. ${lastTestOk ? 'Switch it on when you are ready.' : 'Test it next.'}`);
      onDone(got);
    });
  return (
    <FormDialog title={onlyKey ? `Replace the ${x.label} key` : saved ? `Change ${x.label}` : `Connect ${x.label}`} submitLabel={onlyKey ? 'Replace key' : saved ? 'Save' : 'Connect'} onClose={onClose} onSubmit={save} busy={busy} error={error}>
      {!onlyKey && [...x.settings, ...(x.optionalSettings ?? [])].map((k) => (
        <Input key={k} label={FIELDS[k] ?? k} type={k === 'fromEmail' ? 'email' : 'text'} required={x.settings.includes(k)} help={x.settings.includes(k) ? undefined : 'Optional'} placeholder={x.example?.[k]} value={settings[k] ?? ''} onChange={(e) => setSettings({ ...settings, [k]: e.target.value })} />
      ))}
      {x.secrets.map((k) => (
        <Input key={k} label={FIELDS[k] ?? k} type="password" autoComplete="new-password" required={onlyKey || !saved || typed} help={saved && !onlyKey ? `Leave blank to keep the saved one (${x.connection!.secretHint[k] ?? 'saved'})` : undefined} value={secrets[k] ?? ''} onChange={(e) => setSecrets({ ...secrets, [k]: e.target.value })} />
      ))}
      {x.consent && (
        <div className="space-y-3 rounded-ctl border border-line bg-surface-2 p-4">
          <p className="text-sm font-medium text-fg">{x.consent.title}</p>
          <ConsentText words={x.consent} />
          <Checkbox required label={`I agree that this may go to ${x.label}`} />
        </div>
      )}
      <p className="text-xs text-muted">Keys are stored encrypted and never shown again.{x.connection?.live && x.canCheck && ' This service is in use, so new details are only saved if they work.'}</p>
    </FormDialog>
  );
}
