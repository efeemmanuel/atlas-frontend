/** The outside services a business connects: email, SMS, file storage and AI. Keys go in and are never shown again. */
'use client';
import { Bot, HardDrive, LucideIcon, Mail, MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Confirm, Fact, Facts, FormDialog, Input, Notice, PageHeader, Panel, Select, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

type Kind = 'email' | 'sms' | 'storage' | 'ai';
interface Provider { key: string; kind: Kind; label: string; settings: string[]; optionalSettings?: string[]; secrets: string[]; example?: Record<string, string> }
interface Integration { kind: Kind; source: 'business' | 'platform' | null; provider: string | null; settings: Record<string, string> | null; secretHint: Record<string, string> | null; lastTestedAt: string | null; lastTestOk: boolean | null }

const KINDS: { kind: Kind; title: string; icon: LucideIcon; about: string }[] = [
  { kind: 'email', title: 'Email', icon: Mail, about: 'Sends invitations, password resets and delivery updates.' },
  { kind: 'sms', title: 'SMS', icon: MessageSquare, about: 'Sends delivery codes and updates to customers.' },
  { kind: 'storage', title: 'File storage', icon: HardDrive, about: 'Keeps photos, logos and documents.' },
  { kind: 'ai', title: 'AI', icon: Bot, about: 'Reads customer messages and paperwork.' },
];
const FIELDS: Record<string, string> = { fromEmail: 'Send from (email)', fromName: 'Sender name', token: 'Token', apiKey: 'API key', apiSecret: 'API secret', senderId: 'Sender ID', username: 'Username', cloudName: 'Cloud name', folder: 'Folder', model: 'Model' };

export default function IntegrationsPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [list, setList] = useState<Integration[]>();
  const [error, setError] = useState('');
  const load = useCallback(() => api('/integrations').then(setList, (e) => setError(e.message)), []);
  useEffect(() => {
    load();
    api('/integrations/providers').then(setProviders, (e) => setError(e.message));
  }, [load]);
  return (
    <div>
      <PageHeader title="Integrations" subtitle="The outside services your business uses. Keys are stored encrypted and never shown again." />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {KINDS.map((k) => {
          const i = list?.find((x) => x.kind === k.kind);
          return i ? <Service key={k.kind} {...k} integration={i} providers={providers.filter((p) => p.kind === k.kind)} reload={load} /> : !error && <Panel key={k.kind} title={k.title}><Skeleton className="h-24 w-full" /></Panel>;
        })}
      </div>
    </div>
  );
}

function Service({ kind, title, icon: Icon, about, integration: i, providers, reload }: (typeof KINDS)[number] & { integration: Integration; providers: Provider[]; reload: () => Promise<unknown> }) {
  const s = useSession();
  const toast = useToast();
  const test = useSave();
  const removing = useSave();
  const [open, setOpen] = useState<'connect' | 'sms' | 'remove' | null>(null);
  const own = i.source === 'business';
  const provider = providers.find((p) => p.key === i.provider);
  const runTest = (to?: string) =>
    test.run(async () => {
      try {
        const r = await api(`/integrations/${kind}/test`, { method: 'POST', body: to ? { to } : {} });
        toast(r.to ? `${title} works. Sent to ${r.to}.` : `${title} works.`);
        setOpen(null);
      } finally {
        await reload();
      }
    });
  const remove = () =>
    removing.run(async () => {
      await api(`/integrations/${kind}`, { method: 'DELETE' });
      await reload();
      setOpen(null);
      toast(`${title} disconnected.`);
    });

  return (
    <Panel title={<span className="flex items-center gap-2"><Icon className="h-4 w-4 text-muted" aria-hidden />{title}</span>} action={<Badge tone={own ? 'ok' : i.source ? 'info' : 'neutral'}>{own ? 'Connected' : i.source ? 'Platform default' : 'Not connected'}</Badge>}>
      <section aria-label={title} className="space-y-4">
        <p className="text-sm text-muted">{about}</p>
        {test.error && open !== 'sms' && <Notice>{test.error}</Notice>}
        {own && (
          <Facts>
            <Fact label="Provider">{provider?.label ?? i.provider}</Fact>
            {Object.entries(i.settings ?? {}).map(([k, v]) => <Fact key={k} label={FIELDS[k] ?? k}>{v}</Fact>)}
            {Object.entries(i.secretHint ?? {}).map(([k, v]) => <Fact key={k} label={FIELDS[k] ?? k}>{v}</Fact>)}
          </Facts>
        )}
        {own && i.lastTestedAt && <p className={`text-xs ${i.lastTestOk ? 'text-ok' : 'text-bad'}`}>{i.lastTestOk ? 'Worked' : 'Failed'} when tested {when(i.lastTestedAt, s.branding.timezone)}</p>}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={i.source ? 'secondary' : 'primary'} disabled={!providers.length} aria-label={`${own ? 'Change' : 'Connect'} ${title}`} onClick={() => setOpen('connect')}>{own ? 'Change' : 'Connect'}</Button>
          {i.source && <Button size="sm" variant="secondary" busy={test.busy} aria-label={`Test ${title}`} onClick={() => (kind === 'sms' ? setOpen('sms') : runTest())}>Test</Button>}
          {own && <Button size="sm" variant="ghost" aria-label={`Disconnect ${title}`} onClick={() => setOpen('remove')}>Disconnect</Button>}
        </div>
      </section>
      {open === 'connect' && <Connect kind={kind} title={title} integration={i} providers={providers} onClose={() => setOpen(null)} onDone={async () => { await reload(); setOpen(null); }} />}
      {open === 'sms' && <TestSms busy={test.busy} error={test.error} onClose={() => setOpen(null)} onSend={runTest} />}
      <Confirm open={open === 'remove'} onClose={() => setOpen(null)} onConfirm={remove} busy={removing.busy} title={`Disconnect ${title}?`} confirmLabel="Disconnect" danger>
        {removing.error || 'The saved key is deleted. If the platform has a default, that is used instead; otherwise this stops working until you connect again.'}
      </Confirm>
    </Panel>
  );
}

function Connect({ kind, title, integration: i, providers, onClose, onDone }: { kind: Kind; title: string; integration: Integration; providers: Provider[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const own = i.source === 'business';
  const [key, setKey] = useState((own && i.provider) || providers[0].key);
  const [settings, setSettings] = useState<Record<string, string>>((own && i.settings) || {});
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const p = providers.find((x) => x.key === key)!;
  const hasKey = own && key === i.provider; // its saved key can stay
  const typed = p.secrets.some((k) => secrets[k]?.trim());
  const save = () =>
    run(async () => {
      const filled = (keys: string[], from: Record<string, string>) => Object.fromEntries(keys.filter((k) => from[k]?.trim()).map((k) => [k, from[k].trim()]));
      await api(`/integrations/${kind}`, { method: 'PUT', body: { provider: key, settings: filled([...p.settings, ...(p.optionalSettings ?? [])], settings), ...(typed && { secrets: filled(p.secrets, secrets) }) } });
      toast(`${p.label} saved. Test it to make sure it works.`);
      onDone();
    });
  return (
    <FormDialog title={own ? `Change ${title}` : `Connect ${title}`} submitLabel="Save" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <Select label="Provider" value={key} onChange={(e) => { setKey(e.target.value); setSettings((own && e.target.value === i.provider && i.settings) || {}); setSecrets({}); }}>
        {providers.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
      </Select>
      {[...p.settings, ...(p.optionalSettings ?? [])].map((k) => (
        <Input key={`${key}-${k}`} label={FIELDS[k] ?? k} type={k === 'fromEmail' ? 'email' : 'text'} required={p.settings.includes(k)} help={p.settings.includes(k) ? undefined : 'Optional'} placeholder={p.example?.[k]} value={settings[k] ?? ''} onChange={(e) => setSettings({ ...settings, [k]: e.target.value })} />
      ))}
      {p.secrets.map((k) => (
        <Input key={`${key}-${k}`} label={FIELDS[k] ?? k} type="password" autoComplete="new-password" required={!hasKey || typed} help={hasKey ? 'Leave blank to keep the saved one' : undefined} value={secrets[k] ?? ''} onChange={(e) => setSecrets({ ...secrets, [k]: e.target.value })} />
      ))}
    </FormDialog>
  );
}

function TestSms({ busy, error, onClose, onSend }: { busy: boolean; error: string; onClose: () => void; onSend: (to: string) => void }) {
  const [to, setTo] = useState('');
  return (
    <FormDialog title="Send a test SMS" submitLabel="Send" onClose={onClose} onSubmit={() => onSend(to)} busy={busy} error={error}>
      <Input label="Phone number" type="tel" required maxLength={20} placeholder="0803 123 4567" value={to} onChange={(e) => setTo(e.target.value)} />
    </FormDialog>
  );
}
