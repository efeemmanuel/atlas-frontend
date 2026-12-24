/** What customers owe the business. (`components/billing` is what businesses owe Atlas; both share the paper and the badge.) */
import { InvoiceBadge, Seller } from '@/components/billing/types';
import { useSession } from '@/lib/session';

export interface SalesInvoice {
  id: string; number: string; status: 'open' | 'paid' | 'void'; overdue: boolean; branchId: string; orderId: string | null; order: string | null; customerPartnerId: string; customer: string;
  issuedOn: string; dueOn: string; currency: string; subtotal: number; total: number; paid: number; left: number;
}
export interface SalesLine { id: string; productId: string | null; text: string; quantity: number; unitPrice: number; amount: number; /** Null: not known, or hidden. */ unitCost: number | null }
export interface InvoicePayment { id: string; number: string; amount: number; whole: number; method: string; reference: string | null; paidOn: string; note: string | null; recordedBy: string; reversedAt: string | null; reversedBy: string | null; reverseReason: string | null }
export interface FullSalesInvoice extends SalesInvoice {
  billTo: { name: string; address: string; taxId: string | null }; taxName: string; taxRate: number; tax: number; note: string | null; emailedAt: string | null; voidReason: string | null; voidedBy: string | null; voidedAt: string | null; createdAt: string; by: string;
  lines: SalesLine[]; payments: InvoicePayment[]; seller: Seller;
}
export interface MoneySummary { owed: number; open: number; late: number; lateCount: number; received: number; toInvoice: number; toInvoiceCount: number; currency: string }
export interface ToInvoice { id: string; number: string; branchId: string; customerPartnerId: string; customer: string; orderDate: string; currency: string; amount: number }
export interface SalesPayment { id: string; number: string; branchId: string; customerPartnerId: string; customer: string; amount: number; currency: string; method: string; reference: string | null; paidOn: string; note: string | null; reversedAt: string | null; reverseReason: string | null; recordedBy: string; invoices: { id: string; number: string; amount: number }[] | null }

export const SalesBadge = ({ invoice: i }: { invoice: Pick<SalesInvoice, 'status' | 'overdue' | 'paid'> }) => <InvoiceBadge invoice={{ ...i, notice: null }} />;

/** What this user may do with invoices. All of it needs seeing prices too. */
export function useInvoiceRights() {
  const s = useSession();
  const on = s.moduleOn('invoices') && s.can('private.prices');
  const view = on && s.can('invoices.view');
  // An invoice follows an order. Only a business without orders makes one by itself.
  return { view, make: view && s.can('invoices.manage'), alone: view && s.can('invoices.manage') && !s.moduleOn('orders'), cancel: view && s.can('invoices.void'), pay: view && s.can('payments.record'), reverse: view && s.can('payments.reverse') };
}
