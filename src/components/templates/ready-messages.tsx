/** The short messages offered in the command center. Atlas comes with some; a business changes the words, hides them or adds its own. */
'use client';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, DataTable, EmptyState, FormDrawer, Input, Notice, Segmented, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { FieldText } from './field-text';
import { useTemplates } from './types';

interface Ready { id: string | null; key: string | null; audience: 'customer' | 'team'; name: string; text: string; hidden: boolean; own: boolean; standard: { name: string; text: string } | null; sample: string }
interface Got { data: Ready[]; fields: { key: string; label: string; sample: string }[] }

export function ReadyMessages({ q }: { q: string }) {
  const t = useTemplates();
  const url = t.atlas ? '/platform/ready-messages' : '/ready-messages';
  const { data, error, reload } = useGet<Got>(url);
  const [edit, setEdit] = useState<Ready | 'new' | null>(null);
  const rows = data?.data.filter((r) => `${r.name} ${r.text}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Offered when somebody writes to a client, a receiver or a colleague from the command center.</p>
        {t.manage && <Button variant="secondary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setEdit('new')}>Add a ready message</Button>}
      </div>
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="panel">
        <DataTable rows={rows} loading={!data && !error} rowKey={(r) => r.id ?? r.key!} onRowClick={t.manage ? setEdit : undefined} empty={<EmptyState title="Nothing matches">Try another word.</EmptyState>}
          columns={[
            { key: 'name', header: 'Message', cell: (r) => <span><span className="block font-medium text-fg">{r.name}</span><span className="block text-xs text-muted">{r.sample}</span></span> },
            { key: 'to', header: 'Goes to', cell: (r) => (r.audience === 'customer' ? 'Customers' : 'Colleagues') },
            { key: 'status', header: 'Words', cell: (r) => (r.hidden ? <Badge tone="neutral">Not offered</Badge> : r.own ? <Badge tone="ok">Your own</Badge> : <Badge tone="neutral">Standard</Badge>) },
          ]} />
      </div>
      {edit && data && <Form url={url} row={edit === 'new' ? null : edit} fields={data.fields} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
    </>
  );
}

function Form({ url, row, fields, onClose, onDone }: { url: string; row: Ready | null; fields: Got['fields']; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [start] = useState({ audience: row?.audience ?? ('customer' as Ready['audience']), name: row?.name ?? '', text: row?.text ?? '', hidden: row?.hidden ?? false });
  const [f, setF] = useState(start);
  const save = () => run(async () => {
    await api(row ? `${url}/${encodeURIComponent(row.id ?? row.key!)}` : url, { method: row ? 'PUT' : 'POST', body: f });
    toast('Ready message saved.');
    onDone();
  });
  const back = () => run(async () => { await api(`${url}/${row!.id}`, { method: 'DELETE' }); toast(row!.standard ? 'Back to the standard words.' : 'Ready message removed.'); onDone(); });
  return (
    <FormDrawer title={row?.name ?? 'Add a ready message'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={JSON.stringify(f) !== JSON.stringify(start)} actions={row?.own && <Button variant="ghost" busy={busy} onClick={back}>{row.standard ? 'Use the standard words' : 'Remove'}</Button>}>
      {!row && <Segmented label="Goes to" value={f.audience} onChange={(audience) => setF({ ...f, audience })} items={[{ value: 'customer', label: 'Customers' }, { value: 'team', label: 'Colleagues' }]} />}
      <Input label="Name" required minLength={2} maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <FieldText label="Message" rows={5} maxLength={400} value={f.text} onChange={(text) => setF({ ...f, text })} fields={fields.map((x) => ({ key: x.key, label: x.label, type: 'text', must: false }))} help="Fields are filled in from the delivery. Words between {{#arrives}} and {{/arrives}} are left out when that isn't known." />
      <Switch checked={!f.hidden} onChange={(on) => setF({ ...f, hidden: !on })} label="Offer this message" />
    </FormDrawer>
  );
}
