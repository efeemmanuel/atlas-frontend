/** The bell in the top bar: how many things wait, the newest ones, and a shake and a chime when one comes in. */
'use client';
import { Bell as BellIcon, LifeBuoy, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Menu, Switch } from '@/components/ui';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { chime, readySound, useSound } from './sound';
import { onAlertsChanged } from './types';

export interface BellItem { id: string; kind: 'alert' | 'support'; title: string; detail: string; urgent: boolean; at: string; href: string }
export interface Feed { count: number; items: BellItem[] }

const RUNG = 'atlas.rung';

export function Bell({ load, allHref, motion }: { /** Keep this outside the component, so it stays the same function. */ load: () => Promise<Feed>; allHref: string; motion: boolean }) {
  const [feed, setFeed] = useState<Feed>();
  const [rings, setRings] = useState(0);
  const [sound, setSound] = useSound();
  const known = useRef<Set<string>>(undefined);

  useEffect(() => readySound(), []);
  useEffect(() => {
    let current = true;
    const look = () =>
      load().then((next) => {
        if (!current) return;
        const keys = next.items.map((i) => `${i.id}@${i.at}`);
        const fresh = known.current && keys.find((k) => !known.current!.has(k));
        known.current = new Set([...(known.current ?? []), ...keys]);
        setFeed(next);
        if (!fresh) return;
        setRings((n) => n + 1);
        // With Atlas open in several tabs, only the first to notice plays the sound.
        if (localStorage.getItem(RUNG) !== fresh) {
          localStorage.setItem(RUNG, fresh);
          chime();
        }
      }, () => null);
    look();
    const t = setInterval(look, 30_000);
    const off = onAlertsChanged(look);
    return () => {
      current = false;
      clearInterval(t);
      off();
    };
  }, [load]);

  const n = feed?.count ?? 0;
  return (
    <Menu
      wide
      trigger={() => (
        <button className="relative rounded-ctl p-2.5 text-fg hover:bg-surface-2" aria-label={n ? `Notifications: ${n} waiting` : 'Notifications'}>
          <BellIcon key={rings} className={`h-[18px] w-[18px] ${rings && motion ? 'ring-bell' : ''}`} />
          {n > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-[10px] font-semibold text-white">{n > 99 ? '99+' : n}</span>}
        </button>
      )}
    >
      <div className="sm:w-88">
        <div className="flex items-center justify-between px-3 py-2">
          <p className="text-sm font-semibold text-fg">Notifications</p>
          <Link href={allHref} className="rounded-ctl text-xs font-medium text-fg underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand">See all</Link>
        </div>
        <ul className="max-h-[min(24rem,60vh)] overflow-y-auto">
          {feed?.items.map((i) => {
            const Icon = i.kind === 'support' ? LifeBuoy : TriangleAlert;
            return (
              <li key={i.id}>
                <Link href={i.href} className="flex gap-3 rounded-ctl px-3 py-2.5 outline-none hover:bg-surface-2 focus-visible:bg-surface-2">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${i.urgent ? 'text-bad' : i.kind === 'support' ? 'text-info' : 'text-warn'}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-fg">{i.title}</span>
                    <span className="block truncate text-xs text-muted">{i.detail}</span>
                    <span className="block text-xs text-muted">{ago(i.at)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {feed && !feed.items.length && <p className="px-3 py-6 text-center text-sm text-muted">Nothing new.</p>}
        <div className="mt-1 border-t border-line px-3 pb-1.5 pt-3" onClick={(e) => e.stopPropagation()}>
          <Switch label="Play a sound" help="On this device, when something comes in" checked={sound} onChange={setSound} />
        </div>
      </div>
    </Menu>
  );
}

/** A business's own feed. */
export const businessFeed = async (): Promise<Feed> => {
  const r = await api<{ count: number; items: { id: string; kind: BellItem['kind']; title: string; detail: string; severity: string; at: string }[] }>('/notifications');
  return { count: r.count, items: r.items.map((i) => ({ ...i, urgent: i.severity === 'critical', href: i.kind === 'support' ? `/support/${i.id}` : `/notifications?open=${i.id}` })) };
};

/** For the people who run Atlas: requests waiting for an answer. */
export const platformFeed = async (): Promise<Feed> => {
  const r = await api<{ open: number; newest: { id: string; number: string; subject: string; urgent: boolean; at: string; tenant: string }[] }>('/platform/support/summary');
  return { count: r.open, items: r.newest.map((i) => ({ id: i.id, kind: 'support', title: `${i.tenant}: ${i.subject}`, detail: i.urgent ? `${i.number}, urgent` : i.number, urgent: i.urgent, at: i.at, href: `/platform/support/${i.id}` })) };
};
