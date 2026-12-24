/** The frame of the platform admin's screens: its own menu, the way into any business, and the account menu. */
'use client';
import { Check, ChevronDown, CircleUserRound, LogOut, Palette, Users } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useMemo } from 'react';
import { Frame } from '@/components/frame';
import { initials, ModeButton, PhoneMode } from '@/components/shell';
import { AwayButton } from '@/components/staff/away-button';
import { WorkplaceProvider } from '@/components/staff/workplace';
import { Bell, platformFeed } from '@/components/notifications/bell';
import { Menu, MenuItem, PageNotFound, Toaster } from '@/components/ui';
import { THEMES } from '@/lib/appearance';
import { PLATFORM_NAV, PLATFORM_PEOPLE, platformPageNeeds } from '@/lib/nav';
import { PageTitleProvider } from '@/lib/page-title';
import { BusinessSwitcher } from './inside-bar';
import { usePlatform } from './session';

export function PlatformShell({ children }: { children: ReactNode }) {
  const p = usePlatform();
  const path = usePathname();
  const router = useRouter();
  const seen = PLATFORM_NAV.filter((i) => p.can(i.permission));
  const people = PLATFORM_PEOPLE.filter((i) => !i.permission || p.can(i.permission as string));
  const [support, billing] = [p.can('support.view'), p.can('billing.view')];
  const feed = useMemo(() => platformFeed({ support, billing }), [support, billing]);
  const needs = platformPageNeeds(path);
  const allowed = !needs || p.can(needs);
  // Someone without the Overview starts on the first screen they do have.
  const start = path === '/platform' && !allowed ? (seen[0] ?? people[0]).href : undefined;
  useEffect(() => {
    if (start) router.replace(start);
  }, [start, router]);
  const active = (href: string) => (href === '/platform' ? path === href : path === href || path.startsWith(`${href}/`));

  return (
    <WorkplaceProvider value={{ api: '/platform/staff', home: '/platform', atlas: true, me: p.admin.id, can: p.can, timezone: 'Africa/Lagos', branches: [], branchId: '', show3d: true, motion: p.motion }}>
    <PageTitleProvider>
      <Toaster>
        <Frame
          name="Atlas"
          note={p.admin.roles.join(', ') || 'No role yet'}
          logo={<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-brand text-sm font-bold text-brand-fg shadow-sm">A</span>}
          items={seen}
          sections={[{ section: 'Our people', icon: Users, items: people }]}
          active={active}
          path={path}
          picker={p.can('businesses.enter') && <BusinessSwitcher />}
          phonePicker={p.can('businesses.enter') && <BusinessSwitcher />}
          status={{ place: 'Atlas platform', person: p.admin.fullName }}
          scene={{ show: true, motion: p.motion }}
          tools={
            <>
              <AwayButton />
              <Bell platform load={feed} allHref={support ? '/platform/support' : billing ? '/platform/billing?status=notice' : '/platform/my-space'} motion={p.motion} />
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
              <PhoneMode mode={p.mode} setMode={p.setMode} />
              <MenuItem icon={<CircleUserRound />} onClick={() => router.push('/platform/my-space')}>My space</MenuItem>
              <div className="my-1 h-px bg-line" />
              {THEMES.map((t) => <MenuItem key={t.key} icon={t.key === p.theme ? <Check /> : <Palette />} onClick={() => p.setTheme(t.key)}>{t.name} look</MenuItem>)}
              <div className="my-1 h-px bg-line" />
              <MenuItem icon={<LogOut />} onClick={p.signOut} danger>Sign out</MenuItem>
            </Menu>
            </>
          }
        >
          {allowed ? children : start ? null : <PageNotFound />}
        </Frame>
      </Toaster>
    </PageTitleProvider>
    </WorkplaceProvider>
  );
}
