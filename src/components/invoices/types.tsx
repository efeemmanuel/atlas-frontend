/** What customers owe the business. (`components/billing` is what businesses owe Atlas; both share the paper and the badge.) */
import { InvoiceBadge, Seller } from '@/components/billing/types';
import { useSession } from '@/lib/session';

export type SendWhat = 'invoice' | 'reminder' | 'receipt';
export type SendWay = 'email' | 'sms' | 'whatsapp';
export interface SendResult { by: SendWay; sent: boolean; problem: string | null }
export const WAYS: Record<SendWay, string> = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' };
/** In the middle of a sentence. */
export const byWay = (w: SendWay) => (w === 'email' ? 'email' : WAYS[w]);
export const WHATS: Record<SendWhat, { send: string; sent: string }> = { invoice: { send: 'Send invoice', sent: 'Invoice' }, reminder: { send: 'Send reminder', sent: 'Reminder' }, receipt: { send: 'Send receipt', sent: 'Receipt' } };

export interface SalesInvoice {
  id: string; number: string; status: 'open' | 'paid' | 'void'; overdue: boolean; branchId: string; orderId: string | null; order: string | null; customerPartnerId: string; customer: string;
  issuedOn: string; dueOn: string; currency: string; subtotal: number; total: number; paid: number; left: number;
}
export interface SalesLine { id: string; productId: string | null; text: string; quantity: number; unitPrice: number; amount: number; /** Null: not known, or hidden. */ unitCost: number | null }
export interface InvoicePayment { id: string; number: string; amount: number; whole: number; method: string; reference: string | null; paidOn: string; note: string | null; recordedBy: string; reversedAt: string | null; reversedBy: string | null; reverseReason: string | null }
export interface FullSalesInvoice extends SalesInvoice {
  billTo: { name: string; address: string; taxId: string | null }; taxName: string; taxRate: number; tax: number; note: string | null; sent: { what: SendWhat; by: SendWay; at: string }[]; voidReason: string | null; voidedBy: string | null; voidedAt: string | null; createdAt: string; by: string;
  lines: SalesLine[]; payments: InvoicePayment[]; seller: Seller & { logoUrl: string | null };
}
export interface MoneySummary { owed: number; open: number; late: number; lateCount: number; received: number; toInvoice: number; toInvoiceCount: number; currency: string }
/** An order, or all the deliveries of one customer nobody charged for yet (`number` only when it is one). */
export interface ToInvoice { id: string; kind: 'order' | 'deliveries'; count: number; number: string | null; branchId: string; customerPartnerId: string; customer: string; orderDate: string | null; currency: string; amount: number }
export interface SalesPayment { id: string; number: string; branchId: string; customerPartnerId: string; customer: string; amount: number; currency: string; method: string; reference: string | null; paidOn: string; note: string | null; reversedAt: string | null; reverseReason: string | null; recordedBy: string; invoices: { id: string; number: string; amount: number }[] | null }

export const billedTo = (i: Pick<FullSalesInvoice, 'billTo'>) => [i.billTo.name, i.billTo.address, i.billTo.taxId && `Tax ID ${i.billTo.taxId}`].filter(Boolean).join('\n');

export const SalesBadge = ({ invoice: i }: { invoice: Pick<SalesInvoice, 'status' | 'overdue' | 'paid'> }) => <InvoiceBadge invoice={{ ...i, notice: null }} />;

/** What this user may do with invoices. All of it needs seeing prices too. */
export function useInvoiceRights() {
  const s = useSession();
  const on = s.moduleOn('invoices') && s.can('private.prices');
  const view = on && s.can('invoices.view');
  // For goods, an invoice follows an order. It starts from nothing for deliveries, or for a service where there are no orders.
  return { view, make: view && s.can('invoices.manage'), alone: view && s.can('invoices.manage') && (!s.moduleOn('orders') || s.moduleOn('shipments')), cancel: view && s.can('invoices.void'), pay: view && s.can('payments.record'), reverse: view && s.can('payments.reverse') };
}
