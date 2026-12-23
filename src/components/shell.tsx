/**
 * App shell.
 *   Side menu: groups that open and close, icons, collapse to icons (remembered), only allowed screens.
 *   Top bar: search (Ctrl+K), branch picker, light/dark, alerts bell, profile menu.
 *   A screen the user can't open is not shown at all, even by typing its address.
 */
'use client';
import { Bell, ChevronDown, ChevronsLeft, ChevronsRight, LogOut, Menu as MenuIcon, Monitor, Moon, Search, Sun, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { Mode } from '@/lib/appearance';
import { HOME, NAV, NavItem, NavSection, navItemFor } from '@/lib/nav';
import { useSession } from '@/lib/session';
import { EmptyState, Menu, MenuItem, Toaster } from './ui';

export function Shell({ children }: { children: ReactNode }) {
  const s = useSession();
  const path = usePathname();
  const router = useRouter();
  // The phone menu is open for the page it was opened on, so moving to another page closes it.
  const [mobileOpenAt, setMobileOpenAt] = useState<string | null>(null);
  const mobileOpen = mobileOpenAt === path;
  const setMobileOpen = (open: boolean) => setMobileOpenAt(open ? path : null);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('atlas.menu') === 'small');
  const [searchOpen, setSearchOpen] = useState(false);

  const toggleCollapsed = () => {
    localStorage.setItem('atlas.menu', collapsed ? 'big' : 'small');
    setCollapsed(!collapsed);
  };

  const allowed = (i?: NavItem) => !i || (s.moduleOn(i.module) && s.can(i.permission));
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

  const sidebar = (small: boolean) => (
    <div className={`menu-dark flex h-full flex-col ${small ? 'w-[76px]' : 'w-64'} transition-[width] duration-200`}>
      <div className={`flex h-16 items-center gap-3 ${small ? 'justify-center' : 'px-5'}`}>
        <Logo />
        {!small && <span className="truncate text-[15px] font-semibold text-fg">{s.branding.name}</span>}
      </div>
      <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {home && <NavLink item={home} active={path.startsWith(home.href)} small={small} />}
        {sections.map((sec) => (
          <NavGroup key={sec.section} section={sec} path={path} small={small} />
        ))}
      </nav>
      <button onClick={toggleCollapsed} className="mx-3 mb-3 hidden items-center justify-center gap-2 rounded-ctl py-2 text-xs text-muted hover:bg-surface-2 hover:text-fg md:flex" aria-label={small ? 'Expand menu' : 'Collapse menu'}>
        {small ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
      </button>
    </div>
  );

  return (
    <Toaster>
      <div className="flex min-h-screen gap-0 md:gap-3 md:p-3">
        {/* desktop menu */}
        <aside className="panel sticky top-3 hidden h-[calc(100vh-24px)] shrink-0 overflow-hidden !bg-sidebar md:block">{sidebar(collapsed)}</aside>

        {/* phone menu */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
            {/* Solid underlay: the glass menu colour is see-through, which is unreadable over the page. */}
            <aside className="panel absolute inset-y-2 left-2 flex flex-col overflow-hidden" style={{ background: 'linear-gradient(var(--sidebar), var(--sidebar)), var(--bg)' }}>
              <button className="absolute right-3 top-5 z-10 text-muted" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
              {sidebar(false)}
              {s.branches.length > 1 && (
                <div className="mt-auto px-3 pb-3 sm:hidden">
                  <select value={s.branchId} onChange={(e) => s.setBranchId(e.target.value)} className="h-10 w-full rounded-ctl border border-line bg-surface px-3 text-sm text-fg outline-none focus:ring-2 focus:ring-brand-soft" aria-label="Branch">
                    <option value="">All my branches</option>
                    {s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              )}
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="panel sticky top-0 z-30 mb-3 flex h-16 items-center gap-2 rounded-none border-x-0 border-t-0 px-3 md:top-3 md:rounded-panel md:border md:px-4">
            <button className="rounded-ctl p-2 text-fg hover:bg-surface-2 md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu"><MenuIcon className="h-5 w-5" /></button>

            <button onClick={() => setSearchOpen(true)} className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-ctl border border-line bg-surface-2 px-3 text-sm text-muted transition hover:text-fg sm:max-w-xs">
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">Search screens…</span>
              <kbd className="ml-auto hidden rounded border border-line px-1.5 text-[10px] sm:inline">Ctrl K</kbd>
            </button>

            {s.branches.length > 1 && (
              <select value={s.branchId} onChange={(e) => s.setBranchId(e.target.value)} className="hidden h-10 rounded-ctl border border-line bg-surface px-3 text-sm text-fg outline-none focus:ring-2 focus:ring-brand-soft sm:block" aria-label="Branch">
                <option value="">All my branches</option>
                {s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            )}

            <div className="ml-auto flex items-center gap-1">
              <ModeButton mode={s.mode} setMode={s.setMode} />
              {s.moduleOn('alerts') && s.can('alerts.view') && <AlertBell />}
              <Menu
                trigger={() => (
                  <button className="ml-1 flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-surface-2" aria-label="Your account">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg">{initials(s.user.fullName)}</span>
                    <span className="hidden text-left leading-tight lg:block">
                      <span className="block text-sm font-medium text-fg">{s.user.fullName}</span>
                      <span className="block text-xs text-muted">{s.user.isOwner ? 'Owner' : s.user.email}</span>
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
                <MenuItem icon={<LogOut />} onClick={s.signOut} danger>Sign out</MenuItem>
              </Menu>
            </div>
          </header>

          <main className="min-w-0 flex-1 px-3 pb-6 md:px-1">
            {path === '/home' ? (
              !first && <EmptyState title="No screens yet">Your role has no screens yet. Ask your administrator for access.</EmptyState>
            ) : canSeeHere ? (
              children
            ) : (
              <div className="panel"><EmptyState title="Page not found">This page doesn&apos;t exist, or it isn&apos;t part of your role.</EmptyState></div>
            )}
          </main>
        </div>
      </div>
      {searchOpen && <SearchScreens sections={sections} home={home} onClose={() => setSearchOpen(false)} />}
    </Toaster>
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

function NavLink({ item, active, small, nested }: { item: NavItem; active: boolean; small: boolean; nested?: boolean }) {
  const I = item.icon;
  return (
    <Link
      href={item.href}
      title={small ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={`group flex items-center gap-3 rounded-ctl text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${small ? 'h-11 justify-center' : nested ? 'h-9 pl-10 pr-3' : 'h-10 px-3'} ${active ? 'bg-brand font-medium text-brand-fg shadow-sm' : 'text-fg/80 hover:bg-surface-2 hover:text-fg'}`}
    >
      {(!nested || small) && <I className="h-[18px] w-[18px] shrink-0" />}
      {!small && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

/** A menu group that opens and closes; it opens by itself when you are on one of its screens. */
function NavGroup({ section, path, small }: { section: NavSection; path: string; small: boolean }) {
  const holdsCurrent = section.items.some((i) => path === i.href || path.startsWith(i.href + '/'));
  const [toggled, setOpen] = useState<boolean | null>(null);
  const open = toggled ?? holdsCurrent;

  if (small) {
    // Collapsed menu: the group's screens as icons, with a thin divider between groups.
    return (
      <div className="border-t border-line/60 pt-1">
        {section.items.map((i) => <NavLink key={i.href} item={i} small active={path === i.href || path.startsWith(i.href + '/')} />)}
      </div>
    );
  }
  const I = section.icon;
  return (
    <div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className={`flex h-10 w-full items-center gap-3 rounded-ctl px-3 text-sm outline-none transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand ${holdsCurrent ? 'font-medium text-fg' : 'text-fg/80'}`}>
        <I className="h-[18px] w-[18px] shrink-0" />
        <span className="flex-1 text-left">{section.section}</span>
        <ChevronDown className={`h-4 w-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`grid transition-all duration-200 ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <div className="relative space-y-0.5 py-1 before:absolute before:bottom-2 before:left-[21px] before:top-2 before:w-px before:bg-line">
            {section.items.map((i) => <NavLink key={i.href} item={i} small={false} nested active={path === i.href || path.startsWith(i.href + '/')} />)}
          </div>
        </div>
      </div>
    </div>
  );
}

function ModeButton({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const I = mode === 'light' ? Sun : mode === 'dark' ? Moon : Monitor;
  return (
    <Menu trigger={() => <button className="rounded-ctl p-2.5 text-fg hover:bg-surface-2" aria-label="Light or dark"><I className="h-[18px] w-[18px]" /></button>}>
      <MenuItem icon={<Sun />} onClick={() => setMode('light')}>Light{mode === 'light' && ' ✓'}</MenuItem>
      <MenuItem icon={<Moon />} onClick={() => setMode('dark')}>Dark{mode === 'dark' && ' ✓'}</MenuItem>
      <MenuItem icon={<Monitor />} onClick={() => setMode('system')}>Same as device{mode === 'system' && ' ✓'}</MenuItem>
    </Menu>
  );
}

function AlertBell() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const load = () => api('/alerts?status=open&limit=1').then((r) => setN(r.total ?? 0)).catch(() => null);
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);
  return (
    <Link href="/alerts" className="relative rounded-ctl p-2.5 text-fg hover:bg-surface-2" aria-label={`Alerts${n ? `: ${n} open` : ''}`}>
      <Bell className="h-[18px] w-[18px]" />
      {!!n && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-[10px] font-semibold text-white">{n > 99 ? '99+' : n}</span>}
    </Link>
  );
}

/** Ctrl+K: jump to any screen this user can open. */
function SearchScreens({ sections, home, onClose }: { sections: NavSection[]; home: NavItem | null; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const all = [...(home ? [{ ...home, group: '' }] : []), ...sections.flatMap((s) => s.items.map((i) => ({ ...i, group: s.section })))];
  const hits = all.filter((i) => `${i.label} ${i.group}`.toLowerCase().includes(q.toLowerCase()));
  const go = (href: string) => {
    router.push(href);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-label="Search screens" className="panel rise relative w-full max-w-lg overflow-hidden !bg-[color-mix(in_srgb,var(--surface)_100%,var(--bg))]">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 text-muted" />
          <input
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') setAt((a) => Math.min(a + 1, hits.length - 1));
              if (e.key === 'ArrowUp') setAt((a) => Math.max(a - 1, 0));
              if (e.key === 'Enter' && hits[at]) go(hits[at].href);
            }}
            placeholder="Go to…"
            className="h-14 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-muted"
          />
        </div>
        <ul className="max-h-80 overflow-y-auto p-2">
          {hits.map((i, n) => {
            const I = i.icon;
            return (
              <li key={i.href}>
                <button onMouseEnter={() => setAt(n)} onClick={() => go(i.href)} className={`flex w-full items-center gap-3 rounded-ctl px-3 py-2.5 text-left text-sm ${n === at ? 'bg-brand-soft text-fg' : 'text-fg'}`}>
                  <I className="h-4 w-4 text-muted" />
                  <span className="flex-1">{i.label}</span>
                  {i.group && <span className="text-xs text-muted">{i.group}</span>}
                </button>
              </li>
            );
          })}
          {!hits.length && <li className="px-3 py-6 text-center text-sm text-muted">No screen matches “{q}”.</li>}
        </ul>
      </div>
    </div>
  );
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
}
