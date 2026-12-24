/** An email as it arrives, in a frame of its own where nothing can run; an SMS as a bubble. */
'use client';
import { Monitor, Smartphone } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { Segmented } from '@/components/ui';
import type { Shown } from './types';

export function MessagePreview({ channel, shown, note }: { channel: 'email' | 'sms'; shown: Shown | undefined; note?: ReactNode }) {
  const [width, setWidth] = useState<'desktop' | 'phone'>('desktop');
  if (channel === 'sms') return <Sms text={shown?.html ?? ''} note={note} />;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">Subject</p>
          <p className="truncate text-sm font-semibold text-fg">{shown?.subject || ' '}</p>
        </div>
        <Segmented label="Screen" value={width} onChange={setWidth} items={[{ value: 'desktop', label: <Monitor className="h-4 w-4" />, title: 'On a computer' }, { value: 'phone', label: <Smartphone className="h-4 w-4" />, title: 'On a phone' }]} />
      </div>
      <div className="overflow-hidden rounded-ctl border border-line bg-surface-2">
        <iframe aria-label="The email" sandbox="" srcDoc={`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="margin:0;background:#fff">${shown?.html ?? ''}`} className="mx-auto block h-[560px] w-full bg-white transition-[max-width]" style={{ maxWidth: width === 'phone' ? 375 : undefined }} />
      </div>
      {note && <div className="mt-2 text-xs text-muted">{note}</div>}
    </div>
  );
}

/** How many messages an SMS is paid as. */
function parts(text: string) {
  const plain = /^[\x20-\x7e\n£¥èéùìòÇØøÅåÆæßÉÄÖÑÜ§äöñüà¡¿€]*$/.test(text);
  const [one, more] = plain ? [160, 153] : [70, 67];
  return text.length <= one ? 1 : Math.ceil(text.length / more);
}
function Sms({ text, note }: { text: string; note?: ReactNode }) {
  const n = parts(text);
  return (
    <div>
      <p className="w-fit max-w-md whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm bg-surface-2 px-4 py-3 text-sm text-fg">{text || ' '}</p>
      <p className="mt-2 text-xs text-muted">{text.length} characters, paid as {n === 1 ? 'one SMS' : `${n} SMS`}.</p>
      {note && <div className="mt-2 text-xs text-muted">{note}</div>}
    </div>
  );
}
