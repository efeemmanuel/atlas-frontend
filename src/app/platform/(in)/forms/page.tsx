/** What the forms of businesses ask for, per kind: off, optional or required. Name, phone, address and money are always there. */
'use client';
import { useState } from 'react';
import { Kind, KINDS } from '@/components/kinds';
import { usePlatform } from '@/components/platform/session';
import { CatalogError } from '@/components/platform/setup-fields';
import { useGet } from '@/components/platform/types';
import { Button, Notice, PageHeader, Panel, Segmented, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import type { FieldState } from '@/lib/session';

type Rules = Record<string, FieldState>;
interface Forms { fields: { key: string; label: string; mayRequire: boolean }[]; rules: Record<Kind, Rules> }
const FORMS = [{ key: 'rider', title: 'Add a rider', always: 'Name and phone' }, { key: 'vehicle', title: 'Add a vehicle', always: 'Registration and type' }, { key: 'delivery', title: 'New delivery', always: 'Name, phone, address, items and money' }];
const STATES: { value: FieldState; label: string }[] = [{ value: 'off', label: 'Off' }, { value: 'optional', label: 'Optional' }, { value: 'required', label: 'Required' }];

export default function FormsPage() {
  const forms = useGet<Forms>('/platform/form-fields');
  const [kind, setKind] = useState<Kind>('others');
  if (!forms.data) return <CatalogError error={forms.error} />;
  return (
    <>
      <PageHeader title="Forms" subtitle="What businesses are asked to fill in" />
      <div className="mb-5"><Segmented label="Kind of business" value={kind} onChange={(k) => setKind(k as Kind)} items={KINDS.map((k) => ({ value: k.value, label: k.team }))} /></div>
      <Fields key={kind} kind={kind} forms={forms.data} onSaved={forms.reload} />
    </>
  );
}

function Fields({ kind, forms, onSaved }: { kind: Kind; forms: Forms; onSaved: () => void }) {
  const toast = useToast();
  const { can } = usePlatform();
  const { busy, error, run } = useSave();
  const [changed, setChanged] = useState<Rules>({});
  const now = { ...forms.rules[kind], ...changed }, may = can('businesses.setup');
  const save = () => run(async () => {
    await api(`/platform/form-fields/${kind}`, { method: 'PUT', body: { fields: changed } });
    toast('Saved. It counts the next time somebody opens a form.');
    setChanged({});
    onSaved();
  });
  return (
    <div className="max-w-3xl space-y-5">
      {FORMS.map((form) => (
        <Panel key={form.key} title={form.title}>
          <p className="mb-4 text-sm text-muted">Always asked: {form.always.toLowerCase()}.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {forms.fields.filter((f) => f.key.startsWith(`${form.key}.`)).map((f) => (
              <Select key={f.key} label={f.label} disabled={!may || busy} value={now[f.key]} onChange={(e) => setChanged({ ...changed, [f.key]: e.target.value as FieldState })}>
                {STATES.filter((o) => f.mayRequire || o.value !== 'required').map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            ))}
          </div>
        </Panel>
      ))}
      {error && <Notice>{error}</Notice>}
      {may && <Button onClick={save} busy={busy} disabled={!Object.keys(changed).length}>Save</Button>}
    </div>
  );
}
