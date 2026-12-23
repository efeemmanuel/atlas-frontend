/** What the transfers API returns, as far as the screens use it. */
import { useSession } from '@/lib/session';

export const STATUSES = ['draft', 'confirmed', 'dispatched', 'received', 'cancelled'] as const;

export interface Transfer {
  id: string;
  number: string;
  sourceLocationId: string;
  destinationLocationId: string;
  sourceBranchId: string;
  destinationBranchId: string;
  status: (typeof STATUSES)[number];
  shipmentId: string | null;
  expectedArrivalAt: string | null;
  note: string | null;
  createdAt: string;
  confirmedAt: string | null;
  dispatchedAt: string | null;
  receivedAt: string | null;
  cancelReason: string | null;
}
export interface TransferLine {
  id: string;
  lineNumber: number;
  productId: string;
  batchId: string | null;
  batchNumber: string | null;
  batchExpiresAt: string | null;
  quantityRequested: number;
  quantityDispatched: number | null;
  quantityReceived: number | null;
  shortfallReason: string | null;
  batchOverrideReason: string | null;
}
export interface FullTransfer extends Transfer {
  lines: TransferLine[];
}

/** Writing a transfer needs locations and products to choose from. */
export function useCanWriteTransfers() {
  const s = useSession();
  return s.can('transfers.create') && s.can('locations.view') && s.can('products.view');
}
