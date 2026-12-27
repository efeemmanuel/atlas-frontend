/** Settings, Your team: when a second person has to agree. It follows the size of the team until the business chooses for itself; the words say what is really in effect. */
'use client';
import { useEffect, useState } from 'react';
import { Notice, Select, Skeleton, Switch } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { useSession } from '@/lib/session';
import { ApprovalChoice, ApprovalLevel, TEAM_SIZES, TeamSize } from './types';
import type { TopicProps } from './ways';

const MEANS: Record<ApprovalLevel, string> = {
  none: 'Nobody waits for anybody. What a person records counts at once, with their name and the time.',
  important: 'A second person is asked only where money can go missing: cash. An owner never waits.',
  all: 'Everything is agreed by a second person: cash that is given in, corrections and what is let off.',
};
const NAMES: Record<ApprovalLevel, string> = { none: 'No approvals', important: 'Only where it matters', all: 'Everything' };

export function Approvals({ o, save, off }: TopicProps) {
  const s = useSession();
  const [people, setPeople] = useState<number>();
  useEffect(() => {
    api<{ users: number }>('/settings/plan').then((r) => setPeople(r.users), () => setPeople(0));
  }, []);
  if (people === undefined) return <Skeleton className="h-32 w-full" />;

  // The same rule as the API's: whichever is more, what was picked or who really signs in.
  const size = Math.max(TEAM_SIZES.findIndex((t) => t.value === o.teamSize), people > 10 ? 2 : people > 1 ? 1 : 0);
  const byTeam = (['none', 'important', 'all'] as const)[size], choice = o.approvals ?? 'auto';
  // Who may only look isn't told the size of the team, but the session knows what is in effect.
  const level = !people ? s.branding.approvals : choice === 'auto' ? byTeam : choice;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="People who work here" value={o.teamSize ?? ''} disabled={off} onChange={(e) => save({ teamSize: e.target.value as TeamSize })} help={people > 0 ? `${num(people)} ${people === 1 ? 'person signs' : 'people sign'} in to Atlas today` : undefined}>
          {!o.teamSize && <option value="">Go by who signs in</option>}
          {TEAM_SIZES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
        <Select label="A second person approves" value={choice} disabled={off} onChange={(e) => save({ approvals: e.target.value as ApprovalChoice })}>
          <option value="auto">Follow the size of the team ({NAMES[people ? byTeam : level].toLowerCase()})</option>
          {(['none', 'important', 'all'] as const).map((k) => <option key={k} value={k}>{NAMES[k]}</option>)}
        </Select>
      </div>
      <p className="text-sm text-muted">{MEANS[level]}</p>
      {level !== 'none' && people === 1 && <Notice tone="warn" title="You are the only person here">Nobody else can approve yet, so Atlas lets you go on by yourself until somebody joins. The record says that one person did both.</Notice>}
      {level === 'none' && people > 1 && <Notice tone="warn" title={`${num(people)} people work here`}>Without a second person, missing cash can go unnoticed for longer.</Notice>}
      <Switch checked={o.codeForAll} disabled={off} onChange={(codeForAll) => save({ codeForAll })} label="Everybody needs a code to sign in" help="On a new phone or computer, by email or from an app. Off: only owners, and whoever handles money or people." />
      <p className="text-sm text-muted">Always on: the SOS button, the record of who did what, and telling the owners when money is changed or a delivery is closed without its code.</p>
    </>
  );
}
