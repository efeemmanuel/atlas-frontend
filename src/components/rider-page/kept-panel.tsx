/** What was done without network and is still on this phone. */
'use client';
import { useState } from 'react';
import { Button, Confirm, Notice } from '@/components/ui';
import { clock } from '@/lib/format';
import type { Kept, useKept } from '@/lib/offline';

export function KeptPanel({ kept, again, drop }: ReturnType<typeof useKept>) {
  const [asking, setAsking] = useState<Kept>();
  const waiting = kept.filter((k) => !k.problem);
  return (
    <>
      {!!waiting.length && (
        <Notice tone="info" title={`${waiting.length} saved on this phone`}>
          {waiting.map((k) => <span key={k.id} className="block">{k.label}, {clock(new Date(k.at).toISOString())}</span>)}
          It is sent by itself when there is network. Don&apos;t clear your browser before that.
        </Notice>
      )}
      {kept.filter((k) => k.problem).map((k) => (
        <Notice key={k.id} title={`Not accepted. ${k.label}`}>
          {k.problem} Call the office.
          <span className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => void again(k)}>Send it again</Button>
            <Button size="sm" variant="ghost" onClick={() => setAsking(k)}>Remove</Button>
          </span>
        </Notice>
      ))}
      <Confirm open={!!asking} onClose={() => setAsking(undefined)} onConfirm={() => { void drop(asking!); setAsking(undefined); }} danger title="Remove it from this phone?" confirmLabel="Remove">
        Atlas never got it. Remove it only when the office has written it down.
      </Confirm>
    </>
  );
}
