/** What GET /goods-receipts and /goods-receipts/:id return, as far as the screens use it. */
export interface Receipt {
  id: string;
  number: string;
  locationId: string;
  supplierPartnerId: string | null;
  reference: string | null;
  receivedAt: string;
  status: 'draft' | 'posted' | 'voided';
  note: string | null;
  voidReason: string | null;
}
export interface FullReceipt extends Receipt {
  lines: { id: string; lineNumber: number; productId: string; quantity: number; /** Null: not known, or hidden. */ unitCost: number | null; batchNumber: string | null; manufacturedAt: string | null; expiresAt: string | null }[];
}
