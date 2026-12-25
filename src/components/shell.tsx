/**
 * App shell: what a signed-in person of a business sees round every screen.
 *   The menu holds only the screens they may open; a screen they can't open is not shown either, even by typing its address.
 *   Top bar: search (Ctrl+K), branch picker, light/dark, notifications bell, account menu.
 * How it is laid out (side menu, top menu, dock…) comes from the theme: see frame.tsx.
 */
'use client';
import { toBranch } from '@/components/fleet/branch-field';
import { ChevronDown, CircleUserRound, LifeBuoy, Loader2, LogOut, Monitor, Moon, ScrollText, Sun } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { PageTitleProvider } from '@/lib/page-title';
import { Mode } from '@/lib/appearance';
import { closest, HOME, NavItem, navItemFor, sectionsFor } from '@/lib/nav';
import { useSession } from '@/lib/session';
import { callsInFlight, watchCalls } from '@/lib/api';
import { TermsDialog, useTerms } from './consent/terms-gate';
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
  const terms = useTerms();
  const [reading, setReading] = useState(false);

  const seesAlerts = s.moduleOn('alerts') && s.can('alerts.view');
  const seesJobs = s.moduleOn('plans') && s.can('processes.view') && (s.can('processes.update') || s.can('processes.approve') || s.can('processes.count'));
  const allowed = (i?: NavItem) => {
    if (!i) return true;
    const { module, permission } = i.instead && !s.moduleOn(i.module) ? i.instead : i;
    return s.moduleOn(module) && s.can(permission) && !(i.own && s.platform);
  };
  const staff = s.moduleOn('staff') && !s.platform;
  const home = allowed(HOME) ? HOME : null;
  const sections = useMemo(() => sectionsFor(s.branding.packs).map((sec) => ({ ...sec, items: sec.items.filter(allowed) })).filter((sec) => sec.items.length), [s]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const at = closest([...(home ? [home] : []), ...sections.flatMap((x) => x.items)], path)?.href;
  const active = (href: string) => href === at;
  const branchList = s.branches.length > 1;
  const [switching, switchBranch] = useBranchSwitch(s.setBranchId);

  return (
    <WorkplaceProvider value={{ api: '/staff', home: '', atlas: false, me: s.user.id, can: s.can, timezone: s.branding.timezone, branches: s.branches, branchId: s.branchId, show3d: s.branding.show3d, motion: s.motion }}>
    <PageTitleProvider>
    <Toaster>
      {switching && <SwitchBar place={s.branches.find((b) => b.id === s.branchId)?.name ?? 'All my branches'} />}
      <Frame
        name={s.branding.name}
        logo={<Logo />}
        items={home ? [home] : []}
        sections={sections}
        active={active}
        path={path}
        bar={s.platform && <InsideBar id={s.tenant.id} name={s.tenant.name} changes={s.can('settings.manage')} />}
        onSearch={() => setSearchOpen(true)}
        picker={branchList && <div className="relative" aria-busy={switching}><ListSelect label="Branch" hideLabel none="All my branches" placeholder="Search branches" options={s.branches.map(toBranch)} value={s.branchId} onChange={switchBranch} />{switching && <Loader2 className="pointer-events-none absolute right-9 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-brand" aria-label="Loading the branch" />}</div>}
        phonePicker={branchList && (
          <select value={s.branchId} disabled={switching} onChange={(e) => switchBranch(e.target.value)} className="h-10 w-full rounded-ctl border border-edge bg-surface px-3 text-sm text-fg outline-none focus:ring-2 focus:ring-brand-soft" aria-label="Branch">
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
            {(seesAlerts || seesJobs || !s.platform) && <Bell load={businessFeed} allHref={seesAlerts ? '/notifications' : !s.platform && s.can('support.use') ? '/support' : !s.platform && s.can('billing.view') ? '/billing' : seesJobs ? '/plans' : staff ? '/my-space' : undefined} motion={s.motion} />}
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
              {terms && <MenuItem icon={<ScrollText />} onClick={() => setReading(true)}>{terms.title}</MenuItem>}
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
      {reading && <TermsDialog onClose={() => setReading(false)} />}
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

/** A branch change reloads every screen's data: busy from the change until those calls are back (at least a moment, at most 10 s). */
function useBranchSwitch(set: (id: string) => void): [boolean, (id: string) => void] {
  const [since, setSince] = useState<number | null>(null);
  useEffect(() => {
    if (since === null) return;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    const check = (n: number) => {
      clearTimeout(quiet);
      if (n === 0) quiet = setTimeout(() => setSince(null), Math.max(150, 450 - (Date.now() - since)));
    };
    const stop = watchCalls(check);
    const first = setTimeout(() => check(callsInFlight()), 60); // give screens a moment to start their calls
    const cap = setTimeout(() => setSince(null), 10_000);
    return () => { stop(); clearTimeout(quiet); clearTimeout(first); clearTimeout(cap); };
  }, [since]);
  return [since !== null, (id: string) => { setSince(Date.now()); set(id); }];
}

/** A thin moving bar at the very top, and a quiet note for screen readers. */
function SwitchBar({ place }: { place: string }) {
  return (
    <div className="fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-brand-soft" role="status" aria-live="polite">
      <span className="sr-only">Loading {place}…</span>
      <div className="h-full w-1/3 animate-[atlas-switch_1s_ease-in-out_infinite] bg-brand" />
    </div>
  );
}
