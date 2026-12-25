/** Asking Atlas for another sector pack: what it brings, what it costs, and what came of it. */
'use client';
import { useState } from 'react';
import { PackRequest, priceOf, useGet, wanted } from '@/components/platform/types';
import { Badge, Button, ChoiceCards, FormDialog, Notice, Panel, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { text, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Offer {
  key: PackRequest['pack']; name: string; description: string; has: boolean; /** Has it with everything in it. */ whole: boolean; price: number | null; brings: string[]; waiting: string | null;
  models: { key: string; name: string; description: string; on: boolean; price: number | null; brings: string[] }[];
}
interface Offers { currency: string | null; period: string | null; packs: Offer[] }

export function MorePacks() {
  const s = useSession();
  const toast = useToast();
  const { busy, run } = useSave();
  const offers = useGet<Offers>('/pack-requests/options');
  const asked = useGet<{ data: PackRequest[] }>('/pack-requests');
  const [asking, setAsking] = useState<Offer | null>(null);
  const others = offers.data?.packs.filter((p) => !p.has || (!p.whole && p.models.some((m) => !m.on))) ?? [];
  const answered = asked.data?.data.filter((r) => r.status === 'refused' || r.status === 'approved').slice(0, 3) ?? [];
  if (offers.error) return <Notice>{offers.error}</Notice>;
  if (!others.length) return null;
  const again = () => { offers.reload(); asked.reload(); };
  const cancel = (id: string) => run(async () => {
    await api(`/pack-requests/${id}/cancel`, { method: 'POST' }).catch((e: Error) => toast(e.message, 'bad'));
    again();
  });
  const price = (n: number | null) => (n === null ? '' : priceOf({ price: n, currency: offers.data!.currency, period: offers.data!.period }));
  return (
    <Panel title="Add more to Atlas">
      <p className="mb-4 text-sm text-muted">It joins what you have, and nothing you have changes. Atlas says yes first; then it goes on your bill.</p>
      <ul className="grid gap-4 md:grid-cols-2">
        {others.map((p) => (
          <li key={p.key} className="flex flex-col rounded-ctl border border-line p-4">
            <div className="flex items-start justify-between gap-3"><h3 className="text-sm font-semibold text-fg">{p.has ? `${p.name}: another kind of business` : p.name}</h3>{!p.has && price(p.price) && <span className="shrink-0 text-sm tabular-nums text-fg">{price(p.price)}</span>}</div>
            <p className="mb-3 mt-1 text-sm text-muted">{p.has ? `You have ${p.models.filter((m) => m.on).map((m) => m.name).join(' and ')}. There is also ${p.models.filter((m) => !m.on).map((m) => m.name).join(' and ')}.` : p.description}</p>
            <div className="mt-auto flex flex-wrap items-center gap-2">
              {p.waiting ? (
                <><Badge tone="warn">Waiting for Atlas</Badge>{s.can('settings.manage') && <Button size="sm" variant="ghost" disabled={busy} onClick={() => cancel(p.waiting!)}>Take it back</Button>}</>
              ) : s.can('settings.manage') && <Button size="sm" variant="secondary" onClick={() => setAsking(p)}>Ask for it</Button>}
            </div>
          </li>
        ))}
      </ul>
      {answered.length > 0 && (
        <ul className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm text-muted">
          {answered.map((r) => <li key={r.id}><span className="text-fg">{wanted(r)}</span>: {r.status === 'approved' ? 'Atlas said yes' : 'Atlas said no'}, {ago(r.decidedAt!)}{r.answer && `. “${r.answer}”`}</li>)}
        </ul>
      )}
      {asking && <Ask key={asking.key} pack={asking} price={price} onClose={() => setAsking(null)} onDone={() => { setAsking(null); toast('Atlas has your request. You hear from us here and by email.'); again(); }} />}
    </Panel>
  );
}

function Ask({ pack: p, price: say, onClose, onDone }: { pack: Offer; price: (n: number | null) => string; onClose: () => void; onDone: () => void }) {
  const { busy, error, run } = useSave();
  const [model, setModel] = useState<string | null>(p.models.length ? null : '');
  const [note, setNote] = useState('');
  const price = say(p.has ? (p.models.find((m) => m.key === model)?.price ?? null) : p.price);
  const brings = p.models.find((m) => m.key === model)?.brings ?? p.brings;
  const send = () => run(async () => {
    if (model === null) throw new Error('Choose what you will use it for.');
    await api('/pack-requests', { method: 'POST', body: { pack: p.key, model: model || undefined, note: text(note) ?? undefined } });
    onDone();
  });
  return (
    <FormDialog title={`Ask for ${p.name}`} submitLabel="Send to Atlas" onClose={onClose} onSubmit={send} busy={busy} error={error}>
      {p.models.length > 0 && <ChoiceCards label="What will you use it for?" value={model ?? '-'} onChange={setModel} items={[...p.models.filter((m) => !m.on).map((m) => ({ value: m.key, label: m.name, about: m.description })), ...(p.has ? [] : [{ value: '', label: 'Something else', about: 'The usual features of this pack.' }])]} />}
      {model !== null && <p className="text-sm text-muted">{brings.length ? <>New for you: <span className="text-fg">{brings.join(', ')}</span>.</> : 'You have all of its features already.'}{price && <> Price: <span className="text-fg">{price}</span>, on top of your plan.</>}</p>}
      <Textarea label="Anything Atlas should know?" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
