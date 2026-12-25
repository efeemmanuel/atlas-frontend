/** Theft protection: two rules, each with its own switch, and what still has to be filled in for them. */
'use client';
import { useEffect, useState } from 'react';
import { Notice, Panel, Switch, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Organisation, ProtectionRules } from './types';

interface Ready { unpriced: number; phoneless: number; branches: { id: string; name: string; discounts: string[] }[] }

export function TheftProtection({ org, onSaved, readOnly }: { org: Organisation; onSaved: (org: Organisation) => void; readOnly: boolean }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [ready, setReady] = useState<Ready>();
  const { fixedPrices, codeToCustomer } = org.settings;
  useEffect(() => {
    if (!readOnly) api<Ready>('/protection/readiness').then(setReady, () => undefined);
  }, [readOnly]);

  const save = (key: keyof ProtectionRules, on: boolean, label: string) =>
    run(async () => {
      const next = await api<Organisation>('/settings/organisation', { method: 'PATCH', body: { settings: { [key]: on } } });
      onSaved({ ...org, settings: { ...org.settings, ...next.settings } });
      await s.reloadBranding();
      toast(`${label}: ${on ? 'on' : 'off'}.`);
    });
  const rule = (key: keyof ProtectionRules, label: string, help: string) =>
    <Switch label={label} help={help} checked={!!org.settings[key]} disabled={readOnly || busy} onChange={(on) => save(key, on, label)} />;
  const nobody = ready?.branches.filter((b) => !b.discounts.length) ?? [];

  return (
    <Panel title="Theft protection">
      <div className="space-y-5">
        <p className="text-sm text-muted">Nobody gives goods or money away alone. When a rule is switched off, the owners are told.</p>
        {error && <Notice>{error}</Notice>}
        {s.moduleOn('orders') && (
          <>
            {rule('fixedPrices', 'Fixed prices', "An order below a product's price waits until somebody else approves the discount. So does a product without a price. Only an owner may approve a discount they gave themselves.")}
            {fixedPrices && !!ready?.unpriced && <Notice tone="warn">{num(ready.unpriced)} {ready.unpriced === 1 ? 'product has' : 'products have'} no price, so orders with {ready.unpriced === 1 ? 'it' : 'them'} wait for approval. {s.can('products.prices') && <TextLink href="/products/prices">Set prices</TextLink>}</Notice>}
            {fixedPrices && nobody.length > 0 && <Notice tone="warn">Nobody can approve a discount at {nobody.map((b) => b.name).join(', ')}. {s.can('roles.view') && <TextLink href="/roles">Open roles</TextLink>}</Notice>}
          </>
        )}
        {s.moduleOn('shipments') && (
          <>
            {rule('codeToCustomer', "The code goes to the customer's own phone", 'Every delivery needs the code, and it goes only to a number saved for that customer. After a number is changed, codes go to the old one for 24 hours, unless an owner says the new one is right.')}
            {codeToCustomer && !!ready?.phoneless && <Notice tone="warn">{num(ready.phoneless)} {ready.phoneless === 1 ? 'customer has' : 'customers have'} no phone number. Without one there is no code to deliver with. {s.can('partners.view') && <TextLink href="/customers">Open customers</TextLink>}</Notice>}
          </>
        )}
      </div>
    </Panel>
  );
}
