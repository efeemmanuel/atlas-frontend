/** One version of a recipe: what goes in, what it changes, and the decision about it. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Confirm, Fact, Facts, FormDialog, Input, Notice, Panel, RecordPage, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num, when } from '@/lib/format';
import { text, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Recipe, RECIPE_TONES, RECIPE_WORDS } from './types';

/** How much of a material goes into one unit, its normal loss included: the only fair way to compare two versions. */
const perUnit = (l: { quantity: number; waste: number } | undefined, makes: number) => (l ? (l.quantity * (1 + l.waste / 100)) / makes : 0);
const round = (n: number) => Math.round(n * 1000) / 1000;

export function RecipeDetail({ id }: { id: string }) {
  const s = useSession();
  const router = useRouter();
  const toast = useToast();
  const { data: r, error, set } = useGet<Recipe>(`/recipes/${id}`);
  const { busy, error: failed, setError, run } = useSave();
  const [open, setOpen] = useState<'approve' | 'refuse' | 'back' | 'retire' | null>(null);
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const tz = s.branding.timezone;
  const show = (what: typeof open) => { setError(''); setNote(''); setOpen(what); };
  const send = (path: string, body: object | undefined, said: string) => run(async () => {
    set(await api<Recipe>(`/recipes/${id}/${path}`, { method: 'POST', body }));
    toast(said);
    setOpen(null);
  });
  const c = r?.current;
  const quantity = Number(amount) > 0 ? Number(amount) : r?.makes ?? 0;
  const gone = c?.lines.filter((l) => !r!.lines.some((x) => x.productId === l.productId)) ?? [];
  const latest = r?.versions[0]?.id === r?.id || r?.status === 'active';

  return (
    <>
      <RecordPage
        back={{ href: '/recipes', label: 'Recipes' }}
        title={r?.product ?? 'Recipe'}
        badge={r && <Badge tone={RECIPE_TONES[r.status]}>{RECIPE_WORDS[r.status]}</Badge>}
        subtitle={r && `Version ${r.version}, ${r.sku}`}
        error={error}
        loading={!r}
        actions={r && (
          <>
            {r.canTakeBack && <Button variant="ghost" onClick={() => show('back')}>Take back</Button>}
            {r.status === 'active' && s.can('recipes.approve') && <Button variant="ghost" onClick={() => show('retire')}>Stop using</Button>}
            {r.canDecide && <Button variant="secondary" onClick={() => show('refuse')}>Refuse</Button>}
            {r.canDecide && <Button onClick={() => show('approve')}>Approve</Button>}
            {r.status !== 'waiting' && latest && !r.versions.some((v) => v.status === 'waiting') && s.can('recipes.manage') && <Button onClick={() => router.push(`/recipes/new?from=${r.id}`)}>{r.status === 'active' ? 'Change recipe' : 'Use as a start'}</Button>}
          </>
        )}
        side={r && (
          <>
            <Panel title="Versions">
              <ul className="space-y-3 text-sm">
                {r.versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3">
                    <span>{v.id === r.id ? <b className="font-semibold text-fg">Version {v.version}</b> : <TextLink href={`/recipes/${v.id}`}>Version {v.version}</TextLink>}<span className="block text-xs text-muted">{when(v.createdAt, tz)}</span></span>
                    <Badge tone={RECIPE_TONES[v.status]} dot={false}>{RECIPE_WORDS[v.status]}</Badge>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Who did what">
              <Facts>
                <Fact label="Written by">{r.by ?? 'Somebody from Atlas'}</Fact>
                <Fact label="Written on">{when(r.createdAt, tz)}</Fact>
                <Fact label={r.status === 'refused' ? 'Refused by' : 'Approved by'}>{r.decidedAt && (r.decidedBy ?? 'Somebody from Atlas')}</Fact>
                <Fact label="Decided on">{r.decidedAt && when(r.decidedAt, tz)}</Fact>
                <Fact label="Stopped on">{r.retiredAt && when(r.retiredAt, tz)}</Fact>
                <Fact label="Reason">{r.decisionNote}</Fact>
              </Facts>
            </Panel>
          </>
        )}
      >
        {r && (
          <>
            {r.status === 'waiting' && (r.canDecide
              ? <Notice tone="info">{r.canTakeBack ? 'You wrote this yourself. As an owner you may approve it, but it is safer when somebody else looks.' : 'Check the amounts. Too much on a recipe is an easy way to make goods disappear unseen.'}</Notice>
              : <Notice tone="info">Waiting for {r.waitingFor.length ? new Intl.ListFormat('en', { type: 'disjunction' }).format(r.waitingFor.slice(0, 4)) : 'somebody who may approve recipes'}.{c && ` Production follows version ${c.version} until then.`}</Notice>)}
            {c && (
              <Panel title={`What changes from version ${c.version}`}>
                <p className="mb-3 text-sm text-muted">For {num(r.makes)} {r.unitCode}, normal loss included.</p>
                <ul className="divide-y divide-line text-sm">
                  {[...r.lines, ...gone].map((l) => {
                    const old = c.lines.find((x) => x.productId === l.productId), next = r.lines.find((x) => x.productId === l.productId);
                    const was = round(perUnit(old, c.makes) * r.makes), now = round(perUnit(next, r.makes) * r.makes), by = was ? Math.round(((now - was) / was) * 1000) / 10 : 0;
                    return (
                      <li key={l.productId} className="flex justify-between gap-4 py-3 first:pt-0 last:pb-0">
                        <span className="font-medium text-fg">{l.name}</span>
                        <span className="text-right tabular-nums text-muted">
                          {old && next && was !== now ? <>{num(was)} → <b className="font-semibold text-fg">{num(now)} {l.unitCode}</b> <span className={now > was ? 'text-warn' : 'text-info'}>({by > 0 ? '+' : ''}{by}%)</span></> : !old ? <span className="text-warn">New: {num(now)} {l.unitCode}</span> : !next ? <span className="text-info">Taken out (was {num(was)} {l.unitCode})</span> : 'The same'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {c.allowance !== r.allowance && <p className="mt-3 text-sm text-warn">The allowed difference goes from {num(c.allowance)}% to {num(r.allowance)}%.</p>}
              </Panel>
            )}
            <Panel title="What goes in">
              <div className="mb-4 max-w-48"><Input label={`To make (${r.unitCode})`} type="number" min={0} step="any" value={amount} placeholder={String(r.makes)} onChange={(e) => setAmount(e.target.value)} /></div>
              <ul className="divide-y divide-line text-sm">
                {r.lines.map((l) => (
                  <li key={l.productId} className="flex justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0"><p className="font-medium text-fg">{l.name}</p><p className="text-xs text-muted">{l.sku}{l.waste > 0 && ` · ${num(l.waste)}% normal loss included`}</p></div>
                    <span className="shrink-0 font-medium tabular-nums text-fg">{num(round(perUnit(l, r.makes) * quantity))} {l.unitCode}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted">Real use may differ by {num(r.allowance)}%. Further than that needs a reason, and whoever approves recipes is told.</p>
            </Panel>
            {r.note && <Panel title="Note"><p className="whitespace-pre-line text-sm text-fg">{r.note}</p></Panel>}
          </>
        )}
      </RecordPage>
      <Confirm open={open === 'approve'} onClose={() => setOpen(null)} busy={busy} title="Approve this recipe?" confirmLabel="Approve" onConfirm={() => send('decide', { approve: true }, 'Recipe approved.')}>
        {failed && <Notice>{failed}</Notice>}
        From now on production takes these materials out of stock.{c && ` Version ${c.version} is no longer used.`}
      </Confirm>
      <Confirm open={open === 'back'} onClose={() => setOpen(null)} busy={busy} title="Take this recipe back?" confirmLabel="Take back" onConfirm={() => send('take-back', undefined, 'Recipe taken back.')}>
        {failed && <Notice>{failed}</Notice>}
        Nobody decides about it any more. You can use it as the start of a new one.
      </Confirm>
      {(open === 'refuse' || open === 'retire') && (
        <FormDialog title={open === 'refuse' ? 'Refuse this recipe?' : 'Stop using this recipe?'} submitLabel={open === 'refuse' ? 'Refuse' : 'Stop using'} danger onClose={() => setOpen(null)} busy={busy} error={failed}
          onSubmit={() => (open === 'refuse' ? send('decide', { approve: false, note: text(note) }, 'Recipe refused.') : send('retire', { reason: note.trim() }, 'Recipe no longer used.'))}>
          {open === 'retire' && <p className="text-sm text-muted">Materials are then no longer taken out of stock when this is made. The owners are told. To change a recipe, use “Change recipe” instead.</p>}
          <Textarea label="Why" required maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormDialog>
      )}
    </>
  );
}
