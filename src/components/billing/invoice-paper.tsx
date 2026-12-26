/** The invoice as it looks on paper. Printing the page prints only this (see .paper in globals.css). */
import { day, exactMoney, num } from '@/lib/format';
import { PoweredBy } from '@/components/powered-by';
import { BillLine, Invoice, leftOf } from './types';

const STAMP = { paid: ['PAID', 'text-ok'], void: ['CANCELLED', 'text-muted'], open: null } as const;

type OnPaper = Pick<Invoice, 'number' | 'status' | 'billTo' | 'issuedOn' | 'dueOn' | 'periodFrom' | 'periodTo' | 'currency' | 'lines' | 'taxName' | 'taxRate' | 'subtotal' | 'tax' | 'total' | 'paid' | 'note' | 'seller'>;

export function InvoicePaper({ invoice: i, logoUrl, powered }: { invoice: OnPaper; logoUrl?: string | null; /** A business's own invoice, not one from Atlas. */ powered?: boolean }) {
  const s = i.seller;
  const cash = (n: number) => exactMoney(n, i.currency);
  const stamp = STAMP[i.status];
  const bank = [['Bank', s.bankName], ['Account name', s.accountName], ['Account number', s.accountNumber]].filter(([, v]) => v);
  return (
    <article aria-label={`Invoice ${i.number}`} className="paper panel relative overflow-hidden p-6 sm:p-9">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div>
          {/* The business's own logo, from wherever they keep it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logoUrl && <img src={logoUrl} alt="" className="mb-3 max-h-14 max-w-48 object-contain object-left" />}
          <p className="text-lg font-semibold tracking-tight text-fg">{s.name}</p>
          <p className="mt-1 max-w-xs whitespace-pre-line text-sm text-muted">{[s.address, s.email, s.phone].filter(Boolean).join('\n')}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Invoice</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-fg">{i.number}</p>
        </div>
      </header>
      <dl className="mt-8 grid gap-5 border-y border-line py-5 text-sm sm:grid-cols-4">
        {[['Billed to', i.billTo], ['Invoice date', day(i.issuedOn)], ['Pay by', day(i.dueOn)], ['For', i.periodFrom && i.periodTo ? `${day(i.periodFrom)} to ${day(i.periodTo)}` : '']].filter(([, v]) => v).map(([k, v]) => (
          <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 whitespace-pre-line font-medium text-fg">{v}</dd></div>
        ))}
      </dl>
      <div className="relative">
        <Lines {...i} />
        {stamp && <span aria-hidden className={`pointer-events-none absolute bottom-3 left-1 -rotate-12 rounded-ctl border-4 border-current px-3 py-1 text-base font-bold tracking-widest opacity-30 sm:left-4 sm:text-2xl ${stamp[1]}`}>{stamp[0]}</span>}
      </div>
      {i.status === 'open' && (bank.length > 0 || s.instructions) && (
        <section className="mt-8 rounded-ctl bg-surface-2 p-5 text-sm">
          <h3 className="font-semibold text-fg">How to pay</h3>
          <dl className="mt-3 grid gap-4 sm:grid-cols-4">
            {[...bank, ['Reference', i.number]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="mt-0.5 break-words font-medium text-fg">{v}</dd></div>)}
          </dl>
          {s.instructions && <p className="mt-4 whitespace-pre-line text-muted">{s.instructions}</p>}
        </section>
      )}
      {i.note && <p className="mt-6 whitespace-pre-line text-sm text-muted">{i.note}</p>}
      {i.status === 'open' && <p className="sr-only">{cash(leftOf(i))} left to pay</p>}
      {powered && <PoweredBy className="mt-10" />}
    </article>
  );
}

/** Lines and what they come to. */
export function Lines({ lines, subtotal, tax, total, taxName, taxRate, currency, paid = 0 }: { lines: BillLine[]; subtotal: number; tax: number; total: number; taxName: string; taxRate: number; currency: string; paid?: number }) {
  const cash = (n: number) => exactMoney(n, currency);
  const foot: [string, number, boolean][] = [...(tax ? [['Before tax', subtotal, false], [`${taxName || 'Tax'} (${taxRate}%)`, tax, false]] as [string, number, boolean][] : []), ['Total', total, true], ...(paid ? [['Paid', -paid, false], ['Left to pay', Math.round((total - paid) * 100) / 100, true]] as [string, number, boolean][] : [])];
  return (
    <table className="mt-5 w-full text-sm">
      <thead className="sr-only"><tr><th>What</th><th>Amount</th></tr></thead>
      <tbody>
        {lines.map((l, n) => <tr key={n} className="border-b border-line/60"><td className="break-words py-3 pr-4 text-fg">{l.text || '…'}{l.quantity !== undefined && l.quantity !== 1 && <span className="block text-xs text-muted">{num(l.quantity)} × {cash(l.unitPrice ?? 0)}</span>}</td><td className="whitespace-nowrap py-3 text-right tabular-nums text-fg">{cash(l.amount || 0)}</td></tr>)}
      </tbody>
      <tfoot>
        {foot.map(([k, v, strong]) => <tr key={k} className={strong ? 'font-semibold text-fg' : 'text-muted'}><td className="pt-3 text-right">{k}</td><td className={`whitespace-nowrap pl-6 pt-3 text-right tabular-nums ${strong ? 'text-base' : ''}`}>{cash(v)}</td></tr>)}
      </tfoot>
    </table>
  );
}
