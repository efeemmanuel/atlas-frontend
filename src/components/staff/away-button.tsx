/** In the top bar: whether you are in or out of office, who takes over, and for whom you do. */
'use client';
import { CalendarDays, CircleUserRound, DoorClosed, DoorOpen, Undo2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Confirm, Menu, MenuItem, Notice, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { useSave } from '@/lib/records';
import { LeaveForm } from './leave-form';
import { OutForm } from './out-form';
import { Now } from './types';
import { staffChanged, useNow, useWorkplace } from './workplace';

export function AwayButton() {
  const w = useWorkplace();
  const router = useRouter();
  const now = useNow();
  const [open, setOpen] = useState<'out' | 'leave' | 'back' | null>(null);
  if (!now?.staff) return null;
  const { out, covering } = now;
  const I = out ? DoorClosed : DoorOpen;
  return (
    <>
      <Menu
        trigger={() => (
          <button className="flex h-9 items-center gap-2 whitespace-nowrap rounded-ctl border border-edge px-2.5 max-sm:border-0 max-sm:px-2 text-xs font-medium text-fg hover:bg-surface-2" aria-label={out ? 'Out of office' : covering.length ? `In the office, covering for ${covering.length}` : 'In the office'}>
            <span className="relative">
              <I aria-hidden className="h-4 w-4" />
              <span aria-hidden className={`absolute -right-1 -top-1 h-2 w-2 rounded-full ${out ? 'bg-warn' : covering.length ? 'bg-info' : 'bg-ok'}`} />
            </span>
            <span className="hidden xl:inline">{out ? 'Out of office' : covering.length ? `Covering for ${covering.length}` : 'In office'}</span>
          </button>
        )}
      >
        <div className="max-w-72 px-3 py-2">
          <p className="text-sm font-medium text-fg">{out ? (out.onLeave ? 'You are on leave' : 'You are out of office') : 'You are in the office'}</p>
          {out && <p className="text-xs text-muted">{out.endsOn ? `Until ${day(out.endsOn)}` : 'Until you say you are back'}{out.relief ? `. ${out.relief.name} takes over.` : ''}</p>}
          {covering.map((c) => <p key={c.id} className="mt-1 text-xs text-muted">You take over for {c.name}{c.endsOn ? ` until ${day(c.endsOn)}` : ''}.</p>)}
        </div>
        <div className="my-1 h-px bg-line" />
        {out ? <MenuItem icon={<Undo2 />} onClick={() => setOpen('back')}>I&apos;m back</MenuItem> : <MenuItem icon={<DoorClosed />} onClick={() => setOpen('out')}>Go out of office</MenuItem>}
        <MenuItem icon={<CalendarDays />} onClick={() => setOpen('leave')}>Ask for leave</MenuItem>
        <MenuItem icon={<CircleUserRound />} onClick={() => router.push(`${w.home}/my-space`)}>My space</MenuItem>
      </Menu>
      {open === 'out' && <OutForm onClose={() => setOpen(null)} />}
      {open === 'leave' && <LeaveForm onClose={() => setOpen(null)} />}
      {open === 'back' && out && <BackDialog out={out} onClose={() => setOpen(null)} />}
    </>
  );
}

export function BackDialog({ out, onClose }: { out: NonNullable<Now['out']>; onClose: () => void }) {
  const w = useWorkplace();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const back = () =>
    run(async () => {
      const r = await api<{ tasksBack: number }>(`${w.api}/back`, { method: 'POST' });
      toast(r.tasksBack ? `Welcome back. ${r.tasksBack === 1 ? '1 task' : `${r.tasksBack} tasks`} came back to you.` : 'Welcome back.');
      staffChanged();
      onClose();
    });
  return (
    <Confirm open onClose={onClose} onConfirm={back} title="Are you back?" confirmLabel="I'm back" busy={busy}>
      <p>{out.onLeave ? 'Your leave ends today. The days you have not used go back to you.' : 'You are in the office again from now.'}{out.relief && out.passWork && !w.atlas ? ` Tasks ${out.relief.name} hasn't finished come back to you.` : ''}</p>
      {error && <div className="mt-3"><Notice>{error}</Notice></div>}
    </Confirm>
  );
}
