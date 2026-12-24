/** Theft protection: the rules, each with its own switch, and whether every branch has the people for them. */
'use client';
import { Check, CircleAlert, ShieldAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Confirm, Notice, Panel, Select, Skeleton, Switch, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Organisation, ProtectionRules } from './types';

interface Branch { id: string; name: string; reporters: string[]; witnesses: string[]; deciders: string[]; counters: string[]; discounts: string[]; problems: string[] }
interface Ready { unpriced: number; phoneless: number; countsOn: boolean; branches: Branch[] }
const OFF: ProtectionRules = { lossReports: false, lossPhoto: false, lossWitness: false, lossOutside: false, surpriseCounts: 0, surpriseProducts: 5, fixedPrices: false, codeToCustomer: false };
const who = (names: string[]) => names.join(', ') || 'nobody';

export function TheftProtection({ org, onSaved, readOnly }: { org: Organisation; onSaved: (org: Organisation) => void; readOnly: boolean }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [asking, setAsking] = useState<'on' | 'off' | null>(null);
  const [ready, setReady] = useState<Ready>();
  // A business older than these rules has none of them saved yet.
  const r = useMemo<ProtectionRules>(() => ({ ...OFF, ...org.settings }), [org.settings]);
  const has = { stock: s.moduleOn('stock_records'), counts: s.moduleOn('counts'), orders: s.moduleOn('orders'), shipments: s.moduleOn('shipments') };
  /** Everything this business can use, switched on. */
  const all: Partial<ProtectionRules> = {
    ...(has.stock && { lossReports: true, lossPhoto: true, lossWitness: true, lossOutside: true }), ...(has.counts && { surpriseCounts: r.surpriseCounts || 2 }), ...(has.orders && { fixedPrices: true }), ...(has.shipments && { codeToCustomer: true }),
  };
  const keys = Object.keys(all) as (keyof ProtectionRules)[];
  const on = keys.filter((k) => r[k]);
  const full = keys.length > 0 && on.length === keys.length;

  useEffect(() => {
    if (!readOnly) api<Ready>('/protection/readiness').then(setReady, () => setReady({ unpriced: 0, phoneless: 0, countsOn: true, branches: [] }));
  }, [readOnly, r]);

  const save = (change: Partial<ProtectionRules>, said: string) =>
    run(async () => {
      const next = await api<Organisation>('/settings/organisation', { method: 'PATCH', body: { settings: change } });
      onSaved({ ...org, settings: { ...org.settings, ...next.settings } });
      await s.reloadBranding();
      setAsking(null);
      toast(said);
    });
  const rule = (key: 'lossReports' | 'lossPhoto' | 'lossWitness' | 'lossOutside' | 'fixedPrices' | 'codeToCustomer', label: string, help: string) =>
    <Switch label={label} help={help} checked={r[key]} disabled={readOnly || busy} onChange={(v) => save({ [key]: v }, `${label}: ${v ? 'on' : 'off'}.`)} />;
  const short = ready?.branches.filter((b) => b.problems.length) ?? [];

  return (
    <div className="space-y-5">
      {error && !asking && <Notice>{error}</Notice>}
      <Panel>
        <div className="flex flex-wrap items-center gap-4">
          <span className={`grid size-12 shrink-0 place-items-center rounded-ctl ${full ? 'bg-ok/12 text-ok' : on.length ? 'bg-warn/12 text-warn' : 'bg-surface-2 text-muted'}`}><ShieldAlert className="size-6" /></span>
          <div className="min-w-0 flex-1 basis-60">
            <h2 className="flex flex-wrap items-center gap-2 font-semibold text-fg">Theft protection <Badge tone={full ? 'ok' : on.length ? 'warn' : 'neutral'}>{full ? 'On' : on.length ? 'Partly on' : 'Off'}</Badge></h2>
            <p className="mt-1 text-sm text-muted">No goods or money can go missing on one person&apos;s word, whatever their position.</p>
          </div>
          {!readOnly && (full ? <Button variant="ghost" onClick={() => setAsking('off')}>Switch off</Button> : <Button onClick={() => setAsking('on')}>Switch it all on</Button>)}
        </div>
      </Panel>

      {has.stock && (
        <Panel title="Damage and losses">
          <div className="space-y-5">
            {rule('lossReports', 'Reported first, decided by somebody else', "Nobody takes damaged or missing goods out of stock alone. The goods are held until it's decided. It also stops write-offs on the road, and voiding goods you recorded yourself.")}
            {r.lossReports && (
              <>
                {rule('lossPhoto', 'Damage needs a photo', 'The same photo can never be used for two reports.')}
                {rule('lossWitness', 'A second person looks', "Somebody else at the branch goes to see the goods. If they don't agree, the owners hear it.")}
                {rule('lossOutside', 'Decided outside the branch', 'Not by the manager of the branch where it happened, nor anybody who works there. Stock counts that come out short too.')}
              </>
            )}
          </div>
        </Panel>
      )}

      {has.counts && (
        <Panel title="Surprise counts">
          <div className="space-y-5">
            <p className="text-sm text-muted">Atlas picks a moment, a few products and one person, by chance. Nobody knows beforehand, not even you. Products that lost goods lately come up more often.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="In each warehouse" value={r.surpriseCounts} disabled={readOnly || busy} onChange={(e) => save({ surpriseCounts: Number(e.target.value) }, 'Saved.')}>
                <option value={0}>No surprise counts</option>
                {[1, 2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>{n === 1 ? 'Once a month' : `${n} times a month`}</option>)}
              </Select>
              {r.surpriseCounts > 0 && (
                <Select label="Products each time" value={r.surpriseProducts} disabled={readOnly || busy} onChange={(e) => save({ surpriseProducts: Number(e.target.value) }, 'Saved.')}>
                  {[...new Set([3, 5, 10, 20, r.surpriseProducts])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}</option>)}
                </Select>
              )}
            </div>
          </div>
        </Panel>
      )}

      {(has.orders || has.shipments) && (
        <Panel title="Sales and deliveries">
          <div className="space-y-5">
            {has.orders && rule('fixedPrices', 'Fixed prices', "An order below a product's price waits until somebody else approves the discount. So does a product without a price. Only an owner may approve a discount they gave themselves.")}
            {has.orders && r.fixedPrices && ready && ready.unpriced > 0 && <Notice tone="warn">{num(ready.unpriced)} {ready.unpriced === 1 ? 'product has' : 'products have'} no price, so orders with {ready.unpriced === 1 ? 'it' : 'them'} wait for approval. {s.can('products.prices') && <TextLink href="/products/prices">Set prices</TextLink>}</Notice>}
            {has.shipments && rule('codeToCustomer', "The code goes to the customer's own phone", 'Every delivery needs the code, and it goes only to a number saved for that customer. After a number is changed, codes go to the old one for 24 hours, unless an owner says the new one is right.')}
            {has.shipments && r.codeToCustomer && ready && ready.phoneless > 0 && <Notice tone="warn">{num(ready.phoneless)} {ready.phoneless === 1 ? 'customer has' : 'customers have'} no phone number. Without one there is no code to deliver with. {s.can('partners.view') && <TextLink href="/customers">Open customers</TextLink>}</Notice>}
          </div>
        </Panel>
      )}

      {!readOnly && on.length > 0 && (
        <Panel title="Are there enough people?">
          <p className="mb-4 text-sm text-muted">Who may do what comes from their role.{s.can('roles.view') && <> <TextLink href="/roles">Open roles</TextLink></>}</p>
          {!ready ? <Skeleton className="h-24 w-full" /> : (
            <ul className="divide-y divide-line">
              {ready.branches.map((b) => (
                <li key={b.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  {b.problems.length ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-warn" /> : <Check className="mt-0.5 size-4 shrink-0 text-ok" />}
                  <div className="min-w-0 text-sm">
                    <p className="font-medium text-fg">{b.name}</p>
                    {b.problems.map((p) => <p key={p} className="text-warn">{p}</p>)}
                    {r.lossReports && r.lossWitness && <p className="text-muted">Can look at damage: {who(b.witnesses)}</p>}
                    {r.lossReports && <p className="text-muted">Can decide about it: {who(b.deciders)}</p>}
                    {r.surpriseCounts > 0 && has.counts && <p className="text-muted">Can be asked to count: {who(b.counters)}</p>}
                    {r.fixedPrices && has.orders && <p className="text-muted">Can approve discounts: {who(b.discounts)}</p>}
                  </div>
                </li>
              ))}
              {!ready.branches.length && <li className="text-sm text-muted">No branch with a warehouse yet.</li>}
            </ul>
          )}
        </Panel>
      )}

      <Confirm open={asking === 'on'} onClose={() => setAsking(null)} busy={busy} title="Switch on theft protection?" confirmLabel="Switch it on" onConfirm={() => save(all, 'Theft protection is on.')}>
        <div className="space-y-3">
          {error && <Notice>{error}</Notice>}
          <ul className="list-disc space-y-1 pl-5">
            {has.stock && <li>Damage and losses need a photo, a second person, and approval from outside the branch.</li>}
            {has.counts && <li>Atlas starts surprise counts in every warehouse.</li>}
            {has.orders && <li>Orders below the price wait for approval.</li>}
            {has.shipments && <li>Every delivery needs the code sent to the customer&apos;s own phone.</li>}
          </ul>
          {ready && ready.unpriced > 0 && has.orders && <Notice tone="warn">{num(ready.unpriced)} {ready.unpriced === 1 ? 'product has' : 'products have'} no price yet. Until they do, orders with them wait for approval.</Notice>}
        </div>
      </Confirm>
      <Confirm open={asking === 'off'} onClose={() => setAsking(null)} busy={busy} danger title="Switch off theft protection?" confirmLabel="Switch it off" onConfirm={() => save({ ...OFF, surpriseProducts: r.surpriseProducts }, 'Theft protection is off.')}>
        {error && <Notice>{error}</Notice>}
        One person can then write off goods or give discounts alone. The other owners of the business are told that you switched it off.
      </Confirm>
      {short.length > 0 && on.length > 0 && <Notice tone="warn" title="People are missing">{short.map((b) => b.name).join(', ')}: see above.</Notice>}
    </div>
  );
}
