/**
 * The frame round every screen, for a business and for the people who run Atlas: a quiet menu on the left with groups that
 * open, and a bar on top with the way back, the search and the person. On phones the menu slides in from the left.
 * --top is what a sticky part of a page stays under; --foot what a bar at the bottom stays above.
 */
'use client';
import { ChevronDown, ChevronLeft, ChevronsLeft, ChevronsRight, Menu as MenuIcon, Search, X } from 'lucide-react';
import Link from 'next/link';
import { CSSProperties, ReactNode, useRef, useState } from 'react';
import { useWide } from '@/lib/look';
import { NavItem, NavSection, split } from '@/lib/nav';
import { useRouter } from 'next/navigation';
import { usePageTitleValue } from '@/lib/page-title';
import { browserGoesTo, useCameFrom } from '@/lib/trail';

interface Nav { items: NavItem[]; sections: NavSection[]; active: (href: string) => boolean }

export function Frame({ name, note, logo, items, sections, active, path, bar, picker, phonePicker, tools, foot, onSearch, children }: Nav & {
  path: string;
  name: string;
  note?: string;
  logo: ReactNode;
  /** A bar over everything (a platform admin inside a business), 44px high. */
  bar?: ReactNode;
  /** The branch or business picker, and the same for the phone menu. */
  picker?: ReactNode;
  phonePicker?: ReactNode;
  tools: ReactNode;
  /** A small line at the bottom of the menu. */
  foot?: ReactNode;
  onSearch?: () => void;
  children: ReactNode;
}) {
  // The phone menu is open for the page it was opened on, so moving to another page closes it.
  const [phoneAt, setPhoneAt] = useState<string | null>(null);
  const [menu, setMenu] = useState(() => localStorage.getItem('atlas.menu'));
  const roomy = useWide(1024);
  const small = menu ? menu === 'small' : !roomy; // on a tablet it starts small
  const toggle = () => {
    localStorage.setItem('atlas.menu', small ? 'big' : 'small');
    setMenu(small ? 'big' : 'small');
  };
  const nav: Nav = { items, sections, active };

  const head = (wide = true) => (
    <span className="flex min-w-0 items-center gap-3">
      {logo}
      {wide && <span className="min-w-0 leading-tight"><span className="block truncate text-[15px] font-semibold text-fg">{name}</span>{note && <span className="block truncate text-xs text-muted">{note}</span>}</span>}
    </span>
  );
  const search = onSearch && (
    <button onClick={onSearch} title="Search (Ctrl K)" aria-label="Search" className="flex h-10 items-center gap-2.5 rounded-full text-sm text-muted outline-none transition hover:text-fg focus-visible:ring-2 focus-visible:ring-brand max-md:px-2.5 max-md:hover:bg-surface-2 md:w-full md:max-w-xl md:border md:border-edge md:bg-surface md:px-4">
      <Search aria-hidden className="h-[18px] w-[18px] shrink-0" /><span className="hidden min-w-0 flex-1 truncate text-left md:block">Search deliveries, clients, riders</span><kbd className="hidden font-sans text-xs lg:block">Ctrl K</kbd>
    </button>
  );
  const right = (
    <>
      {picker && <div className="hidden w-48 sm:block">{picker}</div>}
      <div className="flex items-center gap-1">{tools}</div>
    </>
  );
  const burger = <button className="rounded-ctl p-2 text-fg hover:bg-surface-2 md:hidden" onClick={() => setPhoneAt(path)} aria-label="Open menu"><MenuIcon className="h-5 w-5" /></button>;

  return (
    <div className="frame" style={{ '--bar': bar ? '44px' : '0px' } as CSSProperties}>
      {bar}
      <div className="frame-row flex min-h-[calc(100vh-var(--bar))]">
        <aside className="sticky top-[var(--bar)] hidden h-[calc(100vh-var(--bar))] shrink-0 border-r border-line md:block">
          <SideMenu {...nav} head={head(!small)} small={small} foot={foot} onToggle={toggle} />
        </aside>

        {phoneAt === path && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setPhoneAt(null)} />
            <aside className="panel solid absolute inset-y-2 left-2 flex flex-col overflow-hidden">
              <button className="absolute right-3 top-5 z-10 text-muted" onClick={() => setPhoneAt(null)} aria-label="Close menu"><X className="h-5 w-5" /></button>
              <SideMenu {...nav} head={head()} small={false} foot={foot} />
              {phonePicker && <div className="mt-auto px-3 pb-3 sm:hidden">{phonePicker}</div>}
            </aside>
          </div>
        )}

        <div className="frame-body flex min-w-0 flex-1 flex-col">
          <header className="frame-top sticky top-[var(--bar)] z-30">
            <div className="flex h-full items-center gap-2 px-3 md:gap-4 md:px-7">
              <div className="flex min-w-0 flex-1 items-center gap-1">{burger}<WayBack /></div>
              {search && <div className="flex justify-center md:flex-[2]">{search}</div>}
              <div className="flex items-center justify-end gap-2 md:flex-1">{right}</div>
            </div>
          </header>
          <main className="frame-main min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </div>
  );
}

/** The way back: to the page they came from, else the list. The page itself says its title. */
function WayBack() {
  const t = usePageTitleValue(), from = useCameFrom(), router = useRouter();
  if (!t?.crumbs || t.crumbs.length < 2) return null;
  const back = from ? { href: from.url, label: from.title } : { href: t.crumbs[0].href ?? '#', label: t.crumbs[0].label };
  return (
    <nav aria-label="Breadcrumb" className="crumbs min-w-0">
      <Link href={back.href} onClick={(e) => { if (from && !e.metaKey && !e.ctrlKey && browserGoesTo(back.href)) { e.preventDefault(); router.back(); } }} className="flex min-w-0 items-center gap-1 rounded-ctl py-1.5 pr-2 text-sm font-medium text-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-brand">
        <ChevronLeft aria-hidden className="h-4 w-4 shrink-0" /><span className="truncate"><span className="sr-only">Back to </span>{back.label}</span>
      </Link>
    </nav>
  );
}

export function NavLink({ item, active, small, nested }: { item: NavItem; active: boolean; small?: boolean; nested?: boolean }) {
  const I = item.icon;
  return (
    <Link
      href={item.href}
      title={small ? item.label : undefined}
      aria-label={small ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={`group relative flex items-center gap-3 rounded-ctl text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${small ? 'h-11 justify-center' : nested ? 'h-9 pl-[42px] pr-3' : 'h-10 px-3'} ${active ? 'bg-brand-soft font-medium text-brand' : 'text-fg/75 hover:bg-surface-2 hover:text-fg'}`}
    >
      {(!nested || small) && <I className="h-[18px] w-[18px] shrink-0" />}
      {!small && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

function SideMenu({ items, sections, active, head, small, foot, onToggle }: Nav & { head: ReactNode; small: boolean; foot?: ReactNode; onToggle?: () => void }) {
  return (
    <div className={`flex h-full min-h-0 flex-col ${small ? 'w-[76px]' : 'w-60'} transition-[width] duration-200`}>
      <div className={`flex h-16 shrink-0 items-center gap-3 ${small ? 'justify-center' : 'px-5'}`}>{head}</div>
      <nav aria-label="Main" className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {items.map((i) => <NavLink key={i.href} item={i} active={active(i.href)} small={small} />)}
        {sections.map((sec) => <NavGroup key={sec.section} section={sec} active={active} small={small} />)}
      </nav>
      {!small && foot}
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
          <div className={`space-y-0.5 py-1 ${nested ? 'ml-6' : ''}`}>
            {loose.map((i) => <NavLink key={i.href} item={i} nested active={active(i.href)} />)}
            {groups.map((g) => <NavGroup key={g.section} section={g} active={active} nested />)}
          </div>
        </div>
      </div>
    </div>
  );
}

