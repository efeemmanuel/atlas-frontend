/** What this business has: its plan, limits and features. Only Atlas (the platform admin) changes them. */
'use client';
import { Check, Minus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Fact, Facts, Notice, Panel, Skeleton, TextLink } from '@/components/ui';
import { api } from '@/lib/api';
import { SCENE_PACKS, THEMES } from '@/lib/appearance';
import { num } from '@/lib/format';
import { useSession } from '@/lib/session';
import { MorePacks } from './more-packs';

interface Module { key: string; name: string; enabled: boolean }
interface Plan { packs: string[]; models: string[]; plan: string | null; themes: string[] | null; scenePacks: string[] | null; maxUsers: number | null; maxBranches: number | null; users: number; branches: number }

export function Modules() {
  const s = useSession();
  const [got, setGot] = useState<{ modules: Module[]; plan: Plan }>();
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([api('/settings/modules'), api('/settings/plan')]).then(([modules, plan]) => setGot({ modules, plan }), (e) => setError(e.message));
  }, []);

  if (error) return <Notice>{error}</Notice>;
  if (!got) return <Skeleton className="h-64 w-full" />;
  const { modules, plan } = got;
  const used = (n: number, max: number | null) => (max === null ? `${num(n)}, no limit` : `${num(n)} of ${num(max)}`);
  return (
    <div className="space-y-4">
      <Panel title="Your plan">
        <Facts>
          <Fact label="Plan">{plan.plan}</Fact>
          <Fact label="Set up for">{plan.packs.join(', ')}</Fact>
          <Fact label="Kind of business">{plan.models.join(', ')}</Fact>
          <Fact label="People">{used(plan.users, plan.maxUsers)}</Fact>
          <Fact label="Themes">{plan.themes ? THEMES.filter((t) => plan.themes!.includes(t.key)).map((t) => t.name).join(', ') : 'Every theme'}</Fact>
          <Fact label="3D packs">{plan.scenePacks ? SCENE_PACKS.filter((t) => plan.scenePacks!.includes(t.key)).map((t) => t.name).join(', ') : 'Every 3D pack'}</Fact>
          <Fact label="Branches">{s.moduleOn('branches') && used(plan.branches, plan.maxBranches)}</Fact>
        </Facts>
        <p className="mt-5 text-xs text-muted">{s.platform ? <TextLink href={`/platform/tenants/${s.tenant.id}/setup`}>Change what this business has</TextLink> : 'To change your plan or features, contact Atlas.'}{s.can('billing.view') && <> <TextLink href="/billing">See your Atlas bills</TextLink></>}</p>
      </Panel>
      {!s.platform && <MorePacks />}
      <Panel title="Features">
        <ul className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          {modules.map((m) => (
            <li key={m.key} className={`flex items-center gap-2.5 ${m.enabled ? 'text-fg' : 'text-muted'}`}>
              {m.enabled ? <Check aria-hidden className="h-4 w-4 shrink-0 text-ok" /> : <Minus aria-hidden className="h-4 w-4 shrink-0" />}
              {m.name}
              <span className="sr-only">{m.enabled ? '(on)' : '(off)'}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
