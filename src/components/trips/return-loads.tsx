/** Loads that wait near where this vehicle unloads and go its way home, so it doesn't drive back empty. A person gives each one. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Confirm, Notice, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num } from '@/lib/format';
import { useSave } from '@/lib/records';
import { Small } from './forms';

interface Load { id: string; number: string; from: string | null; to: string | null; dueBy: string | null; awayKm: number; savedKm: number; extraKm: number }
interface Found { data: Load[]; why: 'own_vehicle' | 'no_way_back' | 'no_places' | 'nothing_near' | null; near: number }

export function ReturnLoads({ shipmentId }: { shipmentId: string }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { data: found, reload } = useGet<Found>(`/shipments/${shipmentId}/return-loads`);
  const [asking, setAsking] = useState<Load | null>(null);
  if (!found || found.why === 'own_vehicle' || found.why === 'no_way_back') return null;
  const give = () => run(async () => {
    await api(`/shipments/${shipmentId}/return-loads`, { method: 'POST', body: { shipmentId: asking!.id } });
    toast(`${asking!.number} goes along on the way back.`);
    setAsking(null);
    reload();
  });
  return (
    <div className="text-sm">
      <p className="font-medium text-fg">Load for the way back</p>
      {!found.data.length && <p className="mt-0.5 text-muted">{found.why === 'no_places' ? 'Atlas can’t look for one: where it leaves from or goes to is not on the map.' : `Nothing waits within ${num(found.near)} km that goes its way home.`}</p>}
      <ul className="divide-y divide-line">
        {found.data.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <span className="min-w-0 flex-1 basis-48"><TextLink href={`/shipments/${l.id}`}>{l.number}</TextLink><span className="mt-1 block text-xs text-muted">{[`${l.from ?? '?'} to ${l.to ?? '?'}`, l.dueBy && `by ${day(l.dueBy)}`, `starts about ${num(l.awayKm)} km away`, `about ${num(l.savedKm)} km less empty driving`].filter(Boolean).join(' · ')}</span></span>
            <Small onClick={() => setAsking(l)}>Take it along</Small>
          </li>
        ))}
      </ul>
      <Confirm open={!!asking} onClose={() => setAsking(null)} onConfirm={give} busy={busy} title={`Give ${asking?.number} to the same driver and vehicle?`} confirmLabel="Yes, take it along">
        It can leave once the first delivery is done. Send the driver its link then.
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </div>
  );
}
