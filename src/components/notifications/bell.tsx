/** The bell in the top bar: how many things wait, the newest ones, and a shake and a chime when one comes in. */
'use client';
import { Bell as BellIcon, CircleUserRound, LifeBuoy, TriangleAlert, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Menu, Switch } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, exactMoney } from '@/lib/format';
import { chime, readySound, useSound } from './sound';
import { onAlertsChanged } from './types';

export interface BellItem { id: string; kind: 'alert' | 'support' | 'bill' | 'notice'; title: string; detail: string; urgent: boolean; at: string; href: string }
export interface Feed { count: number; items: BellItem[] }

const RUNG = 'atlas.rung';

export function Bell({ load, allHref, motion, platform }: { platform?: boolean; /** Keep this outside the component, so it stays the same function. */ load: () => Promise<Feed>; allHref?: string; motion: boolean }) {
  const [feed, setFeed] = useState<Feed>();
  const [rings, setRings] = useState(0);
  const [sound, setSound] = useSound();
  const known = useRef<Set<string>>(undefined);

  useEffect(() => readySound(), []);
  useEffect(() => {
    let current = true;
    // Not while the tab is hidden: it looks again the moment it shows.
    const look = () => {
      if (document.hidden) return;
      return load().then((next) => {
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
    };
    look();
    const t = setInterval(look, 30_000);
    const off = onAlertsChanged(look);
    document.addEventListener('visibilitychange', look);
    return () => {
      current = false;
      clearInterval(t);
      off();
      document.removeEventListener('visibilitychange', look);
    };
  }, [load]);

  const n = feed?.count ?? 0;
  const personal = feed?.items.some((i) => i.kind === 'notice');
  /** Only personal notices go away by reading them; the others stay until they are dealt with. */
  const read = (ids?: string[]) => {
    setFeed((f) => f && { count: Math.max(0, f.count - (ids?.length ?? f.items.filter((i) => i.kind === 'notice').length)), items: f.items.filter((i) => i.kind !== 'notice' || (ids && !ids.includes(i.id))) });
    api(platform ? '/platform/notices/read' : '/notifications/read', { method: 'POST', body: ids ? { ids } : {} }).then(() => load()).then(setFeed, () => null);
  };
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
          <span className="flex gap-3">
            {personal && <button type="button" onClick={(e) => { e.stopPropagation(); read(); }} className="rounded-ctl text-xs font-medium text-fg underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand">Mark mine as read</button>}
            {allHref && <Link href={allHref} className="rounded-ctl text-xs font-medium text-fg underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand">See all</Link>}
          </span>
        </div>
        <ul className="max-h-[min(24rem,60vh)] overflow-y-auto">
          {feed?.items.map((i) => {
            const Icon = { support: LifeBuoy, bill: Wallet, alert: TriangleAlert, notice: CircleUserRound }[i.kind];
            return (
              <li key={i.id}>
                <Link href={i.href} onClick={() => i.kind === 'notice' && read([i.id])} className="flex gap-3 rounded-ctl px-3 py-2.5 outline-none hover:bg-surface-2 focus-visible:bg-surface-2">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${i.urgent ? 'text-bad' : i.kind === 'alert' ? 'text-warn' : 'text-info'}`} aria-hidden />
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
  const r = await api<{ count: number; items: { id: string; kind: BellItem['kind']; title: string; detail: string; severity: string; at: string; href?: string }[] }>('/notifications');
  return { count: r.count, items: r.items.map((i) => ({ ...i, urgent: i.severity === 'critical', href: i.kind === 'notice' ? i.href! : { support: `/support/${i.id}`, bill: `/billing/${i.id}`, alert: `/notifications?open=${i.id}` }[i.kind] })) };
};

/** For the people who run Atlas: requests waiting for an answer, and businesses that say they paid. Only what they may see. */
export const platformFeed = (sees: { support: boolean; billing: boolean }) => async (): Promise<Feed> => {
  const [mine, asked, told] = await Promise.all([
    api<{ count: number; items: { id: string; title: string; detail: string; at: string; href: string }[] }>('/platform/notices'),
    sees.support ? api<{ open: number; newest: { id: string; number: string; subject: string; urgent: boolean; at: string; tenant: string }[] }>('/platform/support/summary') : null,
    sees.billing ? api<{ counts: { notice: number }; told: { id: string; number: string; tenant: string; at: string; amount: number; currency: string }[] }>('/platform/billing/summary') : null,
  ]);
  const items: BellItem[] = [
    ...mine.items.map((i) => ({ ...i, kind: 'notice' as const, urgent: false })),
    ...(asked?.newest ?? []).map((i) => ({ id: i.id, kind: 'support' as const, title: `${i.tenant}: ${i.subject}`, detail: i.urgent ? `${i.number}, urgent` : i.number, urgent: i.urgent, at: i.at, href: `/platform/support/${i.id}` })),
    ...(told?.told ?? []).map((i) => ({ id: i.id, kind: 'bill' as const, title: `${i.tenant} says it paid ${exactMoney(i.amount, i.currency)}`, detail: i.number, urgent: false, at: i.at, href: `/platform/billing/${i.id}` })),
  ];
  return { count: mine.count + (asked?.open ?? 0) + (told?.counts.notice ?? 0), items: items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8) };
};
