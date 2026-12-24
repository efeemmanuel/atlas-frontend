/**
 * The side menu. An item shows only when its module is on for the business and the user
 * holds its permission; the same rule blocks the screen if its address is typed in.
 * (The API still checks both on every call.)
 */
import { ArrowLeftRight, Banknote, BarChart3, Bell, Boxes, Building2, CalendarCheck, CalendarDays, CircleUserRound, ClipboardCheck, ClipboardList, CloudOff, Factory, FileBarChart, FlaskConical, HandCoins, Handshake, LayoutDashboard, LifeBuoy, LucideIcon, MapPin, MessageCircleQuestion, MessageSquareText, Network, Package, PackageCheck, PackageX, Palette, Plug, Radar, Receipt, ReceiptText, Route, Scale, ScanText, Settings, Shield, ShieldAlert, ShoppingCart, SlidersHorizontal, Tags, Truck, UserRound, Users, Wallet, Warehouse, Workflow } from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  /** Another address that belongs to it: its second tab. */
  also?: string;
  icon: LucideIcon;
  module?: string;
  /** One key, or several (any one is enough). */
  permission?: string | string[];
  /** For the people who work here: not for someone from Atlas looking inside. */
  own?: boolean;
}

export interface NavSection {
  section: string;
  icon: LucideIcon;
  items: NavItem[];
}

export const HOME: NavItem = { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, module: 'reports', permission: 'dashboard.view' };

export const NAV: NavSection[] = [
  {
    section: 'Operations',
    icon: Truck,
    items: [
      { label: 'Today', href: '/today', icon: CalendarCheck, module: 'shipments', permission: 'shipments.view' },
      { label: 'Plans', href: '/plans', also: '/processes', icon: Workflow, permission: 'processes.view' },
      { label: 'Orders', href: '/orders', icon: ShoppingCart, module: 'orders', permission: 'orders.view' },
      { label: 'Shipments', href: '/shipments', icon: Truck, module: 'shipments', permission: 'shipments.view' },
      { label: 'Routes', href: '/routes', icon: Route, module: 'shipments', permission: 'shipments.view' },
      { label: 'Transfers', href: '/transfers', icon: ArrowLeftRight, module: 'transfers', permission: 'transfers.view' },
      { label: 'Handovers', href: '/handovers', icon: ClipboardCheck, module: 'inventory', permission: ['handovers.make', 'handovers.check', 'handovers.decide'] },
      { label: 'Offline updates', href: '/offline-updates', icon: CloudOff, permission: ['shipments.dispatch', 'shipments.deliver', 'transfers.dispatch', 'transfers.receive', 'inventory.receive', 'inventory.adjust'] },
      { label: 'AI orders', href: '/ai-orders', icon: MessageSquareText, module: 'ai_orders', permission: 'ai.orders' },
      { label: 'AI paperwork', href: '/ai-paperwork', icon: ScanText, module: 'ai_paperwork', permission: 'ai.paperwork' },
      { label: 'Production', href: '/production', icon: Factory, module: 'production', permission: 'production.view' },
      { label: 'Recipes', href: '/recipes', icon: FlaskConical, module: 'production', permission: 'recipes.view' },
    ],
  },
  {
    section: 'Money',
    icon: Banknote,
    items: [
      { label: 'Invoices', href: '/invoices', icon: ReceiptText, module: 'invoices', permission: 'invoices.view' },
      { label: 'Payments', href: '/invoices/payments', icon: HandCoins, module: 'invoices', permission: 'invoices.view' },
    ],
  },
  {
    section: 'Stock',
    icon: Boxes,
    items: [
      { label: 'Stock levels', href: '/stock', icon: Boxes, module: 'inventory', permission: 'inventory.view' },
      { label: 'Goods matching', href: '/goods-matching', icon: Scale, module: 'inventory', permission: 'chain.view' },
      { label: 'Goods receipts', href: '/goods-receipts', icon: PackageCheck, module: 'inventory', permission: 'inventory.view' },
      { label: 'Stock counts', href: '/stock-counts', icon: ClipboardList, module: 'counts', permission: ['counts.view', 'counts.fill', 'counts.approve'] },
      { label: 'Damage & losses', href: '/losses', icon: PackageX, module: 'inventory', permission: ['inventory.view', 'inventory.adjust', 'losses.confirm', 'losses.approve'] },
      { label: 'Adjustments', href: '/stock-adjustments', icon: SlidersHorizontal, module: 'inventory', permission: 'inventory.view' },
    ],
  },
  {
    section: 'Fleet',
    icon: Truck,
    items: [
      { label: 'Command center', href: '/command-center', icon: Radar, module: 'fleet', permission: 'vehicles.view' },
      { label: 'Vehicles', href: '/vehicles', icon: Truck, module: 'fleet', permission: 'vehicles.view' },
      { label: 'Drivers', href: '/drivers', icon: UserRound, module: 'fleet', permission: 'drivers.view' },
      { label: 'Delivery costs', href: '/delivery-costs', icon: Receipt, module: 'costs', permission: 'costs.view' },
    ],
  },
  {
    section: 'Records',
    icon: Package,
    items: [
      { label: 'Products', href: '/products', icon: Package, module: 'products', permission: 'products.view' },
      { label: 'Categories & units', href: '/product-setup', icon: Tags, module: 'products', permission: 'products.view' },
      { label: 'Customers', href: '/customers', icon: Handshake, module: 'customers', permission: 'partners.view' },
      { label: 'Suppliers', href: '/suppliers', icon: Building2, module: 'suppliers', permission: 'partners.view' },
      { label: 'Warehouses', href: '/warehouses', icon: Warehouse, module: 'locations', permission: 'locations.view' },
    ],
  },
  {
    section: 'Insight',
    icon: BarChart3,
    items: [
      { label: 'Ask Atlas', href: '/ask', icon: MessageCircleQuestion, module: 'assistant', permission: 'ai.ask' },
      { label: 'Early warnings', href: '/warnings', icon: ShieldAlert, module: 'assistant', permission: 'warnings.view' },
      { label: 'Analytics', href: '/analytics', icon: BarChart3, module: 'reports', permission: 'analytics.view' },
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
      { label: 'Employees', href: '/employees', icon: Users, permission: 'employees.view' },
      { label: 'Roles', href: '/roles', icon: Shield, permission: 'roles.view' },
      { label: 'Branches', href: '/branches', icon: MapPin, module: 'branches', permission: 'branches.view' },
      { label: 'Appearance', href: '/appearance', icon: Palette, permission: 'appearance.manage' },
      { label: 'Integrations', href: '/integrations', icon: Plug, permission: 'integrations.view' },
      { label: 'Settings', href: '/settings', icon: Settings, permission: 'settings.view' },
      { label: 'Atlas bills', href: '/billing', icon: Wallet, permission: 'billing.view' },
      { label: 'Support', href: '/support', icon: LifeBuoy, permission: 'support.use' },
    ],
  },
];

/** Pages under a screen that need something else than the screen itself. The API decides whose record it may be. */
const PAGES: NavItem[] = [
  { label: 'Plans', href: '/plans/new', icon: Workflow, permission: 'processes.start' },
  { label: 'Plans', href: '/processes/new', icon: Workflow, permission: 'processes.manage' },
  { label: 'Stock counts', href: '/stock-counts/sheets', icon: ClipboardList, module: 'counts' },
  { label: 'Stock counts', href: '/stock-counts/new', icon: ClipboardList, module: 'counts', permission: 'counts.start' },
  { label: 'Damage & losses', href: '/losses/new', icon: PackageX, module: 'inventory', permission: 'inventory.adjust' },
  { label: 'Recipes', href: '/recipes/new', icon: FlaskConical, module: 'production', permission: 'recipes.manage' },
  { label: 'Routes', href: '/routes/suggest', icon: Route, module: 'shipments', permission: 'shipments.assign' },
  { label: 'Routes', href: '/routes/new', icon: Route, module: 'shipments', permission: 'shipments.assign' },
  { label: 'Invoices', href: '/invoices/new', icon: ReceiptText, module: 'invoices', permission: 'invoices.manage' },
  { label: 'Prices', href: '/products/prices', icon: Tags, module: 'products', permission: ['products.prices'] },
  { label: 'Staff', href: '/staff/people', icon: Network, module: 'staff' },
  { label: 'Leave', href: '/leave/requests', icon: CalendarDays, module: 'staff' },
  { label: 'Leave', href: '/leave/setup', icon: CalendarDays, module: 'staff', permission: 'leave.setup' },
];

/** The menu of the people who run Atlas (src/app/platform), each with its platform permission. The API checks the same on every call. */
export const PLATFORM_NAV: (NavItem & { permission: string })[] = [
  { label: 'Overview', href: '/platform', icon: LayoutDashboard, permission: 'businesses.view' },
  { label: 'Businesses', href: '/platform/tenants', icon: Building2, permission: 'businesses.view' },
  { label: 'Billing', href: '/platform/billing', icon: Wallet, permission: 'billing.view' },
  { label: 'Support', href: '/platform/support', icon: LifeBuoy, permission: 'support.view' },
  { label: 'Sector packs', href: '/platform/packs', icon: Boxes, permission: 'packs.view' },
  { label: 'Plans', href: '/platform/plans', icon: Tags, permission: 'plans.view' },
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
];
/** The platform permission an address needs. */
export const platformPageNeeds = (path: string) =>
  PLATFORM_PAGES.find(([at]) => at.test(path))?.[1] ?? ([...PLATFORM_NAV, ...PLATFORM_PEOPLE].filter((i) => path === i.href || path.startsWith(`${i.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.permission as string | undefined);

const ALL = [HOME, ...NAV.flatMap((s) => s.items)];

const covers = (i: NavItem, path: string) => [i.href, i.also].some((h) => h && (path === h || path.startsWith(`${h}/`)));
/** The closest one only: /invoices/payments is Payments, not Invoices too. */
export const closest = (items: NavItem[], path: string): NavItem | undefined => items.filter((i) => covers(i, path)).sort((a, b) => b.href.length - a.href.length)[0];

/** The menu item a path belongs to (longest match), or undefined for paths not in the menu. */
export function navItemFor(path: string): NavItem | undefined {
  return closest([...ALL, ...PAGES], path);
}

/** The menu section a screen belongs to (for its header art). */
export function sectionFor(path: string): string | undefined {
  return NAV.find((sec) => sec.items.some((i) => covers(i, path)))?.section;
}
