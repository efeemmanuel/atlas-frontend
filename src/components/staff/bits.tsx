/** Small pieces the staff screens share. */
'use client';
import Link from 'next/link';
import { Avatar, Badge, Meter, Notice, SearchSelect, type Option } from '@/components/ui';
import { day } from '@/lib/format';
import { Away, Balance, LeaveStatus, Report, Then } from './types';
import { useWorkplace } from './workplace';

export const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);
export const span = (from: string, to: string | null) => (!to ? `from ${day(from)}` : from === to ? day(from) : `${day(from)} to ${day(to)}`);
const TONES = { waiting: 'warn', approved: 'ok', declined: 'bad', cancelled: 'neutral' } as const;
const WORDS: Record<LeaveStatus, string> = { waiting: 'Waiting', approved: 'Approved', declined: 'Not approved', cancelled: 'Called off' };
export const LeaveBadge = ({ status }: { status: LeaveStatus }) => <Badge tone={TONES[status]}>{WORDS[status]}</Badge>;
export const AwayBadge = ({ away }: { away: Away | null }) => (away ? <Badge tone="warn">{away.until ? `Away until ${day(away.until)}` : 'Away'}</Badge> : <Badge tone="ok">In</Badge>);

/** Who, with their job under it. */
export function Who({ name, note }: { name: string; note?: string | null }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={name} />
      <span className="min-w-0"><span className="block truncate font-medium text-fg">{name}</span>{note && <span className="block truncate text-xs text-muted">{note}</span>}</span>
    </span>
  );
}

/** A drop-down over the people who work here. */
export function PersonSelect({ label, value, onChange, none, help, me, required }: { label: string; value: Option | null; onChange: (o: Option | null) => void; none?: string; help?: string; /** Yourself too. */ me?: boolean; required?: boolean }) {
  const w = useWorkplace();
  return (
    <SearchSelect
      label={label} none={none} help={help} required={required} placeholder="Search names" value={value} onChange={onChange}
      url={(q) => `${w.api}/colleagues?q=${q}${me ? '&me=true' : ''}`}
      toOption={(p: { id: string; name: string; jobTitle: string | null; away: Away | null }) => ({ id: p.id, label: p.name, note: [p.jobTitle, p.away && (p.away.until ? `away until ${day(p.away.until)}` : 'away')].filter(Boolean).join(' · ') || undefined })}
    />
  );
}

/** Days left of each kind of leave. */
export function Balances({ items }: { items: Balance[] }) {
  if (!items.length) return <p className="text-sm text-muted">No kinds of leave have been set up yet.</p>;
  return (
    <ul className="space-y-4">
      {items.map((b) => (
        <li key={b.typeId}>
          {b.allowance === null ? (
            <p className="flex justify-between gap-3 text-sm"><span className="text-fg">{b.name}</span><span className="text-muted">{b.used ? `${days(b.used)} taken` : 'No limit'}</span></p>
          ) : (
            <Meter label={b.name} value={b.used + b.waiting} of={b.allowance} text={`${days(Math.max(0, b.left ?? 0))} left of ${b.allowance}`} />
          )}
          {b.waiting > 0 && <p className="mt-1 text-xs text-muted">{days(b.waiting)} waiting for an answer</p>}
        </li>
      ))}
    </ul>
  );
}

/** The people directly under someone. */
export function Reports({ items }: { items: Report[] }) {
  const w = useWorkplace();
  return (
    <ul className="-mx-2">
      {items.map((r) => (
        <li key={r.id}>
          <Link href={`${w.home}/staff/people/${r.id}`} className="flex items-center justify-between gap-3 rounded-ctl px-2 py-2 outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand">
            <Who name={r.name} note={[r.jobTitle, r.under ? `${r.under} under them` : ''].filter(Boolean).join(' · ')} />
            <AwayBadge away={r.away} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AlsoAway({ items, title }: { items: Then[]; title: string }) {
  if (!items.length) return null;
  return <Notice tone="warn" title={title}>{items.map((o) => `${o.name} (${span(o.startsOn, o.endsOn)})`).join(', ')}</Notice>;
}
