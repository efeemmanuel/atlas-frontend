/** "Get started" on the dashboard of a new business: up to three things to do first, each of them can be skipped. The API says what is done until the first delivery exists, and only what this person may do. */
'use client';
import { ArrowRight, Check, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, Panel } from '@/components/ui';
import { useSession } from '@/lib/session';

export interface StartStep { key: string; done: boolean }
interface Step { key: string; title: string; why: string; href: string; done: boolean }

/** A rider and the vehicle they ride are one step: it opens whichever is still missing. */
function stepsOf(from: StartStep[]): Step[] {
  const [place, vehicle, driver, client, delivery] = ['place', 'vehicle', 'driver', 'client', 'delivery'].map((k) => from.find((x) => x.key === k));
  const fleet = [driver, vehicle].filter((x) => !!x);
  const noRider = driver && !driver.done;
  return [
    ...(place ? [{ key: 'place', title: 'Say where your goods are', why: 'The address each delivery leaves from.', href: '/branches?open=main', done: place.done }] : []),
    ...(fleet.length ? [{ key: 'rider', title: 'Add a rider and vehicle', why: !noRider && vehicle && !vehicle.done ? 'Your rider is in. Now what they ride.' : 'They need no sign-in: each gets a link.', href: noRider || !vehicle ? '/drivers?open=new' : '/vehicles?open=new', done: fleet.every((x) => x.done) }] : []),
    ...(client ? [{ key: 'client', title: 'Add a client', why: 'A shop or seller whose goods you deliver.', href: '/customers/new', done: client.done }] : []),
    ...(delivery ? [{ key: 'delivery', title: 'Create a delivery', why: 'Where it goes and who carries it.', href: '/today/new', done: delivery.done }] : []),
  ];
}

export function GetStarted({ steps }: { steps: StartStep[] | null | undefined }) {
  const s = useSession();
  const key = `atlas-start-skipped-${s.user.id}`;
  const [skipped, setSkipped] = useState<string[]>();
  // Read after the first paint: the server doesn't know what this device was told.
  useEffect(() => {
    const t = setTimeout(() => setSkipped((localStorage.getItem(key) ?? '').split(',')));
    return () => clearTimeout(t);
  }, [key]);
  const all = stepsOf(steps ?? []);
  const list = all.filter((x) => !skipped?.includes(x.key));
  if (!skipped || !list.length) return null;
  const skip = (keys: string[]) => {
    const now = [...skipped, ...keys];
    localStorage.setItem(key, now.join(','));
    setSkipped(now);
  };
  const next = list.find((x) => !x.done);
  return (
    <Panel
      title="Get started"
      action={<span className="flex items-center gap-2 text-xs text-muted">{list.filter((x) => x.done).length} of {list.length} done
        <Button variant="ghost" size="sm" aria-label="Skip all of it" onClick={() => skip(all.map((x) => x.key))}><X className="h-4 w-4" /></Button></span>}
    >
      <ol className="grid gap-2 md:grid-cols-3">
        {list.map((x, i) => (
          <li key={x.key} className={`flex flex-col rounded-ctl border ${x === next ? 'border-brand bg-brand-soft' : 'border-line'}`}>
            <Link href={x.href} className="flex flex-1 items-start gap-3 rounded-ctl px-3 py-3 outline-none transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand">
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${x.done ? 'bg-ok/15 text-ok' : 'bg-surface-2 text-fg'}`}>{x.done ? <Check aria-label="Done" className="h-3.5 w-3.5" /> : i + 1}</span>
              <span className="min-w-0 flex-1"><span className={`block text-sm font-medium ${x.done ? 'text-muted' : 'text-fg'}`}>{x.title}</span><span className="block text-xs text-muted">{x.why}</span></span>
              {x === next && <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-brand" />}
            </Link>
            {!x.done && <div className="px-3 pb-2 text-right"><Button variant="ghost" size="sm" aria-label={`Skip: ${x.title}`} onClick={() => skip([x.key])}>Skip</Button></div>}
          </li>
        ))}
      </ol>
    </Panel>
  );
}
