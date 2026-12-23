/** Small parts shared by the AI order and paperwork pages. */
'use client';
import { useState } from 'react';
import { Badge, Button, Confirm, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CaptureStatus, Reading, STATUS_LABELS } from './types';

export const CaptureBadge = ({ status }: { status: CaptureStatus }) => <Badge status={status}>{STATUS_LABELS[status]}</Badge>;

/** What was read, what looks doubtful, and likely records to choose with one click. */
export function ReadHint({ reading: r, chosen, onPick }: { reading?: Reading; chosen?: boolean; onPick?: (id: string, label: string) => void }) {
  if (!r?.text && !r?.warnings.length) return null;
  return (
    <div className="space-y-1.5 text-xs">
      {r.text && <p className="text-muted">Read as: <span className="text-fg">“{r.text}”</span></p>}
      {r.warnings.filter((w) => !chosen || !w.startsWith('Not sure')).map((w) => <p key={w} className="text-warn">{w}</p>)}
      {!chosen && onPick && !!r.suggestions.length && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted">Did you mean</span>
          {r.suggestions.map((x) => <Button key={x.id} size="sm" variant="secondary" onClick={() => onPick(x.id, x.label)}>{x.label}</Button>)}
        </div>
      )}
    </div>
  );
}

/** The picture or PDF that was read, for people who may open files. */
export function SourceLink({ fileId, label }: { fileId: string | null; label: string }) {
  const s = useSession();
  const files = useRecords<{ id: string; url: string }>('/files', s.can('files.upload') ? [fileId] : []);
  const url = fileId && files[fileId]?.url;
  return url ? <TextLink href={url}>{label}</TextLink> : null;
}

export function DiscardButton({ path, onDone }: { path: string; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [asking, setAsking] = useState(false);
  const discard = () =>
    run(async () => {
      await api(`${path}/discard`, { method: 'POST' });
      toast('Discarded.');
      setAsking(false);
      onDone();
    });
  return (
    <>
      <Button variant="ghost" onClick={() => setAsking(true)}>Discard</Button>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={discard} busy={busy} title="Discard this reading?" confirmLabel="Discard" danger>
        {error || "Nothing is created from it. It stays in the list as discarded, and can't be opened for saving again."}
      </Confirm>
    </>
  );
}
