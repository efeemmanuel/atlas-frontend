/** What the alerts API returns, how its rules are named, and telling the bell when something changed. */
export const RULES = {
  low_stock: 'Low stock',
  expiry_risk: 'Expiring or expired',
  unusual_adjustment: 'Unusual adjustment',
  delivery_shortage: 'Delivered short',
  shipment_late: 'Late shipment',
  vehicle_due: 'Vehicle service or document due',
  licence_due: 'Driver licence due',
} as const;

export interface Alert {
  id: string;
  rule: keyof typeof RULES;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  entityType: 'product' | 'batch' | 'shipment' | 'vehicle' | 'driver' | 'stock_adjustment';
  entityId: string;
  branchId: string | null;
  status: 'open' | 'acknowledged' | 'closed';
  closeNote: string | null;
  autoResolved: boolean;
  openedAt: string;
}
export interface FullAlert extends Alert {
  history: { id: string; action: 'opened' | 'acknowledged' | 'closed' | 'resolved'; actorId: string | null; note: string | null; occurredAt: string }[];
}

/** The record an alert is about: where it opens, and what the user needs to open it. */
export const ABOUT: Record<Alert['entityType'], { label: string; module: string; permission: string; href: (id: string) => string }> = {
  product: { label: 'See its stock', module: 'inventory', permission: 'inventory.view', href: (id) => `/stock?product=${id}` },
  batch: { label: 'Open the batch', module: 'inventory', permission: 'inventory.view', href: (id) => `/stock?batch=${id}` },
  stock_adjustment: { label: 'Open the adjustment', module: 'stock_records', permission: 'inventory.view', href: (id) => `/stock-adjustments?open=${id}` },
  shipment: { label: 'Open the shipment', module: 'shipments', permission: 'shipments.view', href: (id) => `/shipments/${id}` },
  vehicle: { label: 'Open the vehicle', module: 'fleet', permission: 'vehicles.view', href: (id) => `/vehicles/${id}` },
  driver: { label: 'Open the driver', module: 'fleet', permission: 'drivers.view', href: (id) => `/drivers/${id}` },
};

export const statusLabel = (a: Alert) => (a.status === 'open' ? 'New' : a.status === 'acknowledged' ? 'Being dealt with' : a.autoResolved ? 'Cleared' : 'Closed');

const CHANGED = 'atlas:alerts';
/** Call after an alert is dealt with, so the count on the bell follows at once. */
export const alertsChanged = () => window.dispatchEvent(new Event(CHANGED));
export function onAlertsChanged(f: () => void) {
  window.addEventListener(CHANGED, f);
  return () => window.removeEventListener(CHANGED, f);
}
