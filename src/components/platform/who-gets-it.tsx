/** Saving a change to a pack or plan that businesses already use: who gets it, everyone or only new ones? */
'use client';
import { useState } from 'react';
import { Button, Dialog, Notice, Skeleton } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { businesses, Tenant, useGet } from './types';

type Who = 'all' | 'new';

/** save() sends the change; when the API says businesses use it, `dialog` asks and sends it again with the answer. */
export function useWhoGetsIt(filter: string, name: string) {
  const [asking, setAsking] = useState<((who: Who) => Promise<unknown>) | null>(null);
  const [busy, setBusy] = useState<Who | true | null>(null);
  const [error, setError] = useState('');

  const save = async (send: (who?: Who) => Promise<unknown>, done: () => void, who?: Who) => {
    setBusy(who ?? true);
    setError('');
    try {
      await send(who);
      setAsking(null);
      done();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CHOOSE_WHO') setAsking(() => (w: Who) => save(send, done, w));
      else setError((e as Error).message);
    }
    setBusy(null);
  };
  return { save, busy: !!busy, error: asking ? '' : error, dialog: asking && <Ask filter={filter} name={name} busy={busy} error={error} onClose={() => !busy && setAsking(null)} onPick={asking} /> };
}

function Ask({ filter, name, busy, error, onClose, onPick }: { filter: string; name: string; busy: Who | true | null; error: string; onClose: () => void; onPick: (w: Who) => void }) {
  const { data } = useGet<{ data: Tenant[]; total: number }>(`/platform/tenants?${filter}&sort=name&limit=8`);
  return (
    <Dialog
      open
      onClose={onClose}
      title="Who gets this change?"
      footer={
        <>
          <Button variant="secondary" busy={busy === 'new'} disabled={!!busy} onClick={() => onPick('new')}>Only new businesses</Button>
          <Button busy={busy === 'all'} disabled={!!busy} onClick={() => onPick('all')}>Everyone</Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-fg">
        {error && <Notice>{error}</Notice>}
        {data ? (
          <>
            <p>{businesses(data.total)} already {data.total === 1 ? 'uses' : 'use'} {name}:</p>
            <ul className="flex flex-wrap gap-1.5">
              {data.data.map((t) => <li key={t.id} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium">{t.name}</li>)}
              {data.total > data.data.length && <li className="px-1 py-1 text-xs text-muted">and {data.total - data.data.length} more</li>}
            </ul>
          </>
        ) : <Skeleton className="h-12 w-full" />}
        <p className="text-muted">“Everyone” changes what they have straight away. “Only new businesses” leaves them exactly as they are. No data is deleted either way.</p>
      </div>
    </Dialog>
  );
}

/** Reorder, retire and delete, shared by packs and plans. */
export const catalogAction = (kind: 'packs' | 'plans') => ({
  order: (rows: { id: string }[]) => api(`/platform/${kind}/order`, { method: 'PUT', body: { ids: rows.map((r) => r.id) } }),
  status: (id: string, status: 'active' | 'retired') => api(`/platform/${kind}/${id}`, { method: 'PATCH', body: { status } }),
  remove: (id: string) => api(`/platform/${kind}/${id}`, { method: 'DELETE' }),
});
