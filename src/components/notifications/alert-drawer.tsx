/** A quick look at one alert: what it is, the record behind it, its history, and dealing with it. */
'use client';
import { useEffect, useState } from 'react';
import { usePeople } from '@/components/handovers/people';
import { Badge, Button, Drawer, FormDialog, Notice, Skeleton, Textarea, TextLink, Timeline, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when, words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { ABOUT, alertsChanged, FullAlert, RULES, statusLabel } from './types';

export function AlertDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [a, setAlert] = useState<FullAlert>();
  const [loadError, setLoadError] = useState('');
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    api(`/alerts/${id}`).then(setAlert, (e) => setLoadError(e.message));
  }, [id]);
  const person = usePeople((a?.history ?? []).map((h) => h.actorId));
  const about = a && ABOUT[a.entityType];
  const canAct = !!a && a.status !== 'closed' && (a.branchId ? s.canAt('alerts.acknowledge', a.branchId) : s.can('alerts.acknowledge'));
  const branch = s.branches.find((b) => b.id === a?.branchId);
  const changed = (next: FullAlert) => {
    setAlert(next);
    alertsChanged();
    onChanged();
  };
  const acknowledge = () =>
    run(async () => {
      changed(await api<FullAlert>(`/alerts/${id}/acknowledge`, { method: 'POST' }));
      toast('Marked as being dealt with.');
    });

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={a ? RULES[a.rule] : 'Notification'}
        footer={
          <>
            {canAct && <Button variant="secondary" onClick={() => setClosing(true)}>Close notification</Button>}
            {canAct && a.status === 'open' ? <Button busy={busy} onClick={acknowledge}>I&apos;m on it</Button> : !canAct && <Button variant="secondary" onClick={onClose}>Close</Button>}
          </>
        }
      >
        {(loadError || error) && <Notice>{loadError || error}</Notice>}
        {!a && !loadError && <Skeleton className="h-32 w-full" />}
        {a && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap gap-1.5"><Badge status={a.severity}>{words(a.severity)}</Badge><Badge status={a.status}>{statusLabel(a)}</Badge></div>
            <div>
              <p className="text-base font-semibold text-fg">{a.title}</p>
              <p className="mt-1 text-muted">{a.message}</p>
              {branch && s.branches.length > 1 && <p className="mt-1 text-xs text-muted">{branch.name}</p>}
            </div>
            {about && s.moduleOn(about.module) && s.can(about.permission) && <p><TextLink href={about.href(a.entityId)}>{about.label}</TextLink></p>}
            <section>
              <h3 className="mb-3 text-sm font-semibold text-fg">History</h3>
              <Timeline items={a.history.map((h) => ({ id: h.id, status: h.action, label: h.action === 'resolved' ? 'Cleared by itself' : words(h.action), at: when(h.occurredAt, s.branding.timezone), note: [h.actorId && person(h.actorId), h.action !== 'resolved' && h.note].filter(Boolean).join(': ') }))} />
            </section>
          </div>
        )}
      </Drawer>
      {a && closing && <CloseDialog alert={a} onClose={() => setClosing(false)} onDone={(next) => { changed(next); setClosing(false); }} />}
    </>
  );
}

function CloseDialog({ alert: a, onClose, onDone }: { alert: FullAlert; onClose: () => void; onDone: (a: FullAlert) => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [note, setNote] = useState('');
  const save = () =>
    run(async () => {
      const next = await api<FullAlert>(`/alerts/${a.id}/close`, { method: 'POST', body: { note } });
      toast('Notification closed.');
      onDone(next);
    });
  return (
    <FormDialog title="Close this notification?" submitLabel="Close notification" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">If the problem is still there at the next check, a new one opens.</p>
      <Textarea label="What was done" required maxLength={500} placeholder="Reordered 100 cartons" value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
