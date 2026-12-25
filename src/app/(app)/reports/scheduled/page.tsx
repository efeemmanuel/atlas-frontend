/** Reports sent regularly: the ones I set up, and the files made for me. */
'use client';
import { CalendarClock, Download, Pause, Pencil, Play, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Schedule, ScheduleForm, whenText } from '@/components/exports/schedule';
import { useGet } from '@/components/platform/types';
import { Badge, Button, EmptyState, Notice, PageHeader, Panel, useToast } from '@/components/ui';
import { api, download } from '@/lib/api';
import { ago, when } from '@/lib/format';
import { useSession } from '@/lib/session';

interface ReportFile { id: string; name: string; fileName: string; size: number; createdAt: string; expiresAt: string; openedAt: string | null }

export default function ScheduledReportsPage() {
  const s = useSession();
  const toast = useToast();
  const mine = useGet<Schedule[]>(s.can('reports.schedule') ? '/report-schedules' : null);
  const files = useGet<ReportFile[]>('/report-schedules/files');
  const [editing, setEditing] = useState<Schedule | null>(null);
  const act = async (what: () => Promise<unknown>, done: string) => {
    try { await what(); toast(done); mine.reload(); files.reload(); } catch (e) { toast((e as Error).message, 'bad'); }
  };
  return (
    <div className="space-y-4">
      <PageHeader title="Sent regularly" subtitle="Lists and reports that arrive as files every day, week or month" />
      {s.can('reports.schedule') && (
        <Panel title="Set up by me">
          {mine.error && <Notice>{mine.error}</Notice>}
          {mine.data && !mine.data.length ? (
            <EmptyState art={<CalendarClock className="h-10 w-10 text-brand" />} title="Nothing scheduled yet">On any list, open Export and choose “Send it regularly…”.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {mine.data?.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 font-medium text-fg">{r.name}{!r.active && <Badge tone="neutral">Paused</Badge>}</span>
                    <span className="block text-sm text-muted">{whenText(r)} · {r.format === 'csv' ? 'CSV' : 'Excel'} · {r.recipients.length === 1 ? '1 person' : `${r.recipients.length} people`}</span>
                    <span className="block text-xs text-muted">{r.active ? `Next: ${when(r.nextRunAt)}` : 'Paused'}{r.lastRunAt ? ` · last sent ${ago(r.lastRunAt)}` : ''}</span>
                    {r.lastProblem && <span className="mt-1 block text-xs text-warn">{r.lastProblem}</span>}
                  </span>
                  <span className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="sm" icon={<Send className="h-4 w-4" />} onClick={() => act(async () => { const x = await api<{ sent: number; problems: string[] }>(`/report-schedules/${r.id}/run`, { method: 'POST' }); if (x.problems.length) throw new Error(`Sent to ${x.sent}. ${x.problems.join(' ')}`); }, 'Sent now')}>Send now</Button>
                    <Button variant="ghost" size="sm" aria-label={r.active ? `Pause ${r.name}` : `Start ${r.name}`} icon={r.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} onClick={() => act(() => api(`/report-schedules/${r.id}`, { method: 'PATCH', body: { active: !r.active } }), r.active ? 'Paused' : 'Started')} />
                    <Button variant="ghost" size="sm" aria-label={`Change ${r.name}`} icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(r)} />
                    <Button variant="ghost" size="sm" aria-label={`Remove ${r.name}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => confirm(`Stop sending "${r.name}"?`) && act(() => api(`/report-schedules/${r.id}`, { method: 'DELETE' }), 'Removed')} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
      <Panel title="Files for me" >
        {files.error && <Notice>{files.error}</Notice>}
        {files.data && !files.data.length ? <EmptyState title="No files yet">Files sent to you appear here for 30 days.</EmptyState> : (
          <ul className="divide-y divide-line">
            {files.data?.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0"><span className="block font-medium text-fg">{f.name}</span><span className="block text-xs text-muted">{f.fileName} · {Math.max(1, Math.round(f.size / 1024))} KB · made {ago(f.createdAt)}{f.openedAt ? '' : ' · not opened yet'}</span></span>
                <Button variant="secondary" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => act(() => download(`/report-schedules/files/${f.id}`), 'Saved to your downloads')}>Download</Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {editing && <ScheduleForm list={editing.export} title={editing.name} schedule={editing} onClose={() => setEditing(null)} onSaved={mine.reload} />}
    </div>
  );
}
