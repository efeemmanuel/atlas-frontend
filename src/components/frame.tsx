/**
 * The frame round every screen, for a business and for the people who run Atlas. Each theme has its own:
 *   side    glass     a floating menu on the left with groups that open, a floating bar on top
 *   top     clean     the menu across the top, the page centred under it with a large title
 *   double  midnight  a dark rail of groups, and beside it the screens of the one chosen
 *   dock    command   a dock at the bottom whose groups open upwards, and a 3D stage at the top of each list
 *   rail    tower     edge to edge: a slim rail whose groups open beside it, a thin bar, a status line
 * On phones the menu slides in from the left in all of them (the dock stays).
 * The page itself always sits at the same place in the tree, so trying another theme never empties a form.
 * --top is what a sticky part of a page stays under; --foot what a bar at the bottom stays above.
 */
'use client';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Menu as MenuIcon, Search, Wifi, WifiOff, X } from 'lucide-react';
import Link from 'next/link';
import { CSSProperties, ReactNode, RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Theme } from '@/lib/appearance';
import { useLook, useWide } from '@/lib/look';
import { NavItem, NavSection, split } from '@/lib/nav';
import { usePageTitleValue } from '@/lib/page-title';
import { useBrand, YardScene } from './three/lazy';

const LAYOUT = { glass: 'side', clean: 'top', midnight: 'double', command: 'dock', tower: 'rail' } as const satisfies Record<Theme, string>;
/** These draw their own top, so the stage stays away. */
const NO_STAGE = /^\/(dashboard|command-center)$/;

interface Nav { items: NavItem[]; sections: NavSection[]; active: (href: string) => boolean; path: string }

export function Frame({ name, note, logo, items, sections, active, path, bar, picker, phonePicker, tools, onSearch, status, scene, children }: Nav & {
  name: string;
  note?: string;
  logo: ReactNode;
  /** A bar over everything (a platform admin inside a business), 44px high. */
  bar?: ReactNode;
  /** The branch or business picker, and the same for the phone menu. */
  picker?: ReactNode;
  phonePicker?: ReactNode;
  tools: ReactNode;
  onSearch?: () => void;
  /** For the status line: where they are working, who they are, and their clock. */
  status: { place: string; person: string; timezone?: string };
  scene: { show: boolean; motion: boolean };
  children: ReactNode;
}) {
  const { theme } = useLook();
  const layout = LAYOUT[theme] ?? 'side';
  const title = usePageTitleValue();
  // The phone menu is open for the page it was opened on, so moving to another page closes it.
  const [phoneAt, setPhoneAt] = useState<string | null>(null);
  const [menu, setMenu] = useState(() => localStorage.getItem('atlas.menu'));
  const roomy = useWide(1024);
  const small = menu ? menu === 'small' : !roomy; // on a tablet it starts small
  const toggle = () => {
    localStorage.setItem('atlas.menu', small ? 'big' : 'small');
    setMenu(small ? 'big' : 'small');
  };
  const nav: Nav = { items, sections, active, path };
  const inside = !!title?.crumbs && title.crumbs.length > 1; // a record or form: its own card shows the title
  const stage = layout === 'dock' && !inside && !NO_STAGE.test(path);
  const bigTitle = layout === 'top' && !inside && path !== '/dashboard';

  const head = (wide = true) => (
    <span className="flex min-w-0 items-center gap-3">
      {logo}
      {wide && <span className="min-w-0 leading-tight"><span className="block truncate text-[15px] font-semibold text-fg">{name}</span>{note && <span className="block truncate text-xs text-muted">{note}</span>}</span>}
    </span>
  );
  const search = onSearch && (layout === 'top' || layout === 'rail'
    ? <button onClick={onSearch} title="Search (Ctrl K)" aria-label="Search" className="ml-auto flex h-9 items-center gap-2 rounded-ctl p-2.5 text-sm text-fg hover:bg-surface-2 lg:w-56 lg:border lg:border-line lg:bg-surface-2/60 lg:px-3 lg:text-muted"><Search className="h-4 w-4 shrink-0" /><span className="hidden flex-1 text-left lg:block">Search</span><kbd className="hidden text-[11px] lg:block">Ctrl K</kbd></button>
    : <button onClick={onSearch} title="Search (Ctrl K)" aria-label="Search" className="ml-auto rounded-ctl p-2.5 text-fg hover:bg-surface-2"><Search className="h-[18px] w-[18px]" /></button>);
  const right = (
    <>
      {search}
      {picker && <div className={`hidden w-52 sm:block ${onSearch ? '' : 'ml-auto'}`}>{picker}</div>}
      <div className={`flex items-center gap-1 ${onSearch ? '' : 'max-sm:ml-auto'} ${onSearch || picker ? '' : 'ml-auto'}`}>{tools}</div>
    </>
  );
  const burger = <button className="rounded-ctl p-2 text-fg hover:bg-surface-2 md:hidden" onClick={() => setPhoneAt(path)} aria-label="Open menu"><MenuIcon className="h-5 w-5" /></button>;

  return (
    <div data-layout={layout} className="frame" style={{ '--bar': bar ? '44px' : '0px' } as CSSProperties}>
      {bar}
      <div className="frame-row flex min-h-[calc(100vh-var(--bar))]">
        <div key="menu" className="contents">
          {layout === 'side' && (
            <aside className="panel sticky top-[calc(12px+var(--bar))] hidden h-[calc(100vh-24px-var(--bar))] shrink-0 overflow-hidden !bg-sidebar md:block">
              <SideMenu {...nav} head={head(!small)} small={small} onToggle={toggle} />
            </aside>
          )}
          {layout === 'double' && <DoubleMenu {...nav} logo={logo} name={name} small={small} onToggle={toggle} />}
          {layout === 'rail' && <RailMenu {...nav} logo={logo} />}
        </div>

        {phoneAt === path && (
          <div key="phone" className="fixed inset-0 z-50 md:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setPhoneAt(null)} />
            {/* Solid underlay: the glass menu colour is see-through, which is unreadable over the page. */}
            <aside className="panel absolute inset-y-2 left-2 flex flex-col overflow-hidden" style={{ background: 'linear-gradient(var(--sidebar), var(--sidebar)), var(--bg)' }}>
              <button className="absolute right-3 top-5 z-10 text-muted" onClick={() => setPhoneAt(null)} aria-label="Close menu"><X className="h-5 w-5" /></button>
              <SideMenu {...nav} head={head()} small={false} />
              {phonePicker && <div className="mt-auto px-3 pb-3 sm:hidden">{phonePicker}</div>}
            </aside>
          </div>
        )}

        <div key="body" className="frame-body flex min-w-0 flex-1 flex-col">
          {/* The page scrolls under a floating bar, so cover the strip above it. */}
          {layout === 'side' && <div aria-hidden className="page-bg sticky top-[var(--bar)] z-20 -mt-3 hidden h-3 shrink-0 md:block" />}
          <header className="frame-top sticky top-[var(--bar)] z-30">
            <div className="frame-line flex items-center gap-2">
              {burger}
              {layout === 'top' && <span className="hidden min-w-0 max-w-64 md:block">{head()}</span>}
              {layout === 'dock' && <span className="hidden shrink-0 md:block">{logo}</span>}
              <div className={`flex min-w-0 flex-1 ${layout === 'top' ? 'md:hidden' : ''}`}><TopTitle section={layout === 'rail' ? sectionName(nav) : undefined} plain={stage ? name : undefined} /></div>
              {right}
            </div>
            {layout === 'top' && <TopMenu {...nav} />}
          </header>
          {(stage || bigTitle || (layout === 'top' && inside)) && (
            <div key="title" className={`frame-title hidden md:block ${stage ? 'frame-stage' : ''}`}>
              {stage && <Stage {...scene} />}
              <BigTitle />
            </div>
          )}
          <main key="main" className="frame-main min-w-0 flex-1">{children}</main>
        </div>
      </div>
      {layout === 'dock' && <Dock {...nav} />}
      {layout === 'rail' && <StatusLine {...status} />}
    </div>
  );
}

// ================================================================== titles

const sectionName = ({ sections, active }: Nav) => sections.find((s) => s.items.some((i) => active(i.href)))?.section;

/** Breadcrumb, page title and its one-line description, set by the screen's PageHeader. plain: shown instead, where the page has its title in large. */
export function TopTitle({ section, plain }: { section?: string; plain?: string }) {
  const t = usePageTitleValue();
  if (!t) return <div className="min-w-0 flex-1" />;
  const inside = !!t.crumbs && t.crumbs.length > 1;
  if (section === (inside ? t.crumbs![0].label : t.title)) section = undefined; // "Customers" in the group Customers: once is enough
  return (
    <div className="top-title min-w-0 flex-1 pl-1">
      {(inside || section) && (
        <nav aria-label="Breadcrumb" className="crumbs hidden items-center gap-1.5 text-xs text-muted sm:flex">
          {section && <span className="flex items-center gap-1.5">{section}<ChevronRight className="h-3 w-3" /></span>}
          {inside && t.crumbs!.slice(0, -1).map((c) => (
            <span key={c.label} className="flex items-center gap-1.5">
              {c.href ? <Link href={c.href} className="hover:text-fg">{c.label}</Link> : <span>{c.label}</span>}
              <ChevronRight className="h-3 w-3" />
            </span>
          ))}
        </nav>
      )}
      {plain && <p className="hidden truncate text-[15px] font-semibold text-fg md:block">{plain}</p>}
      {inside && t.own && <Link href={t.crumbs![0].href ?? '#'} className="flex min-w-0 items-center gap-1 text-[15px] font-medium text-fg sm:hidden"><ChevronLeft className="h-4 w-4 shrink-0" /><span className="truncate">{t.crumbs![0].label}</span></Link>}
      {inside && t.own
        ? <p className="hidden truncate text-sm font-medium text-fg sm:block">{t.title}</p>
        : <h1 className={`text-[15px] font-semibold leading-tight tracking-tight text-fg max-sm:line-clamp-2 sm:truncate sm:text-lg ${plain ? 'md:hidden' : ''}`}>{t.title}</h1>}
      {t.subtitle && !inside && !plain && <p className="top-note hidden truncate text-xs text-muted sm:block">{t.subtitle}</p>}
    </div>
  );
}

function BigTitle() {
  const t = usePageTitleValue();
  if (!t) return null;
  if (t.crumbs && t.crumbs.length > 1) {
    return (<>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        {t.crumbs.slice(0, -1).map((c) => <span key={c.label} className="flex items-center gap-1.5">{c.href ? <Link href={c.href} className="hover:text-fg">{c.label}</Link> : c.label}<ChevronRight className="h-3.5 w-3.5" /></span>)}
        <span className="text-fg">{t.title}</span>
      </nav>
      {!t.own && <h1 className="mt-2 truncate text-[28px] font-semibold leading-tight tracking-tight text-fg">{t.title}</h1>}
    </>
    );
  }
  return (
    <div className="relative max-w-[60%]">
      <h1 className="truncate text-[28px] font-semibold leading-tight tracking-tight text-fg">{t.title}</h1>
      <p className="mt-0.5 min-h-5 truncate text-sm text-muted">{t.subtitle}</p>
    </div>
  );
}

/** The scene of the business's 3D pack behind the title of a list. */
function Stage({ show, motion }: { show: boolean; motion: boolean }) {
  const brand = useBrand();
  const wide = useWide(); // on phones it is not drawn at all
  return (
    <>
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(700px_260px_at_75%_30%,var(--brand-soft),transparent_75%)]" />
      {show && wide && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-[66%] [mask-image:linear-gradient(90deg,transparent,#000_30%,#000_90%,transparent),linear-gradient(#000_70%,transparent)] [mask-composite:intersect]">
          <YardScene brand={brand} motion={motion} zoom={44} />
        </div>
      )}
    </>
  );
}

// =================================================================== menus

export function NavLink({ item, active, small, nested }: { item: NavItem; active: boolean; small?: boolean; nested?: boolean }) {
  const I = item.icon;
  return (
    <Link
      href={item.href}
      title={small ? item.label : undefined}
      aria-label={small ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={`group relative flex items-center gap-3 rounded-ctl text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${small ? 'h-11 justify-center' : nested ? 'h-9 pl-10 pr-3' : 'h-10 px-3'} ${active ? (nested && !small ? 'bg-surface-2 font-medium text-fg before:absolute before:left-[18px] before:h-2 before:w-2 before:rounded-full before:bg-brand before:ring-4 before:ring-[var(--sidebar)]' : 'bg-brand font-medium text-brand-fg shadow-sm') : 'text-fg/70 hover:bg-surface-2 hover:text-fg'}`}
    >
      {(!nested || small) && <I className="h-[18px] w-[18px] shrink-0" />}
      {!small && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

function SideMenu({ items, sections, active, head, small, onToggle }: Nav & { head: ReactNode; small: boolean; onToggle?: () => void }) {
  return (
    <div className={`menu-dark flex h-full min-h-0 flex-col ${small ? 'w-[76px]' : 'w-60'} transition-[width] duration-200`}>
      <div className={`flex h-16 shrink-0 items-center gap-3 ${small ? 'justify-center' : 'px-5'}`}>{head}</div>
      <nav aria-label="Main" className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {items.map((i) => <NavLink key={i.href} item={i} active={active(i.href)} small={small} />)}
        {sections.map((sec) => <NavGroup key={sec.section} section={sec} active={active} small={small} />)}
      </nav>
      {onToggle && (
        <button onClick={onToggle} className="flex h-12 shrink-0 items-center justify-center gap-2 border-t border-line text-xs text-muted hover:bg-surface-2 hover:text-fg" aria-label={small ? 'Expand menu' : 'Collapse menu'}>
          {small ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
        </button>
      )}
    </div>
  );
}

/** A menu group that opens and closes; it opens by itself when you are on one of its screens. nested: a group inside a group. */
function NavGroup({ section, active, small, nested }: { section: NavSection; active: Nav['active']; small?: boolean; nested?: boolean }) {
  const holdsCurrent = section.items.some((i) => active(i.href));
  const [toggled, setOpen] = useState<boolean | null>(null);
  const open = toggled ?? holdsCurrent;
  const body = useRef<HTMLDivElement>(null);
  const toggle = () => {
    setOpen(!open);
    // Opened low in the menu: once it is open (200 ms), scroll until all of it shows.
    if (!open) setTimeout(() => body.current?.scrollIntoView({ block: 'nearest' }), 220);
  };
  if (small) {
    // Collapsed menu: the group's screens as icons, with a thin divider between groups.
    return <div className="border-t border-line/60 pt-1">{section.items.map((i) => <NavLink key={i.href} item={i} small active={active(i.href)} />)}</div>;
  }
  const I = section.icon;
  const { loose, groups } = split(section);
  return (
    <div>
      <button onClick={toggle} aria-expanded={open} className={`flex w-full items-center gap-3 rounded-ctl pr-3 text-sm outline-none transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand ${nested ? 'h-9 pl-10' : 'h-10 pl-3'} ${holdsCurrent ? 'font-medium text-fg' : 'text-fg/80'}`}>
        {!nested && <I className="h-[18px] w-[18px] shrink-0" />}
        <span className="flex-1 text-left">{section.section}</span>
        <ChevronDown className={`h-4 w-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div ref={body} className={`grid transition-all duration-200 ${open ? 'grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <div className={`relative space-y-0.5 py-1 ${nested ? 'ml-6' : ''} before:absolute before:bottom-2 before:left-[21px] before:top-2 before:w-px before:bg-line`}>
            {loose.map((i) => <NavLink key={i.href} item={i} nested active={active(i.href)} />)}
            {groups.map((g) => <NavGroup key={g.section} section={g} active={active} nested />)}
          </div>
        </div>
      </div>
    </div>
  );
}

/** One group's screens in a panel that opens from a button. Closes on a choice, a click elsewhere, Escape, or another page. */
function useFly(path: string, ref: RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState<{ group: string; path: string } | null>(null);
  const group = open?.path === path ? open.group : null;
  useEffect(() => {
    if (!group) return;
    const out = (e: Event) => !ref.current?.contains(e.target as Node) && setOpen(null);
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      ref.current?.querySelector<HTMLElement>('[aria-expanded=true]')?.focus();
      setOpen(null);
    };
    document.addEventListener('pointerdown', out);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', out);
      document.removeEventListener('keydown', key);
    };
  }, [group, ref]);
  return { group, close: () => setOpen(null), toggle: (g: string) => setOpen(group === g ? null : { group: g, path }) };
}
function Fly({ section, active, onPick, className }: { section: NavSection; active: Nav['active']; onPick: () => void; className: string }) {
  const { loose, groups } = split(section);
  return (
    <div className={`panel solid rise absolute z-50 w-max max-w-[calc(100vw-24px)] p-2 ${className}`} onClick={onPick}>
      {[{ ...section, items: loose }, ...groups].filter((g) => g.items.length).map((g, n) => (
        <div key={g.section} className={n ? 'mt-2 border-t border-line pt-1' : ''}>
          <p className="px-2 pb-2 pt-1 text-xs font-medium text-muted">{g.section}</p>
          <ul className={`grid gap-1 ${section.items.length > 4 ? 'grid-cols-2' : ''}`}>
            {g.items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} aria-current={active(i.href) ? 'page' : undefined} className={`flex items-center gap-2.5 whitespace-nowrap rounded-ctl px-2.5 py-2 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${active(i.href) ? 'bg-brand font-medium text-brand-fg' : 'text-fg hover:bg-surface-2'}`}>
                  <i.icon className="h-4 w-4 shrink-0" />{i.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function TopMenu({ items, sections, active, path }: Nav) {
  const ref = useRef<HTMLElement>(null);
  const fly = useFly(path, ref);
  const look = (on: boolean) => `relative flex h-11 items-center gap-1.5 whitespace-nowrap px-2.5 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-brand lg:px-3.5 ${on ? 'font-medium text-fg after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand' : 'text-muted hover:text-fg'}`;
  return (
    <nav ref={ref} aria-label="Main" className="hidden border-t border-line/70 md:block">
      <div className="mx-auto flex max-w-[1440px] px-3 lg:px-5">
        {items.map((i) => <Link key={i.href} href={i.href} aria-current={active(i.href) ? 'page' : undefined} className={look(active(i.href))}>{i.label}</Link>)}
        {sections.map((s, n) => (
          <div key={s.section} className="relative">
            <button onClick={() => fly.toggle(s.section)} aria-expanded={fly.group === s.section} className={look(s.items.some((i) => active(i.href)))}>{s.section}<ChevronDown className={`h-3.5 w-3.5 transition-transform ${fly.group === s.section ? 'rotate-180' : ''}`} /></button>
            {fly.group === s.section && <Fly section={s} active={active} onPick={fly.close} className={`top-full mt-1 ${n > sections.length - 3 ? 'right-0' : 'left-0'}`} />}
          </div>
        ))}
      </div>
    </nav>
  );
}

const RAIL = 'flex w-full flex-col items-center gap-1 rounded-ctl py-2 text-[10px] font-medium leading-none outline-none transition focus-visible:ring-2 focus-visible:ring-brand';
const railLook = (on: boolean) => (on ? 'bg-brand text-brand-fg' : 'text-fg/70 hover:bg-surface-2 hover:text-fg');

/** Midnight: pick a group on the rail; its screens stay open beside it. */
function DoubleMenu({ items, sections, active, path, logo, name, small, onToggle }: Nav & { logo: ReactNode; name: string; small: boolean; onToggle: () => void }) {
  const here = sections.find((s) => s.items.some((i) => active(i.href))) ?? sections[0];
  const [picked, setPicked] = useState<{ group: string; path: string } | null>(null);
  const shown = sections.find((s) => picked?.path === path && s.section === picked.group) ?? here;
  return (
    <aside className="menu-dark sticky top-[var(--bar)] hidden h-[calc(100vh-var(--bar))] shrink-0 border-r border-line bg-sidebar md:flex">
      <div className="no-scrollbar flex w-[84px] flex-col items-center gap-1 overflow-y-auto border-r border-line px-2 py-4">
        <span className="mb-3">{logo}</span>
        <nav aria-label="Main" className="flex w-full flex-col gap-1">
          {items.map((i) => <Link key={i.href} href={i.href} aria-current={active(i.href) ? 'page' : undefined} className={`${RAIL} ${railLook(active(i.href))}`}><i.icon className="h-5 w-5" /><span className="max-w-full truncate px-1 pb-0.5">{i.label}</span></Link>)}
          {sections.map((s) => (
            <button key={s.section} aria-expanded={!small && shown === s} onClick={() => { setPicked({ group: s.section, path }); if (small) onToggle(); }} className={`${RAIL} ${railLook(s === here && !items.some((i) => active(i.href)))} ${shown === s && !small ? 'ring-1 ring-brand' : ''}`}><s.icon className="h-5 w-5" /><span className="max-w-full truncate px-1 pb-0.5">{s.section}</span></button>
          ))}
        </nav>
      </div>
      {shown && !small && (
        <div className="flex w-52 flex-col p-3">
          <p className="truncate px-3 pt-2 text-sm font-semibold text-fg">{name}</p>
          <p className="px-3 pb-3 pt-4 text-xs text-muted">{shown.section}</p>
          <nav aria-label={shown.section} className="no-scrollbar flex-1 space-y-1 overflow-y-auto">
            {split(shown).loose.map((i) => <NavLink key={i.href} item={i} active={active(i.href)} />)}
            {split(shown).groups.map((g) => <NavGroup key={g.section} section={g} active={active} />)}
          </nav>
          <button onClick={onToggle} className="flex items-center justify-center gap-2 rounded-ctl py-2 text-xs text-muted hover:bg-surface-2 hover:text-fg" aria-label="Collapse menu"><ChevronsLeft className="h-4 w-4" /> Collapse</button>
        </div>
      )}
    </aside>
  );
}

function RailMenu({ items, sections, active, path, logo }: Nav & { logo: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const fly = useFly(path, ref);
  return (
    <aside ref={ref} className="menu-dark sticky top-[var(--bar)] z-40 hidden h-[calc(100vh-var(--bar)-28px)] w-[72px] shrink-0 flex-col items-center border-r border-line bg-sidebar px-1.5 py-1.5 md:flex">
      <span className="mb-2">{logo}</span>
      <nav aria-label="Main" className="flex w-full flex-col gap-0.5">
        {items.map((i) => <Link key={i.href} href={i.href} aria-current={active(i.href) ? 'page' : undefined} className={`${RAIL} ${railLook(active(i.href))}`}><i.icon className="h-[18px] w-[18px]" /><span className="max-w-full truncate px-0.5 pb-0.5">{i.label}</span></Link>)}
        {sections.map((s, n) => (
          <div key={s.section} className="relative">
            <button onClick={() => fly.toggle(s.section)} aria-expanded={fly.group === s.section} className={`${RAIL} ${railLook(s.items.some((i) => active(i.href)))} ${fly.group === s.section ? 'ring-1 ring-brand' : ''}`}><s.icon className="h-[18px] w-[18px]" /><span className="max-w-full truncate px-0.5 pb-0.5">{s.section}</span></button>
            {fly.group === s.section && <Fly section={s} active={active} onPick={fly.close} className={`left-full ml-2.5 ${n > 3 ? 'bottom-0' : 'top-0'}`} />}
          </div>
        ))}
      </nav>
    </aside>
  );
}

function Dock({ items, sections, active, path }: Nav) {
  const ref = useRef<HTMLElement>(null);
  const fly = useFly(path, ref);
  const look = (on: boolean) => `flex h-12 min-w-11 flex-col items-center justify-center gap-1 rounded-[16px] px-1 text-[10px] font-medium leading-none outline-none transition duration-200 focus-visible:ring-2 focus-visible:ring-brand md:h-14 md:min-w-[72px] md:px-2 md:text-[11px] md:hover:-translate-y-1 ${on ? 'bg-brand text-brand-fg shadow-lg' : 'text-fg/75 hover:bg-surface-2 hover:text-fg'}`;
  const many = items.length > 7;
  return (
    <nav ref={ref} aria-label="Main" className="panel floats fixed bottom-3 left-1/2 z-40 max-w-[calc(100vw-16px)] -translate-x-1/2 !rounded-[22px] p-1.5 shadow-2xl">
      <div className={`flex gap-0.5 md:gap-1 ${many ? 'no-scrollbar overflow-x-auto md:overflow-visible' : ''}`}>
        {items.map((i) => <Link key={i.href} href={i.href} aria-current={active(i.href) ? 'page' : undefined} className={look(active(i.href))}><i.icon className="h-5 w-5" /><span className="whitespace-nowrap">{i.label}</span></Link>)}
        {sections.map((s) => (
          <button key={s.section} onClick={() => fly.toggle(s.section)} aria-expanded={fly.group === s.section} className={`${look(s.items.some((i) => active(i.href)))} ${fly.group === s.section ? 'ring-1 ring-brand' : ''}`}><s.icon className="h-5 w-5" /><span className="max-w-14 truncate md:max-w-none">{s.section}</span></button>
        ))}
      </div>
      {sections.map((s) => fly.group === s.section && <Fly key={s.section} section={s} active={active} onPick={fly.close} className="bottom-full left-1/2 mb-3 w-max min-w-56 max-w-[calc(100vw-16px)] -translate-x-1/2" />)}
    </nav>
  );
}

// ============================================================= status line

const online = (f: () => void) => {
  window.addEventListener('online', f);
  window.addEventListener('offline', f);
  return () => {
    window.removeEventListener('online', f);
    window.removeEventListener('offline', f);
  };
};
function StatusLine({ place, person, timezone }: { place: string; person: string; timezone?: string }) {
  const on = useSyncExternalStore(online, () => navigator.onLine, () => true);
  const [now, setNow] = useState('');
  useEffect(() => {
    const clock = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const tick = () => setNow(clock.format(new Date()));
    const t = setInterval(tick, 1000);
    tick();
    return () => clearInterval(t);
  }, [timezone]);
  return (
    <footer aria-label="Status" className="menu-dark fixed inset-x-0 bottom-0 z-40 hidden h-7 items-center gap-5 border-t border-line bg-sidebar px-3 text-[11px] text-muted md:flex">
      <span className={`flex items-center gap-1.5 ${on ? 'text-ok' : 'text-bad'}`}>{on ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}{on ? 'Connected' : 'No internet'}</span>
      <span className="truncate text-fg">{place}</span>
      <span className="ml-auto truncate">{person}</span>
      <span className="tabular-nums text-fg">{now}</span>
    </footer>
  );
}
