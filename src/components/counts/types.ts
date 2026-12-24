/** Stock counts as the API sends them, and the words for them. */
export type CountStatus = 'counting' | 'submitted' | 'approved' | 'cancelled';
export const STATUS_WORDS: Record<CountStatus, string> = { counting: 'Counting', submitted: 'Waiting for approval', approved: 'Approved', cancelled: 'Cancelled' };
export const STATUS_TONES = { counting: 'brand', submitted: 'warn', approved: 'ok', cancelled: 'neutral' } as const;

export interface CountRow {
  id: string; number: string; name: string | null; status: CountStatus; /** Started by Atlas, by chance. */ surprise: boolean; location: string; dueOn: string | null; startedAt: string; submittedAt: string | null; decidedAt: string | null;
  recounts: number; lines: number; counted: number; different: number | null; counters: string[]; submittedBy: string | null; decidedBy: string | null;
}
export interface CountSummary { total: number; counting: number; submitted: number; approved: number; cancelled: number; mine: number; decide: number; late: number; accuracy: number | null; linesChecked: number }

export interface SheetLine {
  id: string; position: number; productId: string; product: string; sku: string; barcode: string | null; category: string | null; unit: string; wholeOnly: boolean;
  batch: string | null; expiresAt: string | null; counted: number | null; note: string | null; countedByName: string | null; countedAt: string | null; added: boolean; recount: boolean;
  /** Only for who may see what the system says. */
  expected: number | null; onHand: number | null; difference: number | null;
  earlier: { counted: number; expected: number | null; by: string | null; at: string | null }[];
}
export interface Totals { lines: number; counted: number; recount: number; matched?: number; short?: number; over?: number }
export interface Sheet {
  id: string; number: string; name: string | null; status: CountStatus; surprise: boolean; scope: string; blind: boolean; location: { id: string; name: string }; dueOn: string | null; note: string | null; recounts: number;
  startedAt: string; startedBy: string | null; submittedAt: string | null; submittedBy: string | null; decidedAt: string | null; decidedBy: string | null; counters: string[]; waitingFor: string[];
  adjustment: { id: string; number: string } | null; seesSystem: boolean; canFill: boolean; canDecide: boolean; alone: boolean; /** Goods are missing: only somebody from outside the branch decides. */ outsideOnly: boolean; canCancel: boolean; canTakeBack: boolean;
  totals: Totals; lines: SheetLine[]; history: { id: string; what: string; note: string | null; by: string | null; at: string }[];
}

/** What was typed in a cell: a number, or a sum such as 12+30 or 4x25 (pallets). Null when it isn't one. */
export function readCount(typed: string): number | null {
  const t = typed.replace(/[,\s]/g, '').replace(/[x×]/gi, '*');
  if (!/^\d*\.?\d+([+*]\d*\.?\d+)*$|^\d+\.$/.test(t)) return null;
  const n = t.split('+').reduce((sum, part) => sum + part.split('*').reduce((a, b) => a * Number(b), 1), 0);
  return Number.isFinite(n) && n <= 99_999_999_999 ? Math.round(n * 1000) / 1000 : null;
}
/** Is it what was looked for? Name, SKU, barcode or batch. */
export const matches = (l: SheetLine, q: string) => !q || [l.product, l.sku, l.barcode, l.batch].some((x) => x?.toLowerCase().includes(q.toLowerCase()));
