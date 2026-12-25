/** Where the email about a scheduled report leads: the file, downloaded for the person it was made for. */
'use client';
import { Download } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Button, Notice, PageHeader, Panel } from '@/components/ui';
import { download } from '@/lib/api';

export default function ReportFilePage() {
  const { id } = useParams<{ id: string }>();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | string>('idle');
  const get = async () => {
    setState('busy');
    try { await download(`/report-schedules/files/${id}`); setState('done'); } catch (e) { setState((e as Error).message); }
  };
  return (
    <div className="space-y-4">
      <PageHeader title="Your report" subtitle="A file made for you" />
      <Panel>
        <div className="flex flex-col items-start gap-3">
          <Button icon={<Download className="h-4 w-4" />} busy={state === 'busy'} onClick={get}>Download the file</Button>
          {state === 'done' && <p className="text-sm text-ok">Saved to your downloads.</p>}
          {!['idle', 'busy', 'done'].includes(state) && <Notice>{state}</Notice>}
          <Link href="/reports/scheduled" className="text-sm font-medium underline underline-offset-2">All reports sent regularly</Link>
        </div>
      </Panel>
    </div>
  );
}
