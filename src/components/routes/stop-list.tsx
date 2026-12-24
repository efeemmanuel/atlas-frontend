/** The stops in order. Given `onMove`, they can be dragged, or moved with the arrows. */
'use client';
import { ArrowDown, ArrowUp, GripVertical, PackagePlus } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { span } from '@/components/command/data';
import { Badge, Button, TextLink } from '@/components/ui';
import { clock, day, num } from '@/lib/format';
import { distance, lookOf, numbered, Stop, StopDot, stopKey } from './types';

export function StopList({ stops, zone, onMove, links, right }: { stops: Stop[]; zone?: string; onMove?: (from: number, to: number) => void; links?: boolean; right?: (s: Stop) => ReactNode }) {
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  return (
    <ol className="relative">
      {numbered(stops).map((s, i, all) => (
        <li
          key={stopKey(s)}
          draggable={!!onMove}
          onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', s.number); setDragged(i); }}
          onDragEnd={() => { setDragged(null); setOver(null); }}
          onDragOver={(e) => { if (dragged !== null) { e.preventDefault(); setOver(i); } }}
          onDrop={(e) => { e.preventDefault(); if (dragged !== null && dragged !== i) onMove?.(dragged, i); setDragged(null); setOver(null); }}
          className={`relative flex gap-3 rounded-ctl pb-4 last:pb-0 ${over === i && dragged !== i ? 'bg-brand-soft ring-2 ring-brand' : ''} ${dragged === i ? 'opacity-50' : ''}`}
        >
          {i < all.length - 1 && <span aria-hidden className="absolute bottom-0 left-[13px] top-8 w-0.5 bg-line" />}
          <StopDot n={s.n} look={lookOf(s)} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
              <div className="min-w-0">
                <p className="text-sm font-medium text-fg">
                  {s.kind === 'pickup' && <PackagePlus aria-hidden className="mr-1.5 inline h-4 w-4 align-[-3px] text-muted" />}
                  {s.kind === 'pickup' ? `Pick up for ${s.receiver}` : s.receiver}
                </p>
                <p className="text-xs text-muted">{s.address ?? 'No address'}</p>
                <p className="mt-0.5 text-xs text-muted">{links ? <TextLink href={`/shipments/${s.shipmentId}`}>{s.number}</TextLink> : s.number}{s.kind === 'drop' && s.items.length > 0 && ` · ${s.items.map((x) => `${num(x.quantity)} ${x.unit ?? ''} ${x.name}`.replace(/\s+/g, ' ')).join(', ')}`}</p>
              </div>
              <div className="flex items-center gap-1 text-right text-xs text-muted">
                <span>
                  {right?.(s) ?? (s.arrivesAt ? <span className="block text-sm font-medium tabular-nums text-fg">{clock(s.arrivesAt, zone)}</span> : <Badge tone="warn">Not on the map</Badge>)}
                  {s.km !== null && s.minutes !== null && <span className="block tabular-nums">{s.km < 0.05 && i > 0 ? 'Same place' : `${distance(s.km)}, ${span(s.minutes)}`}</span>}
                </span>
                {onMove && (
                  <span className="flex items-center">
                    <Button size="icon" variant="ghost" aria-label={`Move ${s.number} earlier`} disabled={i === 0} icon={<ArrowUp className="h-4 w-4" />} onClick={() => onMove(i, i - 1)} />
                    <Button size="icon" variant="ghost" aria-label={`Move ${s.number} later`} disabled={i === all.length - 1} icon={<ArrowDown className="h-4 w-4" />} onClick={() => onMove(i, i + 1)} />
                    <GripVertical aria-hidden className="hidden h-4 w-4 cursor-grab text-muted sm:block" />
                  </span>
                )}
              </div>
            </div>
            {s.dueBy && s.arrivesAt && s.kind === 'drop' && s.dueBy < s.arrivesAt.slice(0, 10) && !s.deliveredAt && <p className="mt-1 text-xs text-warn">Was promised for {day(s.dueBy)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
