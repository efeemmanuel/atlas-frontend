/**
 * App shell: what a signed-in person of a business sees round every screen.
 *   The menu holds only the screens they may open; a screen they can't open is not shown either, even by typing its address.
 *   Top bar: search (Ctrl+K), branch picker, light/dark, notifications bell, account menu.
 * How it is laid out (side menu, top menu, dock…) comes from the theme: see frame.tsx.
 */
'use client';
import { toBranch } from '@/components/fleet/branch-field';
import { ChevronDown, CircleUserRound, LifeBuoy, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { PageTitleProvider } from '@/lib/page-title';
import { Mode } from '@/lib/appearance';
import { HOME, NAV, NavItem, navItemFor } from '@/lib/nav';
import { useSession } from '@/lib/session';
import { Frame } from './frame';
import { AwayButton } from './staff/away-button';
import { WorkplaceProvider } from './staff/workplace';
import { Bell, businessFeed } from './notifications/bell';
import { AiButton } from './integrations/ai-button';
import { InsideBar, leaveBusiness } from './platform/inside-bar';
import { SearchBox } from './search-box';
import { EmptyState, ListSelect, Menu, MenuItem, PageNotFound, Toaster } from './ui';

export function Shell({ children }: { children: ReactNode }) {
  const s = useSession();
  const path = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);

  const seesAlerts = s.moduleOn('alerts') && s.can('alerts.view');
  const seesJobs = s.can('processes.view') && (s.can('processes.update') || s.can('processes.approve'));
  const allowed = (i?: NavItem) => !i || (s.moduleOn(i.module) && s.can(i.permission) && !(i.own && s.platform));
  const staff = s.moduleOn('staff') && !s.platform;
  const home = allowed(HOME) ? HOME : null;
  const sections = useMemo(() => NAV.map((sec) => ({ ...sec, items: sec.items.filter(allowed) })).filter((sec) => sec.items.length), [s]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = home?.href ?? sections[0]?.items[0]?.href;
  const here = navItemFor(path);
  const canSeeHere = allowed(here);

  // "/home" (after sign-in): the first screen this user may open.
  useEffect(() => {
    if (path === '/home' && first) router.replace(first);
  }, [path, first, router]);

  // Ctrl+K / ⌘K opens search.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);

  // The closest one only: /invoices/payments is Payments, not Invoices too.
  const at = [...(home ? [home] : []), ...sections.flatMap((x) => x.items)].filter((i) => path === i.href || path.startsWith(`${i.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const active = (href: string) => href === at;
  const branchList = s.branches.length > 1;

  return (
    <WorkplaceProvider value={{ api: '/staff', home: '', atlas: false, me: s.user.id, can: s.can, timezone: s.branding.timezone, branches: s.branches, branchId: s.branchId, show3d: s.branding.show3d, motion: s.motion }}>
    <PageTitleProvider>
    <Toaster>
      <Frame
        name={s.branding.name}
        logo={<Logo />}
        items={home ? [home] : []}
        sections={sections}
        active={active}
        path={path}
        bar={s.platform && <InsideBar id={s.tenant.id} name={s.tenant.name} changes={s.can('settings.manage')} />}
        onSearch={() => setSearchOpen(true)}
        picker={branchList && <ListSelect label="Branch" hideLabel none="All my branches" placeholder="Search branches" options={s.branches.map(toBranch)} value={s.branchId} onChange={s.setBranchId} />}
        phonePicker={branchList && (
          <select value={s.branchId} onChange={(e) => s.setBranchId(e.target.value)} className="h-10 w-full rounded-ctl border border-line bg-surface px-3 text-sm text-fg outline-none focus:ring-2 focus:ring-brand-soft" aria-label="Branch">
            <option value="">All my branches</option>
            {s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
        status={{ place: s.branches.find((b) => b.id === s.branchId)?.name ?? (branchList ? 'All my branches' : s.branding.name), person: s.user.fullName, timezone: s.branding.timezone }}
        scene={{ show: s.branding.show3d, motion: s.motion }}
        tools={
          <>
            <AiButton />
            {staff && <AwayButton />}
            <ModeButton mode={s.mode} setMode={s.setMode} />
            {(seesAlerts || seesJobs || !s.platform) && <Bell load={businessFeed} allHref={seesAlerts ? '/notifications' : !s.platform && s.can('support.use') ? '/support' : !s.platform && s.can('billing.view') ? '/billing' : seesJobs ? '/jobs' : staff ? '/my-space' : undefined} motion={s.motion} />}
            <Menu
              trigger={() => (
                <button className="ml-1 flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-surface-2" aria-label="Your account">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg">{initials(s.user.fullName)}</span>
                  <span className="hidden text-left leading-tight lg:block">
                    <span className="block text-sm font-medium text-fg">{s.user.fullName}</span>
                    <span className="block text-xs text-muted">{s.platform ? 'Platform admin' : s.user.isOwner ? 'Owner' : s.user.email}</span>
                  </span>
                  <ChevronDown className="hidden h-4 w-4 text-muted lg:block" />
                </button>
              )}
            >
              <div className="px-3 py-2">
                <p className="text-sm font-medium text-fg">{s.user.fullName}</p>
                <p className="text-xs text-muted">{s.user.email}</p>
              </div>
              <div className="my-1 h-px bg-line" />
              <PhoneMode mode={s.mode} setMode={s.setMode} />
              {staff && <MenuItem icon={<CircleUserRound />} onClick={() => router.push('/my-space')}>My space</MenuItem>}
              {s.can('support.use') && <MenuItem icon={<LifeBuoy />} onClick={() => router.push('/support')}>Support</MenuItem>}
              {s.platform
                ? <MenuItem icon={<LogOut />} onClick={() => leaveBusiness(s.tenant.id)}>Exit {s.tenant.name}</MenuItem>
                : <MenuItem icon={<LogOut />} onClick={s.signOut} danger>Sign out</MenuItem>}
            </Menu>
          </>
        }
      >
        {path === '/home' ? (
          !first && <EmptyState title="No screens yet">Your role has no screens yet. Ask your administrator for access.</EmptyState>
        ) : canSeeHere ? (
          children
        ) : (
          <PageNotFound />
        )}
      </Frame>
      {searchOpen && <SearchBox sections={sections} home={home} onClose={() => setSearchOpen(false)} />}
    </Toaster>
    </PageTitleProvider>
    </WorkplaceProvider>
  );
}

function Logo() {
  const s = useSession();
  return s.branding.logoUrl ? (
    // A logo can be on any web address, so a plain <img> is used.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={s.branding.logoUrl} alt={`${s.branding.name} logo`} className="h-9 w-9 shrink-0 rounded-ctl object-contain" />
  ) : (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-brand text-sm font-bold text-brand-fg shadow-sm">{initials(s.branding.name)}</span>
  );
}

type ModeProps = { mode: Mode; setMode: (m: Mode) => void };
const ModeItems = ({ mode, setMode }: ModeProps) => (
  <>
    <MenuItem icon={<Sun />} onClick={() => setMode('light')}>Light{mode === 'light' && ' ✓'}</MenuItem>
    <MenuItem icon={<Moon />} onClick={() => setMode('dark')}>Dark{mode === 'dark' && ' ✓'}</MenuItem>
    <MenuItem icon={<Monitor />} onClick={() => setMode('system')}>Same as device{mode === 'system' && ' ✓'}</MenuItem>
  </>
);
/** A phone has no room for it in the top bar: there the choice sits in the account menu. */
export function ModeButton(p: ModeProps) {
  const I = p.mode === 'light' ? Sun : p.mode === 'dark' ? Moon : Monitor;
  return (
    <div className="hidden sm:block">
      <Menu trigger={() => <button className="rounded-ctl p-2.5 text-fg hover:bg-surface-2" aria-label="Light or dark"><I className="h-[18px] w-[18px]" /></button>}><ModeItems {...p} /></Menu>
    </div>
  );
}
export const PhoneMode = (p: ModeProps) => <div className="sm:hidden"><ModeItems {...p} /><div className="my-1 h-px bg-line" /></div>;

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
}
