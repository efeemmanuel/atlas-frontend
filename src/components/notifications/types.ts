/** What the alerts API returns, how its rules are named, and telling the bell when something changed. */
export const RULES = {
  delivery_shortage: 'Delivered short',
  shipment_late: 'Late delivery',
  vehicle_due: 'Vehicle service or document due',
  licence_due: 'Rider licence due',
} as const;

export interface Alert {
  id: string;
  rule: keyof typeof RULES;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  entityType: 'shipment' | 'vehicle' | 'driver';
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
export const ABOUT: Record<Alert['entityType'], { label: string; permission: string; href: (id: string) => string }> = {
  shipment: { label: 'Open the delivery', permission: 'shipments.view', href: (id) => `/shipments/${id}` },
  vehicle: { label: 'Open the vehicle', permission: 'vehicles.view', href: (id) => `/vehicles/${id}` },
  driver: { label: 'Open the rider', permission: 'drivers.view', href: (id) => `/drivers/${id}` },
};

export const statusLabel = (a: Alert) => (a.status === 'open' ? 'New' : a.status === 'acknowledged' ? 'Being dealt with' : a.autoResolved ? 'Cleared' : 'Closed');

const CHANGED = 'atlas:alerts';
/** Call after an alert is dealt with, so the count on the bell follows at once. */
export const alertsChanged = () => window.dispatchEvent(new Event(CHANGED));
export function onAlertsChanged(f: () => void) {
  window.addEventListener(CHANGED, f);
  return () => window.removeEventListener(CHANGED, f);
}
