/** The waybill as it looks on paper: from the office, and on the driver's phone at a checkpoint. Printing the page prints only this. */
import { addressLine, exactMoney, num, when, words } from '@/lib/format';
import { PaperData } from './types';

export function WaybillPaper({ paper: p }: { paper: PaperData }) {
  const place = (x: PaperData['from']) => [x.name, x.address && addressLine(x.address)].filter(Boolean).join('\n');
  const facts = [['From', place(p.from)], ['To', place(p.to)], ['Sender', p.sender], ['Receiver', p.receiver], ['Vehicle', [p.plate, p.vehicleType && words(p.vehicleType)].filter(Boolean).join(' · ')], ['Driver', p.driver], ['Weight', p.weightKg !== null && `${num(p.weightKg)} kg`], ['Value of the goods', p.declaredValue !== null && exactMoney(p.declaredValue, p.currency)]].filter(([, v]) => v);
  return (
    <article aria-label={`Waybill ${p.number}`} className="paper panel overflow-hidden p-6 sm:p-9">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div>
          {/* The business's own logo, from wherever they keep it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.business.logoUrl && <img src={p.business.logoUrl} alt="" className="mb-3 max-h-14 max-w-48 object-contain object-left" />}
          <p className="text-lg font-semibold tracking-tight text-fg">{p.business.name}</p>
          <p className="mt-1 max-w-xs whitespace-pre-line text-sm text-muted">{[p.business.address && addressLine(p.business.address), p.business.email, p.business.phone].filter(Boolean).join('\n')}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Waybill</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-fg">{p.number}</p>
          <p className="mt-1 text-sm text-muted">{when(p.at, p.timezone)} · {p.shipment}</p>
        </div>
      </header>
      <dl className="mt-8 grid grid-cols-2 gap-5 border-y border-line py-5 text-sm">
        {facts.map(([k, v]) => <div key={k as string}><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 whitespace-pre-line break-words font-medium text-fg">{v}</dd></div>)}
      </dl>
      <table className="mt-5 w-full text-sm">
        <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 font-medium">Goods</th><th className="py-2 text-right font-medium">Quantity</th></tr></thead>
        <tbody>{p.lines.map((l) => <tr key={l.id} className="border-b border-line/60"><td className="break-words py-3 pr-4 text-fg">{l.name}</td><td className="whitespace-nowrap py-3 text-right tabular-nums text-fg">{num(l.quantity)} {l.unit ?? ''}</td></tr>)}</tbody>
      </table>
      {p.papers.length > 0 && <p className="mt-5 text-sm text-fg"><span className="text-muted">Papers with it: </span>{p.papers.map((x) => (x.number ? `${x.name} (${x.number})` : x.name)).join(', ')}</p>}
      {p.note && <p className="mt-5 whitespace-pre-line text-sm text-fg">{p.note}</p>}
      <div className="mt-12 grid gap-8 text-xs text-muted sm:grid-cols-3">
        {['Loaded by', 'Driver', 'Received by'].map((k) => <div key={k} className="border-t border-line pt-2">{k}: name, date and signature</div>)}
      </div>
    </article>
  );
}
