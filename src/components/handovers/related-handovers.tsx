/** The handovers of one transfer or shipment. Shows nothing to people who take no part in them. */
'use client';
import { RelatedList } from '@/components/related-list';
import { Badge } from '@/components/ui';
import { when, words } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Handover, STAGES } from './types';

export function RelatedHandovers({ sourceId }: { sourceId: string }) {
  const s = useSession();
  if (!s.moduleOn('inventory') || !s.can(['handovers.make', 'handovers.check', 'handovers.decide'])) return null;
  return (
    <RelatedList<Handover>
      title="Handovers"
      path="/handovers"
      filters={{ sourceId }}
      empty="Nobody has counted yet."
      row={(h) => ({ href: `/handovers/${h.id}`, title: h.number, note: `${STAGES[h.stage]} · ${when(h.createdAt, s.branding.timezone)}`, badge: <Badge status={h.status}>{words(h.status)}</Badge> })}
    />
  );
}
