/** One process: the steps in use, a change waiting for a yes or no, its plans, and every version it has had. */
'use client';
import { MoreHorizontal } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { RelatedList } from '@/components/related-list';
import { Badge, Button, Confirm, FormDialog, Menu, MenuItem, Notice, Panel, RecordPage, Textarea, Timeline, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { PlanBadges } from './plan-parts';
import { ProcessForm, StepsRead } from './process-form';
import { changes, FullProcess, PlanRow, Options, VERSION_TEXT, VERSION_TONE } from './types';

export function ProcessDetail({ id }: { id: string }) {
  const s = useSession();
  const router = useRouter();
  const toast = useToast();
  const { data: p, error: loadError, set } = useGet<FullProcess>(`/processes/${id}`);
  const { data: options } = useGet<Options>('/processes/options');
  const { busy, error, setError, run } = useSave();
  const [asking, setAsking] = useState<'approve' | 'refuse' | 'withdraw' | 'off' | null>(null);
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState(false);
  const zone = s.branding.timezone;

  const current = p?.versions.find((v) => v.id === p.currentVersionId);
  const waiting = p?.versions.find((v) => v.status === 'waiting');
  const shown = current ?? waiting ?? p?.versions[0];
  const canManage = s.can('processes.manage');
  const canApprove = s.can('processes.approve');
  const ask = (a: typeof asking) => { setError(''); setNote(''); setAsking(a); };
  const act = (path: string, message: string, body: object = {}, method = 'POST') => run(async () => {
    set(await api<FullProcess>(`/processes/${id}${path}`, { method, body }));
    setAsking(null);
    toast(message);
  });

  if (p && editing && options) {
    return <ProcessForm process={p} from={shown ?? null} options={options} onClose={() => setEditing(false)} onSaved={(next) => { set(next); setEditing(false); }} />;
  }
  const diff = waiting ? changes(current, waiting) : [];
  return (
    <>
      <RecordPage
        back={{ href: '/processes', label: 'Processes' }}
        title={p?.name ?? 'Process'}
        subtitle={p && [p.number, p.description].filter(Boolean).join(' · ')}
        badge={p && <>{!p.isActive ? <Badge tone="neutral">Off</Badge> : current ? <Badge tone="ok">In use</Badge> : null}{waiting && <Badge tone="warn">Waiting for approval</Badge>}</>}
        error={loadError}
        loading={!p}
        actions={p && (
          <>
            {canApprove && current && (
              <Menu trigger={() => <Button variant="secondary" icon={<MoreHorizontal className="h-4 w-4" />}>More</Button>}>
                {p.isActive ? <MenuItem danger onClick={() => ask('off')}>Switch off</MenuItem> : <MenuItem onClick={() => act('', 'Switched on.', { isActive: true }, 'PATCH')}>Switch on</MenuItem>}
              </Menu>
            )}
            {canManage && !waiting && <Button variant="secondary" disabled={!options} onClick={() => setEditing(true)}>Change</Button>}
            {current && p.isActive && s.can('processes.start') && <Button onClick={() => router.push(`/plans/new?process=${id}`)}>Start one</Button>}
          </>
        )}
        side={p && (
          <Panel title="Versions">
            <Timeline items={[...p.versions].reverse().map((v) => ({
              id: v.id, status: { waiting: 'late', approved: 'done', refused: 'failed', withdrawn: 'draft', replaced: 'draft' }[v.status],
              label: `Version ${v.version}`, at: when(v.at, zone),
              note: (
                <span className="block space-y-1">
                  <Badge dot={false} tone={VERSION_TONE[v.status]}>{VERSION_TEXT[v.status]}</Badge>
                  <span className="block">{v.by ? <>By {v.by}{v.note && `: ${v.note}`}</> : v.note || 'By someone who left'}</span>
                  {v.decidedAt && v.status !== 'withdrawn' && (v.by || v.decidedBy) && <span className="block">{!v.decidedBy && v.decisionNote ? v.decisionNote : <>{v.status === 'refused' ? 'Refused' : 'Approved'} by {v.decidedBy ?? 'someone who left'}, {when(v.decidedAt, zone)}{v.decisionNote && `: ${v.decisionNote}`}</>}</span>}
                </span>
              ),
            }))} />
          </Panel>
        )}
      >
        {p && shown && (
          <>
            {waiting && (
              <Panel title={current ? 'A change is waiting' : 'Waiting for approval'}>
                <p className="text-sm text-muted">{waiting.by ?? 'Someone'} asked on {when(waiting.at, zone)}.</p>
                {waiting.note && <p className="mt-2 text-sm text-fg">{waiting.note}</p>}
                {diff.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-fg">{diff.map((d) => <li key={d}>{d}</li>)}</ul>}
                {current && !diff.length && <p className="mt-3 text-sm text-muted">Nothing is different from the version in use.</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  {canApprove && p.mayDecide && <><Button onClick={() => ask('approve')}>Approve</Button><Button variant="secondary" onClick={() => ask('refuse')}>Refuse</Button></>}
                  {canManage && p.mine && <Button variant="ghost" onClick={() => ask('withdraw')}>Withdraw</Button>}
                </div>
                {p.mine && !p.mayDecide && <p className="mt-3 text-xs text-muted">This is your own change, so somebody else has to approve it.</p>}
              </Panel>
            )}
            <Panel title={current ? 'Steps in use' : 'Steps'}><StepsRead version={shown} times={current ? p.times : []} /></Panel>
            {waiting && current && <Panel title="Steps after the change"><StepsRead version={waiting} /></Panel>}
            {current && (
              <RelatedList<PlanRow>
                title="Processes"
                path="/process-runs"
                filters={{ processId: id, branchId: s.branchId }}
                empty="No process has used this template yet."
                row={(j) => ({ href: `/plans/${j.id}`, title: j.title, note: `${j.number}${j.step ? ` · ${j.step}` : ''}`, badge: <PlanBadges plan={j} /> })}
              />
            )}
          </>
        )}
      </RecordPage>

      {asking === 'approve' && (
        <FormDialog title={current ? 'Approve this change?' : 'Approve this template?'} submitLabel="Approve" onClose={() => setAsking(null)} onSubmit={() => act(`/versions/${waiting!.id}/approve`, 'Approved. New processes follow it from now on.', { note })} busy={busy} error={error}>
          <p className="text-sm text-muted">New processes follow it from now on. Those already open keep their steps.</p>
          <Textarea label="Note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormDialog>
      )}
      {asking === 'refuse' && (
        <FormDialog title="Refuse?" submitLabel="Refuse" danger onClose={() => setAsking(null)} onSubmit={() => act(`/versions/${waiting!.id}/refuse`, 'Refused.', { note })} busy={busy} error={error}>
          <Textarea label="Why" required rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormDialog>
      )}
      <Confirm open={asking === 'withdraw'} onClose={() => setAsking(null)} onConfirm={() => act(`/versions/${waiting!.id}/withdraw`, 'Withdrawn.')} title="Withdraw your change?" confirmLabel="Withdraw" busy={busy}>
        It will not be used. It stays in the list of versions.
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      <Confirm open={asking === 'off'} onClose={() => setAsking(null)} onConfirm={() => act('', 'Switched off.', { isActive: false }, 'PATCH')} title={`Switch off ${p?.name}?`} confirmLabel="Switch off" danger busy={busy}>
        Nothing new can start from it. Open processes carry on. You can switch it on again.
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}
