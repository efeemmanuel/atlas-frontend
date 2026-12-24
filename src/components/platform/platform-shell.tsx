/** The frame of the platform admin's screens: its own menu, the way into any business, and the account menu. */
'use client';
import { Check, ChevronDown, LogOut, Palette } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useMemo } from 'react';
import { Frame } from '@/components/frame';
import { initials, ModeButton } from '@/components/shell';
import { Bell, platformFeed } from '@/components/notifications/bell';
import { EmptyState, Menu, MenuItem, PageNotFound, Toaster } from '@/components/ui';
import { THEMES } from '@/lib/appearance';
import { PLATFORM_NAV, platformPageNeeds } from '@/lib/nav';
import { PageTitleProvider } from '@/lib/page-title';
import { BusinessSwitcher } from './inside-bar';
import { usePlatform } from './session';

export function PlatformShell({ children }: { children: ReactNode }) {
  const p = usePlatform();
  const path = usePathname();
  const router = useRouter();
  const seen = PLATFORM_NAV.filter((i) => p.can(i.permission));
  const [support, billing] = [p.can('support.view'), p.can('billing.view')];
  const feed = useMemo(() => platformFeed({ support, billing }), [support, billing]);
  const needs = platformPageNeeds(path);
  const allowed = !needs || p.can(needs);
  // Someone without the Overview starts on the first screen they do have.
  const start = path === '/platform' && !allowed ? seen[0]?.href : undefined;
  useEffect(() => {
    if (start) router.replace(start);
  }, [start, router]);
  const active = (href: string) => (href === '/platform' ? path === href : path === href || path.startsWith(`${href}/`));

  return (
    <PageTitleProvider>
      <Toaster>
        <Frame
          name="Atlas"
          note={p.admin.roles.join(', ') || 'No role yet'}
          logo={<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-brand text-sm font-bold text-brand-fg shadow-sm">A</span>}
          items={seen}
          sections={[]}
          active={active}
          path={path}
          picker={p.can('businesses.enter') && <BusinessSwitcher />}
          phonePicker={p.can('businesses.enter') && <BusinessSwitcher />}
          status={{ place: 'Atlas platform', person: p.admin.fullName }}
          scene={{ show: true, motion: p.motion }}
          tools={
            <>
              {(support || billing) && <Bell load={feed} allHref={support ? '/platform/support' : '/platform/billing?status=notice'} motion={p.motion} />}
              <ModeButton mode={p.mode} setMode={p.setMode} />
            <Menu
              trigger={() => (
                <button className="flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-surface-2" aria-label="Your account">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg">{initials(p.admin.fullName)}</span>
                  <ChevronDown className="hidden h-4 w-4 text-muted lg:block" />
                </button>
              )}
            >
              <div className="px-3 py-2">
                <p className="text-sm font-medium text-fg">{p.admin.fullName}</p>
                <p className="text-xs text-muted">{p.admin.email}</p>
              </div>
              <div className="my-1 h-px bg-line" />
              {THEMES.map((t) => <MenuItem key={t.key} icon={t.key === p.theme ? <Check /> : <Palette />} onClick={() => p.setTheme(t.key)}>{t.name} look</MenuItem>)}
              <div className="my-1 h-px bg-line" />
              <MenuItem icon={<LogOut />} onClick={p.signOut} danger>Sign out</MenuItem>
            </Menu>
            </>
          }
        >
          {allowed ? children : start ? null : seen.length ? <PageNotFound /> : <EmptyState title="No screens yet">You have no role on Atlas yet. Ask someone who manages the team.</EmptyState>}
        </Frame>
      </Toaster>
    </PageTitleProvider>
  );
}
