/** The driver's part of the trip, on their link: the safety check and the seal before leaving, money and receipts on the road, the odometer when back. */
'use client';
import { Check, Fuel, Gauge, Lock, ReceiptText, ShieldCheck } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Notice, Panel } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, num } from '@/lib/format';
import { useSave } from '@/lib/records';
import { CheckForm, OdometerForm, ReceiptForm, SealForm } from './forms';
import { DriverTrip as Trip } from './types';

const STATUS = { waiting: ['The office looks at it', 'warn'], counted: ['Counted', 'ok'], refused: ['Refused', 'bad'], undone: ['Undone', 'neutral'] } as const;

export function DriverTrip({ path: link, onChanged }: { path: string; onChanged?: () => void }) {
  const path = `${link}/trip`;
  const { data: t, set } = useGet<Trip>(path);
  const [open, setOpen] = useState<'check' | 'seal' | 'start' | 'end' | 'receipt' | null>(null);
  const [said, setSaid] = useState('');
  const { busy, error, run } = useSave();
  // An older link or a business that uses none of this: nothing to show.
  if (!t || (!t.check && !t.seal && !t.money && !t.odometer)) return null;
  const cash = (n: number) => exactMoney(n, t.currency);
  const form = { path, onClose: () => setOpen(null), onDone: (trip: Trip, words: string) => { set(trip); setSaid(words); setOpen(null); onChanged?.(); } };
  const have = (id: string) => run(async () => { set(await api<Trip>(`${path}/money/${id}/received`, { method: 'POST' })); setSaid('Thank you. The office knows you have it.'); });
  const given = t.money?.entries.filter((e) => e.kind === 'given' && e.status === 'waiting') ?? [];
  const receipts = t.money?.entries.filter((e) => e.kind === 'spent') ?? [];
  // Once it left, the number stays off this page: the receiver reads it from the doors, often with this phone in hand.
  const resealing = !!t.seal && !t.before && !t.seal.number;
  const seal = t.before || resealing ? t.seal : null;

  return (
    <>
      {(t.check || seal || given.length > 0) && (
        <Panel title={t.before ? 'Before you leave' : given.length ? 'Money from the office' : 'Seal'}>
          <div className="space-y-4">
            {t.check && (
              <Task icon={<ShieldCheck />} title="Safety check" done={t.check.done && 'All right'} button={t.check.done ? null : t.check.failed ? 'Check again' : 'Start the check'} onClick={() => setOpen('check')}>
                {t.check.failed ? `Not right yet: ${t.check.failed}. You can leave once it is put right, or the office lets you go.` : !t.check.done && 'You can’t leave without it.'}
              </Task>
            )}
            {seal && (
              <Task icon={<Lock />} title="Seal on the doors" done={seal.number && `Number ${seal.number}`} button={seal.number ? null : resealing ? 'Seal the doors again' : 'Add the seal'} onClick={() => setOpen('seal')}>
                {!seal.number && 'Close the doors, put the seal on, and take a photo.'}
              </Task>
            )}
            {given.map((e) => <Task key={e.id} icon={<ReceiptText />} title={`${cash(e.amount)} for the road`} button="I have it" busy={busy} onClick={() => have(e.id)}>{e.note ?? 'Confirm when the money is in your hands.'}</Task>)}
            {error && <Notice>{error}</Notice>}
          </div>
        </Panel>
      )}
      {t.money && (!t.before || t.money.given > 0) && (
        <Panel title="Money and receipts">
          {t.money.given > 0 && <p className="text-sm text-muted">{t.money.left >= 0 ? <>You still have <span className="font-semibold text-fg">{cash(t.money.left)}</span> of {cash(t.money.given)}.</> : <>You paid <span className="font-semibold text-fg">{cash(-t.money.left)}</span> more than you were given.</>}</p>}
          {receipts.length > 0 && (
            <ul className="mt-2 divide-y divide-line text-sm">
              {receipts.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 text-fg">{e.type}{e.litres !== null && ` · ${num(e.litres)} litres`}<span className="block tabular-nums text-muted">{cash(e.amount)}</span>{e.decidedNote && <span className="block text-bad">{e.decidedNote}</span>}</span>
                  <Badge tone={STATUS[e.status][1]}>{STATUS[e.status][0]}</Badge>
                </li>
              ))}
            </ul>
          )}
          <Button size="lg" variant="secondary" className="mt-4 w-full" icon={<Fuel className="h-4 w-4" />} onClick={() => setOpen('receipt')}>Add a receipt</Button>
        </Panel>
      )}
      {t.odometer && !t.before && (
        <Panel title="Odometer">
          <Task icon={<Gauge />} title={t.odometer.end !== null ? `${num(t.odometer.end)} km when you were back` : t.ended ? 'Are you back?' : 'When you are back'} button={t.odometer.end !== null ? 'Change' : 'Write the km'} onClick={() => setOpen('end')}>{t.odometer.start !== null && `It said ${num(t.odometer.start)} km when you left.`}</Task>
        </Panel>
      )}
      {said && <p role="status" className="flex items-center gap-2 text-sm font-medium text-fg"><Check className="h-4 w-4 text-ok" aria-hidden />{said}</p>}
      {open === 'check' && <CheckForm<Trip> {...form} items={t.check!.items} odometer={!!t.odometer} />}
      {open === 'seal' && <SealForm<Trip> {...form} />}
      {(open === 'start' || open === 'end') && <OdometerForm<Trip> {...form} kind={open} from={t.odometer!.start} />}
      {open === 'receipt' && <ReceiptForm<Trip> {...form} types={t.money!.types} currency={t.currency} driver />}
    </>
  );
}

function Task({ icon, title, done, button, busy, onClick, children }: { icon: ReactNode; title: string; done?: string | false | null; button: string | null; busy?: boolean; onClick: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-full [&>svg]:h-5 [&>svg]:w-5 ${done ? 'bg-ok/12 text-ok' : 'bg-brand-soft text-fg'}`}>{done ? <Check /> : icon}</span>
      <span className="min-w-0 flex-1 basis-40"><span className="block text-sm font-medium text-fg">{title}</span><span className="block text-xs text-muted">{done || children}</span></span>
      {button && <Button busy={busy} onClick={onClick}>{button}</Button>}
    </div>
  );
}
