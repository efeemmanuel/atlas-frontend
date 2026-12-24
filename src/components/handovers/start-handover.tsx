/** The first count of a step that needs two people. It opens the handover's page; nothing moves until someone else's count agrees. */
'use client';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui';
import { useSession } from '@/lib/session';
import { api } from '@/lib/api';
import { CountDialog, CountRow } from './count-dialog';
import { FullHandover, Stage } from './types';

export function StartHandover({ stage, source, title, rows, onClose }: { stage: Exclude<Stage, 'production'>; source: { transferId: string } | { shipmentId: string }; title: string; rows: CountRow[]; onClose: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const { pick } = useSession().branding.counting;
  return (
    <CountDialog
      title={title}
      intro={`Count the goods and enter what you find. ${pick ? 'Atlas then picks somebody by chance to count them too' : 'Someone else then counts them too'}, and the stock moves once both counts agree.`}
      submitLabel="Save my count"
      stage={stage}
      rows={rows}
      onClose={onClose}
      send={async (lines) => {
        const h = await api<FullHandover>('/handovers', { method: 'POST', body: { stage, ...source, lines } });
        toast(`${h.number} started. ${pick ? 'Atlas has picked somebody to check it.' : 'Now someone else must count.'}`);
        onClose();
        router.push(`/handovers/${h.id}`);
      }}
    />
  );
}
