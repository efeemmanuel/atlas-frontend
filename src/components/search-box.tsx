/** Ctrl+K: jump to a screen, or find a record by its number, name, code or phone. Only what this user may open. */
'use client';
import { ArrowLeftRight, Sparkles, Building2, Factory, Handshake, LucideIcon, Package, PackageCheck, ReceiptText, Route, Search, ShoppingCart, Truck, UserRound, Users, Warehouse, Workflow } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { words } from '@/lib/format';
import { NavItem, NavSection } from '@/lib/nav';
import { useDebounced } from '@/lib/records';
import { askNext, useAssistantRights } from './assistant/types';

interface Hit { type: string; id: string; title: string; note: string | null }

/** How each kind of record the API finds is named, and where it opens. */
const KINDS: Record<string, { label: string; icon: LucideIcon; href: (id: string) => string }> = {
  order: { label: 'Order', icon: ShoppingCart, href: (id) => `/orders/${id}` },
  route: { label: 'Route', icon: Route, href: (id) => `/routes/${id}` },
  hire: { label: 'Vehicle given out', icon: Truck, href: (id) => `/vehicles/given-out/${id}` },
  invoice: { label: 'Invoice', icon: ReceiptText, href: (id) => `/invoices/${id}` },
  shipment: { label: 'Shipment', icon: Truck, href: (id) => `/shipments/${id}` },
  transfer: { label: 'Transfer', icon: ArrowLeftRight, href: (id) => `/transfers/${id}` },
  customer: { label: 'Customer', icon: Handshake, href: (id) => `/customers/${id}` },
  supplier: { label: 'Supplier', icon: Building2, href: (id) => `/suppliers/${id}` },
  product: { label: 'Product', icon: Package, href: (id) => `/products?open=${id}` },
  location: { label: 'Warehouse', icon: Warehouse, href: (id) => `/warehouses?open=${id}` },
  vehicle: { label: 'Vehicle', icon: Truck, href: (id) => `/vehicles/${id}` },
  driver: { label: 'Driver', icon: UserRound, href: (id) => `/drivers/${id}` },
  goods_receipt: { label: 'Goods receipt', icon: PackageCheck, href: (id) => `/goods-receipts/${id}` },
  production: { label: 'Production', icon: Factory, href: (id) => `/production/${id}` },
  job: { label: 'Process', icon: Workflow, href: (id) => `/plans/${id}` },
  employee: { label: 'Employee', icon: Users, href: (id) => `/employees/${id}` },
};

export function SearchBox({ sections, home, onClose }: { sections: NavSection[]; home: NavItem | null; onClose: () => void }) {
  const router = useRouter();
  const rights = useAssistantRights();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const typed = q.trim();
  const settled = useDebounced(typed, 250);
  const [found, setFound] = useState<{ q: string; hits: Hit[]; error: string }>();
  useEffect(() => {
    if (settled.length < 2) return;
    let current = true;
    api<{ data: Hit[] }>(`/search?${new URLSearchParams({ q: settled })}`).then(
      (r) => current && setFound({ q: settled, hits: r.data, error: '' }),
      (e) => current && setFound({ q: settled, hits: [], error: e.message }),
    );
    return () => {
      current = false;
    };
  }, [settled]);

  const searches = typed.length >= 2;
  const now = searches && found?.q === typed ? found : undefined;
  const screens = [...(home ? [{ ...home, group: '' }] : []), ...sections.flatMap((s) => s.items.map((i) => ({ ...i, group: s.section })))]
    .filter((i) => `${i.label} ${i.group}`.toLowerCase().includes(typed.toLowerCase()))
    .map((i) => ({ key: i.href, href: i.href, icon: i.icon, title: i.label, note: '', group: i.group }));
  const records = (now?.hits ?? []).flatMap((h) => {
    const k = KINDS[h.type];
    return k ? [{ key: h.type + h.id, href: k.href(h.id), icon: k.icon, title: h.title, note: /^[a-z_]+$/.test(h.note ?? '') ? words(h.note!) : (h.note ?? ''), group: k.label }] : [];
  });
  // Several words are more likely a question than a name.
  const question = rights.ask && /\S+\s+\S+\s+\S/.test(typed) ? [{ key: 'ask', href: '/ask', icon: Sparkles, title: typed, note: '', group: 'Ask Atlas' }] : [];
  const rows = [...screens, ...records, ...question];

  const go = (href: string) => {
    if (href === '/ask' && question.length) askNext(typed);
    router.push(href);
    onClose();
  };
  const move = (to: number) => {
    setAt(to);
    document.getElementById(`search-${to}`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-label="Search" className="panel rise relative w-full max-w-lg overflow-hidden solid">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 text-muted" />
          <input
            autoFocus
            role="combobox"
            aria-label="Search records and screens"
            aria-expanded
            aria-controls="search-results"
            aria-activedescendant={rows[at] ? `search-${at}` : undefined}
            maxLength={100}
            value={q}
            onChange={(e) => { setQ(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') { e.preventDefault(); move(Math.min(at + 1, rows.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); move(Math.max(at - 1, 0)); }
              if (e.key === 'Enter' && rows[at]) go(rows[at].href);
            }}
            placeholder="Order number, customer, product, phone or screen"
            className="h-14 min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-muted"
          />
        </div>
        <ul id="search-results" role="listbox" aria-label="Results" className="max-h-96 overflow-y-auto p-2">
          {rows.map((r, n) => (
            <li key={r.key} id={`search-${n}`} role="option" aria-selected={n === at} onMouseMove={() => setAt(n)} onClick={() => go(r.href)} className={`flex cursor-pointer items-center gap-3 rounded-ctl px-3 py-2.5 text-sm text-fg ${n === at ? 'bg-brand-soft' : ''}`}>
              <r.icon className="h-4 w-4 shrink-0 text-muted" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{r.title}{r.note && <span className="ml-2 text-xs text-muted">{r.note}</span>}</span>
              {r.group && <span className="shrink-0 text-xs text-muted">{r.group}</span>}
            </li>
          ))}
        </ul>
        <p role="status" className="px-5 pb-3 text-xs text-muted empty:hidden">
          {!searches ? 'Type two letters or more to find records.' : now?.error ? now.error : !now ? 'Searching…' : !rows.length ? `Nothing matches “${typed}”.` : ''}
        </p>
      </div>
    </div>
  );
}
