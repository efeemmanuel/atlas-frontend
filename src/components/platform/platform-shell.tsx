/** The frame of the platform admin's screens: its own menu, the way into any business, and the account menu. */
'use client';
import { Check, ChevronDown, LogOut, Menu as MenuIcon, Palette, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { initials, ModeButton, NavLink, TopTitle } from '@/components/shell';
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
  const [openAt, setOpenAt] = useState<string | null>(null); // the phone menu closes by itself on the next page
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

  const menu = (
    <div className="menu-dark flex h-full w-60 flex-col">
      <div className="flex h-16 items-center gap-3 px-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-brand text-sm font-bold text-brand-fg shadow-sm">A</span>
        <span className="min-w-0 leading-tight">
          <span className="block text-[15px] font-semibold text-fg">Atlas</span>
          <span className="block truncate text-xs text-muted">{p.admin.roles.join(', ') || 'No role yet'}</span>
        </span>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {seen.map((i) => <NavLink key={i.href} item={i} active={active(i.href)} small={false} />)}
      </nav>
      {p.can('businesses.enter') && <div className="px-3 pb-4 sm:hidden"><BusinessSwitcher /></div>}
    </div>
  );

  return (
    <PageTitleProvider>
      <Toaster>
        <div className="flex min-h-screen md:gap-3 md:p-3">
          <aside className="panel sticky top-3 hidden h-[calc(100vh-24px)] shrink-0 overflow-hidden !bg-sidebar md:block">{menu}</aside>
          {openAt === path && (
            <div className="fixed inset-0 z-40 md:hidden">
              <div className="absolute inset-0 bg-black/40" onClick={() => setOpenAt(null)} />
              <aside className="panel absolute inset-y-2 left-2" style={{ background: 'linear-gradient(var(--sidebar), var(--sidebar)), var(--bg)' }}>
                <button className="absolute right-3 top-5 z-10 text-muted" onClick={() => setOpenAt(null)} aria-label="Close menu"><X className="h-5 w-5" /></button>
                {menu}
              </aside>
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            <div aria-hidden className="page-bg sticky top-0 z-20 -mt-3 hidden h-3 shrink-0 md:block" />
            <header className="panel sticky top-0 z-30 mb-3 flex min-h-16 items-center gap-2 rounded-none border-x-0 border-t-0 px-3 py-2 md:top-3 md:rounded-panel md:border md:px-4">
              <button className="rounded-ctl p-2 text-fg hover:bg-surface-2 md:hidden" onClick={() => setOpenAt(path)} aria-label="Open menu"><MenuIcon className="h-5 w-5" /></button>
              <TopTitle />
              <div className="ml-auto hidden w-60 sm:block">{p.can('businesses.enter') && <BusinessSwitcher />}</div>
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
            </header>
            <main className="min-w-0 flex-1 px-3 pb-6 md:px-1">{allowed ? children : start ? null : seen.length ? <PageNotFound /> : <EmptyState title="No screens yet">You have no role on Atlas yet. Ask someone who manages the team.</EmptyState>}</main>
          </div>
        </div>
      </Toaster>
    </PageTitleProvider>
  );
}
