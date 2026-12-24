/** The actions on one pack or plan card, and the question before deleting. */
'use client';
import { Archive, ArchiveRestore, ArrowLeft, ArrowRight, Copy, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Confirm, Menu, MenuItem, Notice, useToast } from '@/components/ui';
import { catalogAction } from './who-gets-it';

interface Row { id: string; name: string; status: 'active' | 'retired'; tenants: number }

export function CatalogMenu({ kind, row, shown, rows, onRows, reload }: { kind: 'packs' | 'plans'; row: Row; /** The ones on screen, between which it moves. */ shown: Row[]; rows: Row[]; onRows: (rows: any[]) => void; reload: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const act = catalogAction(kind);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const at = shown.findIndex((r) => r.id === row.id);

  /** Moving past the neighbour on screen, whatever retired ones lie between. */
  const move = (by: -1 | 1) => {
    const other = shown[at + by].id;
    const next = rows.filter((r) => r.id !== row.id);
    next.splice(next.findIndex((r) => r.id === other) + (by === 1 ? 1 : 0), 0, row);
    act.order(next).then(onRows, (e) => toast(e.message, 'bad'));
  };
  const retire = () => act.status(row.id, row.status === 'active' ? 'retired' : 'active').then(() => { toast(row.status === 'active' ? `${row.name} retired. Businesses that have it keep it.` : `${row.name} can be chosen again.`); reload(); }, (e) => toast(e.message, 'bad'));
  const remove = async () => {
    setBusy(true);
    try {
      await act.remove(row.id);
      toast(`${row.name} deleted.`);
      setDeleting(false);
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <>
      <Menu trigger={() => <button className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-fg shadow-sm outline-none backdrop-blur hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-fg" aria-label={`Actions for ${row.name}`}><MoreVertical className="h-4 w-4" /></button>}>
        <MenuItem icon={<Pencil />} onClick={() => router.push(`/platform/${kind}/${row.id}`)}>Edit</MenuItem>
        <MenuItem icon={<Copy />} onClick={() => router.push(`/platform/${kind}/new?copy=${row.id}`)}>Copy</MenuItem>
        {at > 0 && <MenuItem icon={<ArrowLeft />} onClick={() => move(-1)}>Move earlier</MenuItem>}
        {at < shown.length - 1 && <MenuItem icon={<ArrowRight />} onClick={() => move(1)}>Move later</MenuItem>}
        <MenuItem icon={row.status === 'active' ? <Archive /> : <ArchiveRestore />} onClick={retire}>{row.status === 'active' ? 'Retire' : 'Bring back'}</MenuItem>
        {!row.tenants && <MenuItem icon={<Trash2 />} danger onClick={() => { setError(''); setDeleting(true); }}>Delete</MenuItem>}
      </Menu>
      <Confirm open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} title={`Delete ${row.name}?`} confirmLabel="Delete" danger busy={busy}>
        <p>No business uses it. This can&apos;t be undone.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}
