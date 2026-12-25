/** One message Atlas sends (or your own messages): what goes out now, and the templates to choose from. */
'use client';
import { Check, Copy, MoreHorizontal, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Confirm, EmptyState, Menu, MenuItem, Notice, Panel, RecordPage, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { MessagePreview } from './preview';
import { CantSend, SwitchedOff } from './ready';
import { FREE, Kind, Template, TemplateRow, useTemplates } from './types';

const STANDARD = 'standard';

export function KindPage({ kind }: { kind: string }) {
  const t = useTemplates();
  const router = useRouter();
  const toast = useToast();
  const { data: k, error, reload } = useGet<Kind>(`${t.api}/kinds/${kind}`);
  const own = kind === FREE;
  const asked = useSearchParams().get('show');
  const used = k?.templates.find((x) => x.inUse);
  const [chosen, setChosen] = useState<string | null>(asked);
  const at = chosen && (chosen === STANDARD || k?.templates.some((x) => x.id === chosen)) ? chosen : (used?.id ?? (own ? k?.templates[0]?.id : undefined) ?? STANDARD);
  const row = k?.templates.find((x) => x.id === at);
  const detail = useGet<Template>(row ? `${t.api}/${row.id}` : null);
  const { busy, error: failed, run } = useSave();
  const [drop, setDrop] = useState<TemplateRow | null>(null);

  const use = (x: TemplateRow | null) => run(async () => {
    await api(x ? `${t.api}/${x.id}/use` : `${t.api}/kinds/${kind}/standard`, { method: 'POST' });
    toast(x ? `${x.name} goes out from now on` : 'The standard one goes out again');
    setChosen(x?.id ?? STANDARD);
    reload();
  });
  const remove = () => run(async () => {
    await api(`${t.api}/${drop!.id}`, { method: 'DELETE' });
    toast('Template deleted');
    setDrop(null);
    setChosen(null);
    reload();
  }).then(() => setDrop(null));

  const live = own ? false : at === STANDARD ? !used : !!row?.inUse;
  const item = (id: string, name: string, note: string, inUse: boolean) => (
    <button type="button" key={id} aria-current={at === id} onClick={() => setChosen(id)} className={`flex w-full items-center justify-between gap-3 rounded-ctl border px-3.5 py-3 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${at === id ? 'border-brand bg-brand-soft' : 'border-edge bg-surface hover:bg-surface-2'}`}>
      <span className="min-w-0"><span className="block truncate text-sm font-medium text-fg">{name}</span><span className="block truncate text-xs text-muted">{note}</span></span>
      {inUse && <Badge tone="ok">In use</Badge>}
    </button>
  );

  return (
    <>
      <RecordPage
        back={{ href: own ? `${t.home}?tab=own` : k?.channel === 'sms' && !t.atlas ? `${t.home}?tab=sms` : t.home, label: 'Message templates' }}
        title={k?.name ?? 'Message'}
        badge={k && <Badge tone="info" dot={false}>{k.channel === 'sms' ? 'SMS' : 'Email'}</Badge>}
        subtitle={k && `${k.when} Goes to: ${k.to.toLowerCase()}.`}
        error={error}
        loading={!k}
        actions={k && t.manage && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push(`${t.home}/new?kind=${kind}`)}>New template</Button>}
        side={k && (
          <Panel title="Templates">
            <div className="space-y-2">
              {!own && item(STANDARD, 'Standard', t.atlas ? 'What Atlas came with' : 'The words Atlas starts with', !used)}
              {k.templates.map((x) => item(x.id, x.name, `${x.updatedBy ?? 'Somebody from Atlas'}, ${when(x.updatedAt, t.timezone)}`, x.inUse))}
              {!k.templates.length && <p className="pt-1 text-sm text-muted">{own ? 'None yet.' : 'You have none of your own yet, so the standard one goes out.'}</p>}
            </div>
          </Panel>
        )}
      >
        {failed && <Notice>{failed}</Notice>}
        {k && <CantSend ready={k.ready} channel={k.channel} />}
        {k && <SwitchedOff why={k.off} />}
        {k && (own && !row ? (
          <Panel><EmptyState title="Write your first message" action={t.manage && <Button onClick={() => router.push(`${t.home}/new?kind=${kind}`)}>New template</Button>}>A holiday, new prices, a change of address: design it once and send it when you like.</EmptyState></Panel>
        ) : (
          <Panel
            title={live ? 'What goes out now' : (row?.name ?? 'Standard')}
            action={
              <div className="flex items-center gap-2">
                {!own && !live && t.manage && <Button size="sm" variant="secondary" icon={<Check className="h-4 w-4" />} busy={busy} onClick={() => use(row ?? null)}>Use this one</Button>}
                {own && row && t.send && <Button size="sm" variant="secondary" icon={<Send className="h-4 w-4" />} onClick={() => router.push(`${t.home}/send/${row.id}`)}>Send</Button>}
                {row && t.manage && (
                  <Menu trigger={() => <Button size="icon" variant="ghost" aria-label="More" icon={<MoreHorizontal className="h-4 w-4" />} />}>
                    <MenuItem icon={<Pencil />} onClick={() => router.push(`${t.home}/edit/${row.id}`)}>Change</MenuItem>
                    <MenuItem icon={<Copy />} onClick={() => router.push(`${t.home}/new?kind=${kind}&from=${row.id}`)}>Make a copy</MenuItem>
                    {!row.inUse && <MenuItem icon={<Trash2 />} danger onClick={() => setDrop(row)}>Delete</MenuItem>}
                  </Menu>
                )}
              </div>
            }
          >
            {detail.error && row ? <Notice>{detail.error}</Notice> : row && !detail.data ? <Skeleton className="h-[560px] w-full" /> : <MessagePreview channel={k.channel} shown={row ? detail.data!.preview : k.preview} note="With made-up details. Each person gets their own." />}
          </Panel>
        ))}
      </RecordPage>
      <Confirm open={!!drop} onClose={() => setDrop(null)} onConfirm={remove} title={`Delete ${drop?.name}?`} confirmLabel="Delete" danger busy={busy}>Messages that already went out stay in the list.</Confirm>
    </>
  );
}
