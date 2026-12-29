/**
 * The side menu. An item shows only when the user holds its permission; the same rule blocks the screen if its address is typed in.
 * (The API still checks it on every call.)
 */
import { BarChart3, Bell, Building2, CalendarCheck, ClipboardCheck, FileBarChart, Handshake, LayoutDashboard, LifeBuoy, LucideIcon, Mail, MapPin, MessageCircle, Sparkles, Package, Plug, Radar, ReceiptText, Route, ScrollText, Settings, Settings2, Shield, Tags, Truck, UserRound, Users, Wallet, ListChecks } from 'lucide-react';
import type { Switches } from './session';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** One key, or several (any one is enough). */
  permission?: string | string[];
  /** The switch in Settings it goes by. */
  part?: keyof Switches;
  /** A group inside its section that opens and closes. It comes after the section's other screens. */
  group?: NavGroup;
}

export interface NavGroup {
  label: string;
  icon: LucideIcon;
}

export interface NavSection {
  section: string;
  icon: LucideIcon;
  items: NavItem[];
}

export const HOME: NavItem = { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, permission: 'dashboard.view' };

/** How the business is set up, inside Admin. */
const CONFIGURATION: NavGroup = { label: 'Configuration', icon: Settings2 };

/** A section without a single screen for this person isn't shown. */
export const NAV: NavSection[] = [
  {
    section: 'Deliveries',
    icon: Truck,
    items: [
      { label: 'Live map', href: '/command-center', icon: Radar, permission: 'fleet.view' },
      { label: "Today's deliveries", href: '/today', icon: CalendarCheck, permission: 'shipments.view' },
      { label: 'All deliveries', href: '/shipments', icon: Package, permission: 'shipments.view' },
      { label: 'Routes', href: '/routes', icon: Route, permission: 'shipments.view' },
      { label: 'Riders', href: '/drivers', icon: UserRound, permission: 'fleet.view' },
      { label: 'Vehicles', href: '/vehicles', icon: Truck, permission: 'fleet.view' },
    ],
  },
  {
    section: 'Clients',
    icon: Handshake,
    items: [
      { label: 'Clients', href: '/customers', icon: Handshake, permission: 'partners.view', part: 'clients' },
      { label: 'Invoices', href: '/invoices', icon: ReceiptText, permission: 'invoices.view', part: 'clients' },
    ],
  },
  {
    section: 'Insights',
    icon: BarChart3,
    items: [
      { label: 'Ask Atlas', href: '/ask', icon: Sparkles, permission: 'ai.ask', part: 'askAtlas' },
      { label: 'Reports', href: '/reports', icon: FileBarChart, permission: 'dashboard.view' },
      { label: 'Notifications', href: '/notifications', icon: Bell, permission: 'shipments.view' },
    ],
  },
  {
    section: 'Admin',
    icon: Settings,
    items: [
      { label: 'Users and access', href: '/employees', icon: Users, permission: 'employees.view' },
      { label: 'Roles', href: '/roles', icon: Shield, permission: 'employees.view' },
      { label: 'Branches', href: '/branches', icon: MapPin, permission: 'employees.view' },
      { label: 'Your Atlas plan', href: '/billing', icon: Wallet, permission: 'billing.manage' },
      { label: 'Support', href: '/support', icon: LifeBuoy },
      { label: 'Settings', href: '/settings', icon: Settings, permission: 'settings.view', group: CONFIGURATION },
      { label: 'Message templates', href: '/templates', icon: Mail, permission: 'settings.view', group: CONFIGURATION },
      { label: 'Integrations', href: '/integrations', icon: Plug, permission: 'settings.view', group: CONFIGURATION },
    ],
  },
];

/** Pages under a screen that need something else than the screen itself. The API decides whose record it may be. */
const PAGES: NavItem[] = [
  { label: 'All deliveries', href: '/following', icon: Package },
  { label: 'Live map', href: '/messages', icon: MessageCircle },
  { label: 'Routes', href: '/routes/suggest', icon: Route, permission: 'shipments.dispatch' },
  { label: 'Routes', href: '/routes/new', icon: Route, permission: 'shipments.dispatch' },
  { label: "Today's deliveries", href: '/today/paste', icon: CalendarCheck, permission: 'shipments.manage' },
  { label: "Today's deliveries", href: '/today/tell', icon: CalendarCheck, permission: 'shipments.dispatch' },
  { label: "Today's deliveries", href: '/today/requests', icon: CalendarCheck, permission: 'partners.view', part: 'clients' },
  { label: "Today's deliveries", href: '/today/cash/give-in', icon: CalendarCheck, permission: 'cash.receive', part: 'cashAtDoor' },
  { label: "Today's deliveries", href: '/today/cash', icon: CalendarCheck, permission: 'cash.view', part: 'cashAtDoor' },
  { label: "Today's deliveries", href: '/today/close', icon: CalendarCheck, permission: 'cash.view', part: 'closeDay' },
  { label: "Today's deliveries", href: '/today/pay', icon: CalendarCheck, permission: 'cash.payout' },
  { label: 'Invoices', href: '/invoices/new', icon: ReceiptText, permission: 'invoices.manage', part: 'clients' },
  { label: 'Message templates', href: '/templates/new', icon: Mail, permission: 'settings.manage' },
  { label: 'Message templates', href: '/templates/edit', icon: Mail, permission: 'settings.manage' },
  { label: 'Message templates', href: '/templates/send', icon: Mail, permission: 'settings.manage' },
];

/** The menu of the people who run Atlas (src/app/platform), each with its platform permission. The API checks the same on every call. */
export const PLATFORM_NAV: (NavItem & { permission: string })[] = [
  { label: 'Overview', href: '/platform', icon: LayoutDashboard, permission: 'businesses.view' },
  { label: 'Businesses', href: '/platform/tenants', icon: Building2, permission: 'businesses.view' },
  { label: 'Billing', href: '/platform/billing', icon: Wallet, permission: 'billing.view' },
  { label: 'Support', href: '/platform/support', icon: LifeBuoy, permission: 'support.view' },
  { label: 'Plans', href: '/platform/plans', icon: Tags, permission: 'plans.view' },
  { label: 'Forms', href: '/platform/forms', icon: ListChecks, permission: 'businesses.view' },
  { label: 'Message templates', href: '/platform/templates', icon: Mail, permission: 'templates.view' },
  { label: 'Consent', href: '/platform/consent', icon: ScrollText, permission: 'consent.view' },
  { label: 'Activity', href: '/platform/activity', icon: ClipboardCheck, permission: 'activity.view' },
];
/** The Atlas team itself. */
export const PLATFORM_PEOPLE: NavItem[] = [
  { label: 'Sign-ins', href: '/platform/team', icon: Users, permission: 'team.view' },
  { label: 'Roles', href: '/platform/roles', icon: Shield, permission: 'team.view' },
];
/** Pages under those screens that need more than seeing the list. */
const PLATFORM_PAGES: [RegExp, string][] = [
  [/^\/platform\/tenants\/new$/, 'businesses.create'],
  [/^\/platform\/tenants\/[^/]+\/setup$/, 'businesses.setup'],
  [/^\/platform\/tenants\/[^/]+\/billing$/, 'billing.manage'],
  [/^\/platform\/billing\/(new|[^/]+\/edit)$/, 'billing.manage'],
  [/^\/platform\/plans\/.+/, 'plans.manage'],
  [/^\/platform\/roles\/new$/, 'team.roles'],
  [/^\/platform\/consent\/[^/]+$/, 'consent.manage'],
  [/^\/platform\/templates\/(new|edit\/[^/]+)$/, 'templates.manage'],
  [/^\/platform\/templates\/send\/[^/]+$/, 'templates.send'],
];
/** The platform permission an address needs. */
export const platformPageNeeds = (path: string) =>
  PLATFORM_PAGES.find(([at]) => at.test(path))?.[1] ?? ([...PLATFORM_NAV, ...PLATFORM_PEOPLE].filter((i) => path === i.href || path.startsWith(`${i.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.permission as string | undefined);

const ALL = [HOME, ...NAV.flatMap((s) => s.items)];

/** A section's own screens, and the groups inside it (whose items no longer name the group, or it would hold itself). */
export function split({ items }: NavSection): { loose: NavItem[]; groups: NavSection[] } {
  const groups = [...new Set(items.flatMap((i) => i.group ?? []))];
  return { loose: items.filter((i) => !i.group), groups: groups.map((g) => ({ section: g.label, icon: g.icon, items: items.filter((i) => i.group === g).map((i) => ({ ...i, group: undefined })) })) };
}

const covers = (i: NavItem, path: string) => path === i.href || path.startsWith(`${i.href}/`);
/** The closest one only: an address inside another belongs to the longer one. */
export const closest = (items: NavItem[], path: string): NavItem | undefined => items.filter((i) => covers(i, path)).sort((a, b) => b.href.length - a.href.length)[0];

/** The menu item a path belongs to (longest match), or undefined for paths not in the menu. */
export function navItemFor(path: string): NavItem | undefined {
  return closest([...ALL, ...PAGES], path);
}
