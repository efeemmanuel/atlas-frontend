/** Atlas's bills to businesses: what the API sends, and small parts both sides use. */
import { Badge } from '@/components/ui';
import { exactMoney } from '@/lib/format';

export interface BillLine { text: string; amount: number; quantity?: number; unitPrice?: number }
export interface PaidNotice { at: string; amount: number; paidOn: string; reference: string; note: string }
export interface InvoiceRow {
  id: string; number: string; tenantId: string; tenant: string; billTo: string; status: 'open' | 'paid' | 'void'; overdue: boolean; currency: string; total: number; paid: number;
  issuedOn: string; dueOn: string; periodFrom: string | null; periodTo: string | null; notice: PaidNotice | null;
}
export interface Payment { id: string; amount: number; method: string; reference: string; paidOn: string; reversedAt: string | null; note?: string; reverseReason?: string | null; recordedBy?: string; reversedBy?: string | null }
export interface Seller { name: string; address: string; email: string; phone: string; bankName: string; accountName: string; accountNumber: string; instructions: string }
export interface Invoice extends InvoiceRow {
  lines: BillLine[]; taxName: string; taxRate: number; subtotal: number; tax: number; note: string; voidReason: string | null; emailedAt: string | null; createdBy?: string | null; noticeBy: string | null;
  payments: Payment[]; seller: Seller;
}
export interface Owing { currency: string; amount: number; oldestDue: string }
export interface Account {
  tenantId: string; tenant: string; tenantStatus: string; logoUrl: string | null; plan: string | null; period: 'monthly' | 'yearly' | null; currency: string; price: number;
  nextInvoiceOn: string | null; extras: BillLine[]; email: string | null; neverSuspend: boolean; ownerEmail: string | null; owing: Owing[];
}
export interface AccountDetail extends Account { next: Sums; /** All it has ever paid, by currency. */ received: { currency: string; amount: number; last: string }[]; suggestedOn: string; daysToPay: number }
export interface Sums { lines: BillLine[]; subtotal: number; tax: number; total: number; taxName: string; taxRate: number; currency: string }

export const METHODS: Record<string, string> = { transfer: 'Bank transfer', cash: 'Cash', card: 'Card', cheque: 'Cheque', other: 'Other' };
export const leftOf = (i: Pick<InvoiceRow, 'total' | 'paid'>) => Math.round((i.total - i.paid) * 100) / 100;

export function InvoiceBadge({ invoice: i }: { invoice: Pick<InvoiceRow, 'status' | 'overdue' | 'notice' | 'paid'> }) {
  if (i.status === 'paid') return <Badge tone="ok">Paid</Badge>;
  if (i.status === 'void') return <Badge tone="neutral">Cancelled</Badge>;
  if (i.notice) return <Badge tone="info">Says it paid</Badge>;
  if (i.overdue) return <Badge tone="bad">Overdue</Badge>;
  return <Badge tone="warn">{i.paid ? 'Part paid' : 'To pay'}</Badge>;
}

export const owingText = (owing: Owing[]) => owing.map((o) => exactMoney(o.amount, o.currency)).join(' + ');

/** The same sums the API does, to show while typing. The API's own are what is saved. */
export function sums(lines: BillLine[], taxRate: number) {
  const kobo = (n: number) => Math.round(n * 100);
  const subtotal = lines.reduce((t, l) => t + kobo(l.amount || 0), 0);
  const tax = Math.round((subtotal * kobo(taxRate)) / 10_000);
  return { subtotal: subtotal / 100, tax: tax / 100, total: (subtotal + tax) / 100 };
}
