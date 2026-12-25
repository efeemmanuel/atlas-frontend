/** When a second person has to agree. It follows the size of the team until the business chooses for itself; the words say what is really in effect. */
'use client';
import { useEffect, useState } from 'react';
import { Button, Input, Notice, Panel, Select, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { ApprovalChoice, ApprovalLevel, Organisation, TEAM_SIZES, TeamSize } from './types';

const MEANS: Record<ApprovalLevel, string> = {
  none: 'Nobody waits for anybody. What a person records counts at once, with their name and the time.',
  important: 'A second person is asked only where goods or money go missing: a count that differs, cash, and selling below the price. An owner never waits.',
  all: 'Everything is agreed by a second person: opening a process, every count, templates, recipes, receipts, cash and prices below the usual.',
};
const NAMES: Record<ApprovalLevel, string> = { none: 'No approvals', important: 'Only where it matters', all: 'Everything' };

export function Approvals({ org, onSaved, readOnly }: { org: Organisation; onSaved: (org: Organisation) => void; readOnly: boolean }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [team, setTeam] = useState<{ people: number }>();
  const { f, set, bind, dirty } = useForm({ teamSize: (org.settings.teamSize ?? '') as TeamSize | '', approvals: org.settings.approvals ?? ('auto' as ApprovalChoice), cash: String(org.settings.cashSecondCountFrom || '') });
  useEffect(() => {
    api<{ approvals: { people: number } }>('/protection/readiness').then((r) => setTeam(r.approvals), () => setTeam({ people: 0 }));
  }, []);
  if (!team) return <Panel title="Approvals"><Skeleton className="h-32 w-full" /></Panel>;

  // The same rule as the API's: whichever is more, what was picked or who really signs in.
  const size = Math.max(TEAM_SIZES.findIndex((t) => t.value === f.teamSize), team.people > 10 ? 2 : team.people > 1 ? 1 : 0);
  const byTeam = (['none', 'important', 'all'] as const)[size];
  // Who may only look isn't told the size of the team, but the session knows what is in effect.
  const level = !team.people ? s.branding.approvals : f.approvals === 'auto' ? byTeam : f.approvals;
  const save = () => run(async () => {
    const next = await api<Organisation>('/settings/organisation', { method: 'PATCH', body: { settings: { ...(f.teamSize && { teamSize: f.teamSize }), approvals: f.approvals, cashSecondCountFrom: Number(f.cash) || 0 } } });
    onSaved({ ...org, settings: { ...org.settings, ...next.settings } });
    await s.reloadBranding();
    toast('Saved.');
  });

  return (
    <Panel title="Approvals">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {error && <Notice>{error}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="People who work here" value={f.teamSize} disabled={readOnly} onChange={(e) => set({ teamSize: e.target.value as TeamSize })} help={team.people > 0 ? `${num(team.people)} ${team.people === 1 ? 'person signs' : 'people sign'} in to Atlas today` : undefined}>
            {!f.teamSize && <option value="">Go by who signs in</option>}
            {TEAM_SIZES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
          <Select label="A second person approves" value={f.approvals} disabled={readOnly} onChange={(e) => set({ approvals: e.target.value as ApprovalChoice })}>
            <option value="auto">Follow the size of the team ({NAMES[team.people ? byTeam : level].toLowerCase()})</option>
            {(['none', 'important', 'all'] as const).map((k) => <option key={k} value={k}>{NAMES[k]}</option>)}
          </Select>
        </div>
        <p className="text-sm text-muted">{MEANS[level]}</p>
        {level !== 'none' && team.people === 1 && <Notice tone="warn" title="You are the only person here">Nobody else can approve yet, so Atlas lets you go on by yourself until somebody joins.</Notice>}
        {level === 'none' && team.people > 1 && <Notice tone="warn" title={`${num(team.people)} people work here`}>Without a second person, missing goods or cash can go unnoticed for longer.</Notice>}
        {level === 'important' && s.moduleOn('cash') && (
          <div className="sm:w-1/2 sm:pr-2"><Input label={`Count cash twice from (${s.branding.currency})`} type="number" min={0} step="0.01" inputMode="decimal" placeholder="Always" disabled={readOnly} help="Below this one count is enough, when nothing is missing. Empty: always twice" {...bind('cash')} /></div>
        )}
        {!readOnly && <Button type="submit" busy={busy} disabled={!dirty}>Save</Button>}
      </form>
    </Panel>
  );
}
