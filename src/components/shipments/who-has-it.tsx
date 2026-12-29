/** One line on a delivery: who has the goods now, and who has the money. There is always one name. */
'use client';
import { HandCoins, Package } from 'lucide-react';
import { useLive } from '@/components/command/data';
import { ClientLink, RiderLink } from '@/components/record-links';
import { Panel } from '@/components/ui';
import { exactMoney, when } from '@/lib/format';
import { useSession, useSay } from '@/lib/session';

interface Holder {
  goods: { with: 'client' | 'office' | 'rider' | 'receiver'; name: string | null; driverId: string | null; clientId: string | null; since: string | null; sure: boolean | null } | null;
  money: { with: 'rider' | 'counting' | 'bank' | 'office' | 'client'; name: string | null; amount: number | null; currency: string } | null;
}
const NOBODY = { client: 'The client', office: 'Your office', rider: 'The rider', receiver: 'The receiver' };

export function WhoHasIt({ id, version }: { id: string; version: number }) {
  const say = useSay();
  const s = useSession();
  const { data } = useLive<Holder>(`/shipments/${id}/holder`, 30, version);
  const g = data?.goods, m = data?.money;
  if (!g) return null;
  const name = g.name ?? say(NOBODY[g.with]), sum = m && m.amount !== null ? exactMoney(m.amount, m.currency) : 'The money';
  const said = say('the receiver'), note = [g.with !== 'rider' && g.name && { client: 'the client', office: 'your office', receiver: said }[g.with], g.since && `since ${when(g.since, s.branding.timezone)}`].filter(Boolean).join(', ');
  const money = m && { rider: `${sum} is with ${m.name ?? 'the rider'}`, counting: 'The money is in the office, being counted a second time', bank: `${sum} was sent by transfer, not seen in the bank yet`, office: `${sum} is in the office`, client: `${sum} was paid to ${m.name ?? 'the client'}` }[m.with];
  return (
    <Panel title="Who has it now">
      <ul className="space-y-3 text-sm">
        <li className="flex gap-3"><Package aria-label="Goods" className="mt-0.5 h-5 w-5 shrink-0 text-brand" /><span className="min-w-0"><span className="font-medium text-fg">{g.clientId ? <ClientLink id={g.clientId}>{name}</ClientLink> : <RiderLink id={g.driverId}>{name}</RiderLink>}</span>{note && <span className="text-muted">, {note}</span>}{g.sure === false && <span className="block text-warn">They have not said on their page that they have the goods.</span>}</span></li>
        {money && <li className="flex gap-3"><HandCoins aria-label="Money" className="mt-0.5 h-5 w-5 shrink-0 text-brand" /><span className="min-w-0 text-fg">{money}</span></li>}
      </ul>
    </Panel>
  );
}
