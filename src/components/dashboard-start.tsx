/** "Get started" on the dashboard of a new business: what to do first, in order. The API sends it until the first process, order and delivery exist, and only what this person may do. */
'use client';
import { ArrowRight, Check, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, Panel } from '@/components/ui';
import { useSession } from '@/lib/session';

export interface StartStep { key: string; done: boolean }
const STEPS: Record<string, { title: string; why: string; href: string }> = {
  warehouse: { title: 'Add a warehouse', why: 'Where your goods are kept. A store or factory floor counts too.', href: '/warehouses?open=new' },
  product: { title: 'Add your products', why: 'One by one, or many at once from a spreadsheet.', href: '/products?open=new' },
  stock: { title: 'Put in the stock you have today', why: 'Skip this if your warehouse is empty.', href: '/stock/opening' },
  vehicle: { title: 'Add your vehicles', why: 'Of any type, with their papers: one without them can\'t go out.', href: '/vehicles?open=new' },
  driver: { title: 'Add your drivers', why: 'Your own, or people who pay you for a vehicle. They need no sign-in.', href: '/drivers?open=new' },
  client: { title: 'Add a customer', why: 'Who you sell to or carry for, with their phone and address.', href: '/customers/new' },
  people: { title: 'Invite your people', why: 'Everyone who works in Atlas with you, each with their own role.', href: '/employees' },
  process: { title: 'Start your first process', why: 'Goods come in, are counted by two people, and go out.', href: '/plans/new' },
  order: { title: 'Write down your first order', why: 'Who bought what. Then send it with any rider, or hand it over.', href: '/orders/new' },
  terminal: { title: 'Say where your buses go', why: 'Your terminals, and what a seat between them costs.', href: '/trips/fares' },
  trip: { title: 'Plan your first trip', why: 'The bus, the driver and the time. Then sell its seats.', href: '/trips/new' },
  delivery: { title: 'Plan your first delivery', why: 'Where it goes and who carries it. You follow it on the map.', href: '/today/new' },
};

export function GetStarted({ steps }: { steps: StartStep[] | null | undefined }) {
  const s = useSession();
  const key = `atlas-start-hidden-${s.user.id}`;
  const [hidden, setHidden] = useState(true);
  // Read after the first paint: the server doesn't know what this device was told.
  useEffect(() => {
    const t = setTimeout(() => setHidden(localStorage.getItem(key) === '1'));
    return () => clearTimeout(t);
  }, [key]);
  const list = steps?.filter((x) => STEPS[x.key]) ?? [];
  if (hidden || !list.length) return null;
  const next = list.find((x) => !x.done);
  return (
    <Panel
      title="Get started"
      action={<span className="flex items-center gap-2 text-xs text-muted">{list.filter((x) => x.done).length} of {list.length} done
        <Button variant="ghost" size="sm" aria-label="Hide this list" onClick={() => { localStorage.setItem(key, '1'); setHidden(true); }}><X className="h-4 w-4" /></Button></span>}
    >
      <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((x, i) => {
          const step = STEPS[x.key];
          return (
            <li key={x.key}>
              <Link href={step.href} className={`flex h-full items-start gap-3 rounded-ctl border px-3 py-3 outline-none transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand ${x === next ? 'border-brand bg-brand-soft' : 'border-line'}`}>
                <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${x.done ? 'bg-ok/15 text-ok' : 'bg-surface-2 text-fg'}`}>{x.done ? <Check aria-label="Done" className="h-3.5 w-3.5" /> : i + 1}</span>
                <span className="min-w-0 flex-1"><span className={`block text-sm font-medium ${x.done ? 'text-muted' : 'text-fg'}`}>{step.title}</span><span className="block text-xs text-muted">{step.why}</span></span>
                {x === next && <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-brand" />}
              </Link>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
