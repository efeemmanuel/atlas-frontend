/** What the AI read from a message or document, as the API returns it for a person to check. */
import type { Option } from '@/components/ui';

export type CaptureStatus = 'review' | 'saved' | 'discarded' | 'unreadable';
type MatchStatus = 'matched' | 'uncertain' | 'unmatched';
interface Match { text: string | null; status: MatchStatus; id: string | null; suggestions: { id: string; name: string; code?: string }[] }
export interface ReadLine {
  lineNumber: number;
  text: string;
  quantity: number | null;
  unit: string | null;
  status: MatchStatus;
  productId: string | null;
  suggestions: { id: string; sku: string; name: string }[];
  warnings: string[];
}

export interface OrderCapture {
  id: string;
  status: CaptureStatus;
  sourceText: string | null;
  sourceFileId: string | null;
  hadImage: boolean;
  orderId: string | null;
  createdBy: string;
  createdAt: string;
  draft: {
    customer: Match;
    deliveryAddress: { text: string | null; status: MatchStatus; id: string | null; suggestions: { id: string; label: string }[] };
    contactName: string | null;
    contactPhone: string | null;
    deliveryDate: string | null;
    reference: string | null;
    notes: string | null;
    lines: (ReadLine & { unitPrice: number | null })[];
    needsAttention: number;
  } | null;
}

export const DOCUMENTS = { receipt: 'Supplier invoice or delivery note', waybill: 'Transport waybill', cost: 'Expense receipt' } as const;
export type DocumentKind = keyof typeof DOCUMENTS;
export interface ReceiptDraft { supplier: Match; reference: string | null; receivedAt: string | null; lines: (ReadLine & { batchNumber: string | null; manufacturedAt: string | null; expiresAt: string | null })[]; needsAttention: number }
export interface WaybillDraft { providerName: string | null; providerContact: string | null; providerReference: string | null; pickupDate: string | null; expectedDeliveryDate: string | null; receiverName: string | null; notes: string | null; warnings: string[]; needsAttention: number }
export interface CostDraft { costType: Match; amount: number | null; currency: string | null; costDate: string | null; receiptReference: string | null; vendor: string | null; warnings: string[]; needsAttention: number }
export interface DocumentCapture {
  id: string;
  kind: DocumentKind;
  status: CaptureStatus;
  locationId: string | null;
  shipmentId: string | null;
  branchId: string;
  fileName: string;
  sourceFileId: string | null;
  resultId: string | null;
  createdBy: string;
  createdAt: string;
  draft: ReceiptDraft | WaybillDraft | CostDraft | null;
}

export const STATUS_LABELS: Record<CaptureStatus, string> = { review: 'To check', saved: 'Saved', discarded: 'Discarded', unreadable: "Couldn't be read" };

/** What was read for one field, shown beside it so the person can compare. */
export interface Reading { text: string | null; suggestions: Option[]; warnings: string[] }
export const readingOf = (m: Match): Reading => ({ text: m.text, suggestions: m.suggestions.map((x) => ({ id: x.id, label: x.name })), warnings: m.text && m.status !== 'matched' ? ['Not sure which one this is'] : [] });
export const readingOfLine = (l: ReadLine): Reading => ({
  text: [l.quantity, l.unit, l.text].filter((x) => x != null && x !== '').join(' '),
  suggestions: l.suggestions.map((x) => ({ id: x.id, label: x.name })),
  warnings: [...(l.productId ? [] : ['Not sure which product this is']), ...l.warnings],
});
