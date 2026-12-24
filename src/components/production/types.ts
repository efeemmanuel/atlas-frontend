/** What the production API returns, as far as the screens use it. */
import { useSession } from '@/lib/session';

export interface CreateProduction {
  productId: string;
  locationId: string;
  batchNumber: string | null;
  manufacturedAt: string | null;
  expiresAt: string | null;
  producedAt: string;
  shift: string | null;
  productionLine: string | null;
  note: string | null;
}
export interface Production extends CreateProduction {
  id: string;
  number: string;
  branchId: string;
  quantity: number;
  status: 'posted' | 'voided';
  voidReason: string | null;
  /** The recipe it followed, and what went in. */
  recipeId: string | null;
  recipeVersion?: number | null;
  materialsLocationId: string | null;
  materials: { productId: string; name: string; unitCode: string; expected: number; used: number; off: boolean; reason: string | null; batches: { batchId: string | null; batchNumber: string | null; quantity: number }[] }[];
  createdAt: string;
}

/** Where a second person must check, recording production starts a handover, which has its own permission. */
export function useCanRecordProduction() {
  const s = useSession();
  return s.can(s.branding.checks.production ? 'handovers.make' : 'production.record') && s.can('locations.view') && s.can('products.view');
}
