/** What the stock-adjustments API returns, as far as the screens use it. */
export const TYPES = { count: 'Count', damage: 'Damage', loss: 'Loss', found: 'Found', opening: 'Opening stock' };

export interface Adjustment {
  id: string;
  number: string;
  locationId: string;
  type: keyof typeof TYPES;
  reasonId: string | null;
  note: string | null;
  createdAt: string;
}
export interface FullAdjustment extends Adjustment {
  lines: { id: string; productId: string; batchId: string | null; countedQuantity: number | null; quantityChange: number }[];
}
export interface Reason {
  id: string;
  name: string;
  isActive: boolean;
}
