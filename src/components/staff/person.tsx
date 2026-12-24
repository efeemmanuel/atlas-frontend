/** One person's place: job, department, teams, line manager, the people under them, and their leave. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, DataTable, Fact, Facts, FormDialog, FormDrawer, Input, ListSelect, MultiChips, Panel, RecordPage, TextLink, useToast, type Option } from '@/components/ui';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { AwayBadge, Balances, LeaveBadge, PersonSelect, Reports, span } from './bits';
import { Balance, PersonPage, Places } from './types';
import { useWorkplace } from './workplace';

export function PersonDetail({ id }: { id: string }) {
  const w = useWorkplace();
  const got = useGet<PersonPage>(`${w.api}/people/${id}`);
  const p = got.data;
  const [open, setOpen] = useState<'place' | 'days' | null>(null);
  const account = w.atlas ? w.can('team.view') && `/platform/team/${id}` : w.can('employees.view') && `/employees/${id}`;
  return (
    <>
      <RecordPage
        back={w.can('staff.view') ? { href: `${w.home}/staff`, label: 'Staff' } : { href: `${w.home}/my-space`, label: 'My space' }}
        title={p?.name ?? 'Person'}
        subtitle={p && ([p.jobTitle, p.department].filter(Boolean).join(' · ') || 'No job or department yet')}
        badge={p && <><AwayBadge away={p.away} />{p.heads.map((h) => <Badge key={h.what + h.name} tone="brand" dot={false}>{h.what === 'Team lead' ? `Leads ${h.name}` : `Head of ${h.name}`}</Badge>)}</>}
        error={got.error}
        loading={!p}
        actions={p && w.can('staff.manage') && <Button onClick={() => setOpen('place')}>Edit job and place</Button>}
        side={p && (
          <>
            {p.balances && <Panel title="Leave this year" action={w.can('leave.setup') && <Button size="sm" variant="ghost" onClick={() => setOpen('days')}>Change days</Button>}><Balances items={p.balances} /></Panel>}
            <Panel title={p.reportsList.length ? `Reports to them (${p.reportsList.length})` : 'Reports to them'}>{p.reportsList.length ? <Reports items={p.reportsList} /> : <p className="text-sm text-muted">Nobody yet.</p>}</Panel>
          </>
        )}
      >
        {p && (
          <>
            <Panel title="Details">
              <Facts>
                <Fact label="Job">{p.jobTitle}</Fact>
                <Fact label="Department">{p.department}</Fact>
                <Fact label="Teams">{p.teams.map((t) => t.name).join(', ')}</Fact>
                <Fact label="Line manager">{p.managerId ? (w.can('staff.view') ? <TextLink href={`${w.home}/staff/people/${p.managerId}`}>{p.manager}</TextLink> : p.manager) : 'None'}</Fact>
                <Fact label="Branch">{w.branches.find((b) => b.id === p.branchId)?.name}</Fact>
                <Fact label="Staff number">{p.staffNumber}</Fact>
                <Fact label="Started">{p.startedOn && day(p.startedOn)}</Fact>
                <Fact label="Phone">{p.phone && <TextLink href={`tel:${p.phone}`}>{p.phone}</TextLink>}</Fact>
                <Fact label="Email">{p.email}</Fact>
                {p.away && <Fact label="Takes over now">{p.away.relief ?? 'Nobody'}</Fact>}
                {account && <Fact label="Account"><TextLink href={account}>Sign-in and roles</TextLink></Fact>}
              </Facts>
            </Panel>
            {p.leave && (
              <Panel title="Leave" pad={false}>
                <DataTable
                  rows={p.leave} rowKey={(r) => r.id} rowHref={(r) => `${w.home}/leave/requests/${r.id}`}
                  columns={[
                    { key: 'type', header: 'Leave', cell: (r) => <><span className="font-medium">{r.type}</span><span className="block text-xs text-muted">{r.number}</span></> },
                    { key: 'when', header: 'When', cell: (r) => span(r.startsOn, r.endsOn) },
                    { key: 'days', header: 'Working days', align: 'right', cell: (r) => r.days },
                    { key: 'status', header: 'Status', cell: (r) => <LeaveBadge status={r.status} /> },
                  ]}
                  empty={<p className="px-5 py-6 text-sm text-muted">No leave asked for yet.</p>}
                />
              </Panel>
            )}
          </>
        )}
      </RecordPage>
      {p && open === 'place' && <PlaceForm p={p} onClose={() => setOpen(null)} onDone={(x) => { got.set(x); setOpen(null); }} />}
      {p?.balances && open === 'days' && <DaysForm p={p} items={p.balances} onClose={() => setOpen(null)} onDone={(x) => { got.set(x); setOpen(null); }} />}
    </>
  );
}

function PlaceForm({ p, onClose, onDone }: { p: PersonPage; onClose: () => void; onDone: (p: PersonPage) => void }) {
  const w = useWorkplace();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const places = useGet<Places>(`${w.api}/departments`).data;
  const { f, set, bind, dirty } = useForm({ jobTitle: p.jobTitle ?? '', staffNumber: p.staffNumber ?? '', startedOn: p.startedOn ?? '', branchId: p.branchId ?? '', departmentId: p.departmentId ?? '', teams: p.teams.map((t) => t.id).join(',') });
  const [boss, setBoss] = useState<Option | null>(p.managerId ? { id: p.managerId, label: p.manager ?? '' } : null);
  const save = () =>
    run(async () => {
      const saved = await api<PersonPage>(`${w.api}/people/${p.id}`, { method: 'PATCH', body: {
        jobTitle: text(f.jobTitle), staffNumber: text(f.staffNumber), startedOn: f.startedOn || null, departmentId: f.departmentId || null, managerId: boss?.id ?? null,
        teamIds: f.teams ? f.teams.split(',') : [], ...(!w.atlas && { branchId: f.branchId || null }),
      } });
      toast(`${p.name} saved.`);
      onDone(saved);
    });
  return (
    <FormDrawer title={`Job and place of ${p.name}`} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty || (boss?.id ?? null) !== p.managerId}>
      <Input label="Job title" maxLength={100} placeholder="Warehouse supervisor" {...bind('jobTitle')} />
      <PersonSelect me label="Line manager" none="None" value={boss} onChange={setBoss} help="Hears by email and notification when they ask for leave or are out of office, and decides about their leave" />
      <ListSelect label="Department" none="None" options={places?.departments.map((d) => ({ id: d.id, label: d.name })) ?? []} value={f.departmentId} onChange={(departmentId) => set({ departmentId })} />
      {!!places?.teams.length && <div className="space-y-2"><p className="text-sm font-medium text-fg">Teams</p><MultiChips label="Teams" value={f.teams} onChange={(teams) => set({ teams })} items={places.teams.map((t) => ({ value: t.id, label: t.name }))} /></div>}
      {w.branches.length > 1 && <ListSelect label="Branch" none="No fixed branch" options={w.branches.map((b) => ({ id: b.id, label: b.name }))} value={f.branchId} onChange={(branchId) => set({ branchId })} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Staff number" maxLength={30} {...bind('staffNumber')} />
        <Input label="Started" type="date" {...bind('startedOn')} />
      </div>
    </FormDrawer>
  );
}

function DaysForm({ p, items, onClose, onDone }: { p: PersonPage; items: Balance[]; onClose: () => void; onDone: (p: PersonPage) => void }) {
  const w = useWorkplace();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [f, setF] = useState<Record<string, string>>(Object.fromEntries(items.map((b) => [b.typeId, b.own ? String(b.allowance) : ''])));
  const save = () =>
    run(async () => {
      const allowances = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]));
      onDone(await api(`${w.api}/people/${p.id}/allowances`, { method: 'PUT', body: { allowances } }));
      toast('Leave days saved.');
    });
  return (
    <FormDialog title={`Leave days of ${p.name}`} onClose={onClose} onSubmit={save} submitLabel="Save" busy={busy} error={error}>
      <p className="text-sm text-muted">Days a year, only where this person differs. Leave a box empty to follow the usual number.</p>
      {items.map((b) => <Input key={b.typeId} label={b.name} type="number" min={0} max={366} placeholder={b.own ? 'As everyone' : b.allowance === null ? 'No limit' : String(b.allowance)} value={f[b.typeId]} onChange={(e) => setF((x) => ({ ...x, [b.typeId]: e.target.value }))} />)}
    </FormDialog>
  );
}
