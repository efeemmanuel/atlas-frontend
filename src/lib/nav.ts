/**
 * The side menu. An item shows only when its module is on for the business and the user
 * holds its permission; the same rule blocks the screen if its address is typed in.
 * (The API still checks both on every call.)
 */
import { ArrowLeftRight, BarChart3, Bell, Boxes, Building2, CalendarCheck, CalendarDays, CircleUserRound, ClipboardCheck, ClipboardList, CloudOff, Factory, FileBarChart, FlaskConical, Handshake, LayoutDashboard, LifeBuoy, LucideIcon, Mail, MessageCircle, MapPin, MessageCircleQuestion, MessageSquareText, Network, Package, PackageCheck, PackageX, Palette, Plug, Radar, Receipt, ReceiptText, Route, Scale, ScanText, ScrollText, Settings, Settings2, Shield, ShieldAlert, ShoppingCart, SlidersHorizontal, Tags, Truck, UserRound, Users, Wallet, Warehouse, Workflow } from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  /** Another address that belongs to it: its second tab. */
  also?: string;
  icon: LucideIcon;
  module?: string;
  /** One key, or several (any one is enough). */
  permission?: string | string[];
  /** What it needs instead while its module is off for the business. */
  instead?: { module: string; permission: string };
  /** For the people who work here: not for someone from Atlas looking inside. */
  own?: boolean;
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

export const HOME: NavItem = { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, module: 'reports', permission: 'dashboard.view' };

/** How the business is set up, inside Admin. */
const CONFIGURATION: NavGroup = { label: 'Configuration', icon: Settings2 };

/** Logistics, Supply chain (with its stock) and Insight follow the three sector packs; a section without a single screen isn't shown. */
export const NAV: NavSection[] = [
  {
    section: 'Logistics',
    icon: Truck,
    items: [
      { label: 'Command center', href: '/command-center', icon: Radar, module: 'fleet', permission: 'vehicles.view', instead: { module: 'shipments', permission: 'shipments.view' } },
      { label: 'Today', href: '/today', icon: CalendarCheck, module: 'shipments', permission: 'shipments.view' },
      { label: 'Shipments', href: '/shipments', icon: Truck, module: 'shipments', permission: 'shipments.view' },
      { label: 'Routes', href: '/routes', icon: Route, module: 'routes', permission: 'shipments.view' },
      { label: 'Vehicles', href: '/vehicles', icon: Truck, module: 'fleet', permission: 'vehicles.view' },
      { label: 'Drivers', href: '/drivers', icon: UserRound, module: 'fleet', permission: 'drivers.view' },
      { label: 'Delivery costs', href: '/delivery-costs', icon: Receipt, module: 'costs', permission: 'costs.view' },
    ],
  },
  {
    section: 'Supply chain',
    icon: Workflow,
    items: [
      { label: 'Processes', href: '/plans', also: '/processes', icon: Workflow, module: 'plans', permission: 'processes.view' },
      { label: 'Orders', href: '/orders', icon: ShoppingCart, module: 'orders', permission: 'orders.view' },
      { label: 'Transfers', href: '/transfers', icon: ArrowLeftRight, module: 'transfers', permission: 'transfers.view' },
      { label: 'Goods receipts', href: '/goods-receipts', icon: PackageCheck, module: 'stock_records', permission: 'inventory.view' },
      { label: 'Production', href: '/production', icon: Factory, module: 'production', permission: 'production.view' },
      { label: 'Recipes', href: '/recipes', icon: FlaskConical, module: 'production', permission: 'recipes.view' },
      { label: 'Products', href: '/products', icon: Package, module: 'products', permission: 'products.view' },
      { label: 'Categories & units', href: '/product-setup', icon: Tags, module: 'products', permission: 'products.view' },
      { label: 'Warehouses', href: '/warehouses', icon: Warehouse, module: 'locations', permission: 'locations.view' },
      { label: 'Suppliers', href: '/suppliers', icon: Building2, module: 'suppliers', permission: 'partners.view' },
      { label: 'AI orders', href: '/ai-orders', icon: MessageSquareText, module: 'ai_orders', permission: 'ai.orders' },
      { label: 'AI paperwork', href: '/ai-paperwork', icon: ScanText, module: 'ai_paperwork', permission: 'ai.paperwork' },
    ],
  },
  {
    section: 'Stock',
    icon: Boxes,
    items: [
      { label: 'Stock levels', href: '/stock', icon: Boxes, module: 'inventory', permission: 'inventory.view' },
      { label: 'Goods matching', href: '/goods-matching', icon: Scale, module: 'inventory', permission: 'chain.view' },
      { label: 'Stock counts', href: '/stock-counts', icon: ClipboardList, module: 'counts', permission: ['counts.view', 'counts.fill', 'counts.approve'] },
      { label: 'Handovers', href: '/handovers', icon: ClipboardCheck, module: 'stock_records', permission: ['handovers.make', 'handovers.check', 'handovers.decide'] },
      { label: 'Damage & losses', href: '/losses', icon: PackageX, module: 'stock_records', permission: ['inventory.view', 'inventory.adjust', 'losses.confirm', 'losses.approve'] },
      { label: 'Adjustments', href: '/stock-adjustments', icon: SlidersHorizontal, module: 'stock_records', permission: 'inventory.view' },
    ],
  },
  {
    section: 'Customers',
    icon: Handshake,
    items: [
      { label: 'Customers', href: '/customers', icon: Handshake, module: 'customers', permission: 'partners.view' },
      { label: 'Invoices', href: '/invoices', icon: ReceiptText, module: 'invoices', permission: 'invoices.view' },
    ],
  },
  {
    section: 'Insight',
    icon: BarChart3,
    items: [
      { label: 'Ask Atlas', href: '/ask', icon: MessageCircleQuestion, module: 'assistant', permission: 'ai.ask' },
      { label: 'Early warnings', href: '/warnings', icon: ShieldAlert, module: 'warnings', permission: 'warnings.view' },
      { label: 'Analytics', href: '/analytics', icon: BarChart3, module: 'analytics', permission: 'analytics.view' },
      { label: 'Reports', href: '/reports', icon: FileBarChart, module: 'reports', permission: 'reports.view' },
      { label: 'Notifications', href: '/notifications', icon: Bell, module: 'alerts', permission: 'alerts.view' },
    ],
  },
  {
    section: 'People',
    icon: Users,
    items: [
      { label: 'My space', href: '/my-space', icon: CircleUserRound, module: 'staff', own: true },
      { label: 'Staff', href: '/staff', icon: Network, module: 'staff', permission: 'staff.view' },
      { label: 'Leave', href: '/leave', icon: CalendarDays, module: 'staff', permission: 'leave.view' },
    ],
  },
  {
    section: 'Admin',
    icon: Settings,
    items: [
      { label: 'Users and access', href: '/employees', icon: Users, permission: 'employees.view' },
      { label: 'Roles', href: '/roles', icon: Shield, permission: 'roles.view' },
      { label: 'Branches', href: '/branches', icon: MapPin, module: 'branches', permission: 'branches.view' },
      { label: 'Offline updates', href: '/offline-updates', icon: CloudOff, permission: ['shipments.dispatch', 'shipments.deliver', 'transfers.dispatch', 'transfers.receive', 'inventory.receive', 'inventory.adjust'] },
      { label: 'Atlas bills', href: '/billing', icon: Wallet, permission: 'billing.view' },
      { label: 'Support', href: '/support', icon: LifeBuoy, permission: 'support.use' },
      { label: 'Settings', href: '/settings', icon: Settings, permission: 'settings.view', group: CONFIGURATION },
      { label: 'Appearance', href: '/appearance', icon: Palette, permission: 'appearance.manage', group: CONFIGURATION },
      { label: 'Message templates', href: '/templates', icon: Mail, permission: 'templates.view', group: CONFIGURATION },
      { label: 'Integrations', href: '/integrations', icon: Plug, permission: 'integrations.view', group: CONFIGURATION },
    ],
  },
];

/** Pages under a screen that need something else than the screen itself. The API decides whose record it may be. */
const PAGES: NavItem[] = [
  { label: 'Processes', href: '/plans/new', icon: Workflow, module: 'plans', permission: 'processes.start' },
  { label: 'Processes', href: '/processes/new', icon: Workflow, module: 'plans', permission: 'processes.manage' },
  { label: 'Stock counts', href: '/stock-counts/sheets', icon: ClipboardList, module: 'counts' },
  { label: 'Stock counts', href: '/stock-counts/new', icon: ClipboardList, module: 'counts', permission: 'counts.start' },
  { label: 'Stock levels', href: '/stock-adjustments/opening', icon: Boxes, module: 'inventory', permission: 'inventory.opening' },
  { label: 'Stock levels', href: '/stock/came-in', icon: Boxes, module: 'inventory', permission: 'inventory.receive' },
  { label: 'Damage & losses', href: '/losses/new', icon: PackageX, module: 'stock_records', permission: 'inventory.adjust' },
  { label: 'Recipes', href: '/recipes/new', icon: FlaskConical, module: 'production', permission: 'recipes.manage' },
  { label: 'Shipments', href: '/following', icon: Truck, module: 'shipments' },
  { label: 'Command center', href: '/messages', icon: MessageCircle, module: 'shipments' },
  { label: 'Routes', href: '/routes/suggest', icon: Route, module: 'routes', permission: 'shipments.assign' },
  { label: 'Routes', href: '/routes/new', icon: Route, module: 'routes', permission: 'shipments.assign' },
  { label: 'Today', href: '/today/cash/give-in', icon: CalendarCheck, module: 'cash', permission: 'cash.receive' },
  { label: 'Today', href: '/today/cash', icon: CalendarCheck, module: 'cash', permission: 'cash.view' },
  { label: 'Vehicles', href: '/vehicles/given-out/new', icon: Truck, module: 'hires', permission: 'hires.manage' },
  { label: 'Vehicles', href: '/vehicles/given-out', icon: Truck, module: 'hires', permission: 'hires.view' },
  { label: 'Invoices', href: '/invoices/new', icon: ReceiptText, module: 'invoices', permission: 'invoices.manage' },
  { label: 'Prices', href: '/products/prices', icon: Tags, module: 'products', permission: ['products.prices'] },
  { label: 'Staff', href: '/staff/people', icon: Network, module: 'staff' },
  { label: 'Leave', href: '/leave/requests', icon: CalendarDays, module: 'staff' },
  { label: 'Leave', href: '/leave/setup', icon: CalendarDays, module: 'staff', permission: 'leave.setup' },
  { label: 'Message templates', href: '/templates/new', icon: Mail, permission: 'templates.manage' },
  { label: 'Message templates', href: '/templates/edit', icon: Mail, permission: 'templates.manage' },
  { label: 'Message templates', href: '/templates/send', icon: Mail, permission: 'templates.send' },
];

/** The menu of the people who run Atlas (src/app/platform), each with its platform permission. The API checks the same on every call. */
export const PLATFORM_NAV: (NavItem & { permission: string })[] = [
  { label: 'Overview', href: '/platform', icon: LayoutDashboard, permission: 'businesses.view' },
  { label: 'Businesses', href: '/platform/tenants', icon: Building2, permission: 'businesses.view' },
  { label: 'Billing', href: '/platform/billing', icon: Wallet, permission: 'billing.view' },
  { label: 'Support', href: '/platform/support', icon: LifeBuoy, permission: 'support.view' },
  { label: 'Sector packs', href: '/platform/packs', icon: Boxes, permission: 'packs.view' },
  { label: 'Plans', href: '/platform/plans', icon: Tags, permission: 'plans.view' },
  { label: 'Message templates', href: '/platform/templates', icon: Mail, permission: 'templates.view' },
  { label: 'Consent', href: '/platform/consent', icon: ScrollText, permission: 'consent.view' },
  { label: 'Activity', href: '/platform/activity', icon: ClipboardCheck, permission: 'activity.view' },
];
/** The Atlas team itself. My space is for everyone, whatever their role. */
export const PLATFORM_PEOPLE: NavItem[] = [
  { label: 'My space', href: '/platform/my-space', icon: CircleUserRound },
  { label: 'Staff', href: '/platform/staff', icon: Network, permission: 'staff.view' },
  { label: 'Leave', href: '/platform/leave', icon: CalendarDays, permission: 'leave.view' },
  { label: 'Sign-ins', href: '/platform/team', icon: Users, permission: 'team.view' },
  { label: 'Roles', href: '/platform/roles', icon: Shield, permission: 'team.view' },
];
/** Pages under those screens that need more than seeing the list, or (empty) nothing at all: the API decides whose record it may be. */
const PLATFORM_PAGES: [RegExp, string][] = [
  [/^\/platform\/(my-space|staff\/people\/[^/]+|leave\/requests\/[^/]+)$/, ''],
  [/^\/platform\/leave\/setup$/, 'leave.setup'],
  [/^\/platform\/tenants\/new$/, 'businesses.create'],
  [/^\/platform\/tenants\/[^/]+\/setup$/, 'businesses.setup'],
  [/^\/platform\/tenants\/[^/]+\/billing$/, 'billing.manage'],
  [/^\/platform\/billing\/(new|[^/]+\/edit)$/, 'billing.manage'],
  [/^\/platform\/packs\/.+/, 'packs.manage'],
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

const covers = (i: NavItem, path: string) => [i.href, i.also].some((h) => h && (path === h || path.startsWith(`${h}/`)));
/** The closest one only: an address inside another belongs to the longer one. */
export const closest = (items: NavItem[], path: string): NavItem | undefined => items.filter((i) => covers(i, path)).sort((a, b) => b.href.length - a.href.length)[0];

/** The menu item a path belongs to (longest match), or undefined for paths not in the menu. */
export function navItemFor(path: string): NavItem | undefined {
  return closest([...ALL, ...PAGES], path);
}
