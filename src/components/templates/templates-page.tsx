/** Every message Atlas sends by itself and whose words it uses, the messages people write themselves, and what they sent. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGet } from '@/components/platform/types';
import { Badge, Button, DataTable, EmptyState, Notice, PageHeader, Pager, SearchBox, Tabs, useUrlFilters } from '@/components/ui';
import { when } from '@/lib/format';
import { useList } from '@/lib/records';
import { ReadyMessages } from './ready-messages';
import { CantSend } from './ready';
import { AUDIENCES, FREE, KindRow, Ready, Sent, SENT_WORDS, TemplateRow, useTemplates } from './types';

export function TemplatesPage() {
  const t = useTemplates();
  const router = useRouter();
  const F = useUrlFilters({ tab: '', q: '' });
  const { tab, q } = F.values;
  const { data, error } = useGet<{ kinds: KindRow[]; own: TemplateRow[]; ready?: Ready }>(t.api);
  const has = (...x: (string | undefined)[]) => x.join(' ').toLowerCase().includes(q.toLowerCase());
  // A business sorts them by how they go out, the Atlas team by whom they are from.
  const second = t.atlas ? 'business' : 'sms';
  const inTab = (k: KindRow) => (t.atlas ? k.by === 'business' : k.channel === 'sms') === (tab === second);
  const kinds = data?.kinds.filter((k) => inTab(k) && has(k.name, k.when, k.area, k.to, k.inUse?.name));
  const own = data?.own.filter((x) => has(x.name, x.subject));
  const add = () => router.push(`${t.home}/new?kind=${FREE}`);
  return (
    <div>
      <PageHeader title="Message templates" subtitle={t.atlas ? 'The words and look of every email Atlas sends, and what businesses start with' : 'The words and look of every email and SMS your business sends'}
        actions={t.manage && <Button icon={<Plus className="h-4 w-4" />} onClick={add}>Write your own</Button>} />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      {data?.ready && <div className="mb-4 empty:hidden"><CantSend ready={data.ready} channel={tab === 'sms' ? 'sms' : tab === '' || tab === 'own' || tab === 'sent' || t.atlas ? 'email' : undefined} /></div>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={(x) => F.set({ tab: x, q: '' })} items={[
          { value: '', label: t.atlas ? 'From Atlas' : 'Emails' }, { value: second, label: t.atlas ? 'Standard for businesses' : 'SMS' }, { value: 'ready', label: 'Ready messages' }, { value: 'own', label: 'Your own' }, { value: 'sent', label: 'Sent' },
        ]} />
        {tab !== 'sent' && <SearchBox value={q} onChange={(x) => F.set({ q: x })} placeholder="Search messages" />}
      </div>
      {tab === second && t.atlas && <div className="mb-4"><Notice tone="info">A business gets these until it makes its own.</Notice></div>}
      {tab === 'sent' ? <SentList /> : tab === 'ready' ? <ReadyMessages q={q} /> : tab === 'own' ? (
        <div className="panel">
          <DataTable rows={own} loading={!data && !error} rowKey={(x) => x.id} rowHref={(x) => `${t.home}/${FREE}?show=${x.id}`}
            empty={<EmptyState title={q ? 'Nothing matches' : 'No messages of your own yet'} action={!q && t.manage && <Button onClick={add}>Write your own</Button>}>{q ? 'Try another word.' : 'A holiday, new prices, a change of address: design it once and send it when you like.'}</EmptyState>}
            columns={[
              { key: 'name', header: 'Template', cell: (x) => <span className="font-medium text-fg">{x.name}</span> },
              { key: 'subject', header: 'Subject', cell: (x) => x.subject },
              { key: 'by', header: 'Last changed', cell: (x) => `${x.updatedBy ?? 'Somebody from Atlas'}, ${when(x.updatedAt, t.timezone)}` },
            ]} />
        </div>
      ) : (
        <div className="panel">
          <DataTable rows={kinds} loading={!data && !error} rowKey={(k) => k.key} rowHref={(k) => `${t.home}/${k.key}`} empty={<EmptyState title="Nothing matches">Try another word.</EmptyState>}
            columns={[
              { key: 'name', header: 'Message', cell: (k) => <span><span className="block font-medium text-fg">{k.name}{t.atlas && k.channel === 'sms' && ' (SMS)'}</span><span className="block text-xs text-muted">{k.when}</span></span> },
              { key: 'area', header: 'About', cell: (k) => k.area },
              { key: 'to', header: 'Goes to', cell: (k) => <span className="block w-52 whitespace-normal">{k.to}</span> },
              { key: 'count', header: 'Templates', align: 'right', cell: (k) => k.templates || <span className="text-muted">None</span> },
              { key: 'status', header: 'In use', cell: (k) => (
                <span className="flex flex-wrap items-center gap-1.5">
                  {k.inUse ? <Badge tone="ok">{k.inUse.name}</Badge> : <Badge tone="neutral">Standard</Badge>}
                  {k.off && <span title={k.off}><Badge tone="warn">Switched off</Badge></span>}
                </span>
              ) },
            ]} />
        </div>
      )}
    </div>
  );
}

function SentList() {
  const t = useTemplates();
  const L = useList<Sent>(`${t.api}/sends`, {});
  return (
    <div className="panel">
      {L.error && <div className="p-4"><Notice>{L.error}</Notice></div>}
      <DataTable rows={L.rows} loading={L.loading} rowKey={(s) => s.id} rowHref={(s) => `${t.home}/sent/${s.id}`} empty={<EmptyState title="Nothing sent yet">Messages you send by hand show up here, with who got them.</EmptyState>}
        columns={[
          { key: 'name', header: 'Message', cell: (s) => <span><span className="block font-medium text-fg">{s.name}</span><span className="block text-xs text-muted">{s.subject}</span></span> },
          { key: 'to', header: 'To', cell: (s) => toWhom(s) },
          { key: 'at', header: 'When', cell: (s) => when(s.sendAt, t.timezone) },
          { key: 'by', header: 'Sent by', cell: (s) => s.createdBy ?? 'Somebody from Atlas' },
          { key: 'got', header: 'Got it', align: 'right', cell: (s) => (s.total ? `${s.sent} of ${s.total}` : <span className="text-muted">Not yet</span>) },
          { key: 'status', header: 'Status', cell: (s) => <Badge tone={SENT_WORDS[s.status][1]}>{SENT_WORDS[s.status][0]}</Badge> },
        ]} />
      <Pager page={L.page} limit={L.limit} total={L.total} onChange={L.setPage} />
    </div>
  );
}

export const toWhom = (s: Sent) => (s.everyone ? `All ${AUDIENCES[s.audience].toLowerCase()}` : `${s.chosen} ${s.chosen === 1 ? { customers: 'customer', people: 'colleague', businesses: 'business' }[s.audience] : AUDIENCES[s.audience].toLowerCase()}`);
