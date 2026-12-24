export interface Sum {
  start: number; opening: number; made: number; bought: number; found: number; arrived: number; total: number;
  warehouses: number; road: number; delivered: number; /** Went into something that was made. */ used: number; damaged: number; missing: number; sent: number;
  /** Not in any record: something was changed outside Atlas. */
  unexplained: number;
  /** Missing out of everything to account for, in percent. */
  rate: number;
}
export interface Row extends Sum { productId: string; name: string; sku: string; unitCode: string }
export interface BatchRow extends Row { batchId: string; batchNumber: string; expiresAt: string | null; batchStatus: string }
export type Stage = 'opening' | 'made' | 'bought' | 'count' | 'recorded' | 'correction' | 'transfer' | 'delivery' | 'written_off' | 'shipment';
export type Part = 'in' | 'found' | 'arrived' | 'warehouses' | 'road' | 'delivered' | 'used' | 'damaged' | 'missing' | 'sent';
export interface Summary {
  product: { id: string; name: string; sku: string; unitCode: string } | null;
  batch: { id: string; batchNumber: string; productId: string; product: string; unitCode: string; manufacturedAt: string | null; expiresAt: string | null; status: string; recallReason: string | null } | null;
  sum: Sum;
  products: number;
  counts: { short: number; damaged: number; road: number; matched: number; unexplained: number };
  stages: { kind: 'missing' | 'damaged'; stage: Stage; quantity: number; times: number }[];
  places: { id: string; name: string; missing: number; damaged: number }[];
  months: { month: string; missing: number; damaged: number }[];
}
export interface MatchRecord {
  productId: string; product: string; unitCode: string; batchId: string | null; batchNumber: string | null; location: string | null;
  kind: Part; stage: Stage | null; quantity: number; at?: string | null; reason?: string | null;
  docType?: string; docId?: string; docNumber?: string | null; by?: string | null; driver?: string | null;
}

/** Where it happened, in words. */
export const STAGE_WORDS: Record<Stage, string> = {
  opening: 'First stock', made: 'Production', bought: 'Goods receipt', count: 'Stock count', recorded: 'Recorded by staff', correction: 'Data correction',
  transfer: 'Between warehouses', delivery: "At the customer's door", written_off: 'Failed delivery, written off', shipment: 'To a customer',
};

/** Which page a record opens, and what somebody needs to open it. */
const DOCS: Record<string, { href: (id: string) => string; module: string; permission: string }> = {
  shipment: { href: (id) => `/shipments/${id}`, module: 'shipments', permission: 'shipments.view' },
  transfer: { href: (id) => `/transfers/${id}`, module: 'transfers', permission: 'transfers.view' },
  production_receipt: { href: (id) => `/production/${id}`, module: 'production', permission: 'production.view' },
  goods_receipt: { href: (id) => `/goods-receipts/${id}`, module: 'stock_records', permission: 'inventory.view' },
  stock_adjustment: { href: (id) => `/stock-adjustments?open=${id}`, module: 'stock_records', permission: 'inventory.view' },
};
export function docHref(s: { moduleOn: (k: string) => boolean; can: (p: string) => boolean }, type?: string, id?: string) {
  const d = type ? DOCS[type] : undefined;
  return d && id && s.moduleOn(d.module) && s.can(d.permission) ? d.href(id) : null;
}
