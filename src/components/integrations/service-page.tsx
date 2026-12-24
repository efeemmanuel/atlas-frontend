/** One service: how far it is from being used, its details, whether it has been working, and who changed what. */
'use client';
import { MoreHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Confirm, Fact, Facts, FormDialog, Input, Menu, MenuItem, Notice, Panel, RecordPage, Steps, Timeline, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { HealthBadge, UseBadge } from './badges';
import { ConnectForm } from './connect-form';
import { FIELDS, FullService, integrationsChanged, KINDS, permissionFor, WHATSAPP_TEMPLATE } from './types';

const BACK = { href: '/integrations', label: 'Integrations' };
const SOURCE = { check: 'Checked by Atlas', test: 'Test', use: 'While in use' };
const CHANGES: Record<string, string> = {
  'integration.connected': 'Connected', 'integration.saved': 'Details saved', 'integration.changed': 'Details changed', 'integration.switched_on': 'Switched on',
  'integration.switched_off': 'Switched off', 'integration.removed': 'Removed',
};
const TEST = { email: 'Send a test email', sms: 'Send a test SMS', whatsapp: 'Send a test message', storage: 'Upload a test picture', ai: 'Ask a test question' };

export function ServicePage({ provider }: { provider: string }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [x, setX] = useState<FullService>();
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState<'form' | 'key' | 'to' | 'off' | 'remove' | null>(null);
  const [allChecks, setAllChecks] = useState(false);
  const [to, setTo] = useState('');
  const path = `/integrations/${encodeURIComponent(provider)}`;
  const load = useCallback(() => api<FullService>(path).then(setX, (e) => setLoadError(e.message)), [path]);
  useEffect(() => {
    load();
  }, [load]);

  const c = x?.connection;
  const kind = x && KINDS[x.kind];
  const may = !!x && s.can(permissionFor(x.kind));
  const zone = s.branding.timezone;
  const show = (what: NonNullable<typeof open>) => {
    setError('');
    setOpen(what);
  };
  const done = (got: FullService) => {
    setX(got);
    setOpen(null);
    integrationsChanged();
  };
  const act = (what: 'use' | 'off' | 'remove', said: string) =>
    run(async () => {
      done(await api(what === 'remove' ? path : `${path}/${what}`, { method: what === 'remove' ? 'DELETE' : 'POST' }));
      toast(`${x!.label} ${said}.`);
    });
  /** A failed test is news too: the page shows it in the history. */
  const look = (what: 'test' | 'check', body = {}) =>
    run(async () => {
      try {
        const r = await api<{ ok?: boolean; detail: string; to?: string }>(`${path}/${what}`, { method: 'POST', ...(what === 'test' && { body }) });
        if (r.ok === false) throw new Error(r.detail);
        toast(r.to ? `Sent to ${r.to}.` : r.detail);
        setOpen(null);
      } finally {
        await load();
        integrationsChanged();
      }
    });
  const test = () => (x!.kind === 'sms' || x!.kind === 'whatsapp' ? show('to') : look('test'));

  const main = !x || !may ? null
    : !c ? { label: `Connect ${x.label}`, go: () => show('form') }
    : !c.live && c.lastTestOk ? { label: `Use ${x.label}`, go: () => act('use', 'is now in use') }
    : { label: TEST[x.kind], go: test };
  const noAi = x?.kind === 'ai' && !s.moduleOn('ai_orders') && !s.moduleOn('ai_paperwork') && !s.moduleOn('assistant');
  const checks = allChecks ? x?.checks : x?.checks.slice(0, 8);

  return (
    <>
      <RecordPage
        back={BACK}
        title={x?.label ?? 'Integration'}
        badge={x && <><UseBadge service={x} idle={noAi} />{c && <HealthBadge connection={c} />}</>}
        subtitle={kind && `${kind.title}. Used for: ${kind.usedFor}`}
        error={loadError}
        loading={!x}
        steps={x && <Steps label="Set-up progress" current={!c ? 0 : c.live ? 2 : 1} finished={!!c?.live && c.lastTestOk !== false} failed={!!c && c.lastTestOk === false} items={[{ label: 'Connect' }, { label: 'Test' }, { label: noAi ? 'Ready' : 'In use' }]} />}
        actions={may && x && (
          <>
            {c && (
              <Menu trigger={() => <Button variant="secondary" icon={<MoreHorizontal className="h-4 w-4" />}>More</Button>}>
                <MenuItem onClick={() => show('key')}>Replace key</MenuItem>
                {main?.go !== test && <MenuItem onClick={test}>{TEST[x.kind]}</MenuItem>}
                {c.live && <MenuItem onClick={() => show('off')}>Switch off</MenuItem>}
                <MenuItem danger onClick={() => show('remove')}>Remove</MenuItem>
              </Menu>
            )}
            {c && <Button variant="secondary" onClick={() => show('form')}>Change details</Button>}
            {main && <Button busy={busy} onClick={main.go}>{main.label}</Button>}
          </>
        )}
        side={x && x.changes.length > 0 && (
          <Panel title="Changes">
            <Timeline items={x.changes.toReversed().map((h) => ({ id: h.id, status: h.action.endsWith('removed') || h.action.endsWith('off') ? 'closed' : 'active', label: CHANGES[h.action] ?? h.action, at: when(h.at, zone), note: `${h.by ?? 'Someone who has left'}${h.action === 'integration.changed' && h.keys?.length ? ' replaced the key' : ''}` }))} />
          </Panel>
        )}
      >
        {error && !open && <Notice>{error}</Notice>}
        {noAi && <Notice tone="info">It&apos;s ready, but your business has no AI features yet, so nothing uses it. AI orders, AI paperwork and Ask Atlas come with your sector pack: ask Atlas to switch them on.</Notice>}
        {x && !c && <Notice tone="info">{x.atlasDefault ? `Atlas’s own ${x.label} account does this for you now. Connect yours to send under your own name.` : may ? `You need an account with ${x.label}. Copy the key from there, then choose Connect.` : 'Nobody has connected this yet.'}</Notice>}
        {x?.kind === 'whatsapp' && may && (
          <Panel title="How to set it up">
            <ol className="list-decimal space-y-2 pl-5 text-sm text-fg">
              <li>In Meta Business Manager, add your business phone number to WhatsApp and copy its phone number ID.</li>
              <li>Create a message template there, kind &quot;Utility&quot;, with exactly these words, and wait until Meta approves it:
                <p className="mt-2 rounded-ctl bg-surface-2 p-3 text-sm">{WHATSAPP_TEMPLATE}</p>
              </li>
              <li>Create a permanent access token for a system user, then connect here and send a test.</li>
            </ol>
            <p className="mt-3 text-sm text-muted">WhatsApp only lets businesses write first with approved words. Atlas fills in the name, number and news. Meta charges you for each message.</p>
          </Panel>
        )}
        {x && c && (
          <>
            <Panel title="Details">
              <Facts>
                {[...x.settings, ...(x.optionalSettings ?? [])].map((k) => <Fact key={k} label={FIELDS[k] ?? k}>{c.settings[k]}</Fact>)}
                {x.secrets.map((k) => <Fact key={k} label={FIELDS[k] ?? k}>{c.secretHint[k] && `Saved, ends in ${c.secretHint[k].replace('…', '')}`}</Fact>)}
                <Fact label="Last changed">{x.changes[0] && when(x.changes[0].at, zone)}</Fact>
              </Facts>
            </Panel>
            <Panel title="Health" action={may && x.canCheck && <Button size="sm" variant="secondary" busy={busy} onClick={() => look('check')}>Check now</Button>}>
              <p className="mb-4 text-sm text-muted">{!x.canCheck ? `${x.label} can only be checked by sending a test.` : c.live ? `Atlas checks this every half hour. ${x.kind === 'ai' ? 'Each check asks a tiny question (a few tokens).' : 'Checks send nothing.'}` : 'Atlas checks this every half hour once it is in use.'}</p>
              {!x.checks.length ? <p className="text-sm text-muted">Nothing yet.</p> : (
                <ul className="divide-y divide-line">
                  {checks!.map((h) => (
                    <li key={h.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                      <span className="w-28 shrink-0"><Badge tone={h.ok ? 'ok' : 'bad'}>{h.ok ? 'Working' : 'Failed'}</Badge></span>
                      <span className="min-w-48 flex-1 break-words text-sm text-fg">{h.detail}</span>
                      <span className="text-xs text-muted">{SOURCE[h.source]} · {when(h.createdAt, zone)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {x.checks.length > 8 && <div className="mt-4"><Button size="sm" variant="ghost" onClick={() => setAllChecks(!allChecks)}>{allChecks ? 'Show fewer' : `Show all ${x.checks.length}`}</Button></div>}
            </Panel>
          </>
        )}
      </RecordPage>

      {x && (open === 'form' || open === 'key') && <ConnectForm service={x} onlyKey={open === 'key'} onClose={() => setOpen(null)} onDone={done} />}
      {open === 'to' && (
        <FormDialog title={x?.kind === 'whatsapp' ? 'Send a test WhatsApp message' : 'Send a test SMS'} submitLabel="Send" onClose={() => setOpen(null)} onSubmit={() => look('test', { to })} busy={busy} error={error}>
          <Input label="Phone number" type="tel" required maxLength={20} placeholder="0803 123 4567" value={to} onChange={(e) => setTo(e.target.value)} />
        </FormDialog>
      )}
      <Confirm open={open === 'off'} onClose={() => setOpen(null)} onConfirm={() => act('off', 'is switched off')} busy={busy} title={`Switch off ${x?.label}?`} confirmLabel="Switch off">
        {error || `Its details stay saved. ${after(x)}`}
      </Confirm>
      <Confirm open={open === 'remove'} onClose={() => setOpen(null)} onConfirm={() => act('remove', 'is removed')} busy={busy} title={`Remove ${x?.label}?`} confirmLabel="Remove" danger>
        {error || `The saved key and health history are deleted. ${c?.live ? after(x) : 'You can connect it again later.'}`}
      </Confirm>
    </>
  );
}

const after = (x?: FullService) =>
  x?.kind === 'ai' ? 'AI stops working until you switch one on again.' : 'If Atlas provides this service, that is used instead; otherwise this stops working until you switch one on.';
