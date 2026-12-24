/**
 * Going into a business as a platform admin, the bar that says which one, and the way out.
 * Each move loads the page afresh, so nothing of one business is left on the screen of another.
 */
'use client';
import { LogOut, ShieldCheck } from 'lucide-react';
import { SearchSelect, useToast } from '@/components/ui';
import { api } from '@/lib/api';

async function move(method: 'POST' | 'DELETE', id: string, to: string) {
  await api('/platform-session/business', { method, body: method === 'POST' ? { id } : undefined });
  localStorage.removeItem('atlas.branch'); // it belongs to the business left behind
  window.location.href = to;
}
export const enterBusiness = (id: string) => move('POST', id, '/home');
export const leaveBusiness = (id: string) => move('DELETE', id, `/platform/tenants/${id}`);

/** Every business, searchable; choosing one goes in. */
export function BusinessSwitcher({ current }: { current?: { id: string; name: string } }) {
  const toast = useToast();
  return (
    <SearchSelect
      label="Go into a business"
      hideLabel
      none={current ? undefined : 'Go into a business…'}
      placeholder="Search name or email"
      url={(q) => `/platform/tenants?sort=name&q=${q}`}
      toOption={(t) => ({ id: t.id, label: t.name, note: t.state === 'active' ? undefined : STATES[t.state as keyof typeof STATES] })}
      value={current ? { id: current.id, label: current.name } : null}
      onChange={(o) => o && o.id !== current?.id && enterBusiness(o.id).catch((e) => toast(e.message, 'bad'))}
    />
  );
}

export const STATES = { active: 'Active', quiet: 'Quiet', waiting: 'Waiting to join', suspended: 'Suspended' };

/** changes: their platform role lets them change things here, not only look. */
export function InsideBar({ id, name, changes }: { id: string; name: string; changes: boolean }) {
  const toast = useToast();
  return (
    <div role="region" aria-label="Platform admin" className="sticky top-0 z-40 flex h-11 items-center gap-3 bg-fg px-3 text-sm text-bg md:px-5">
      <ShieldCheck aria-hidden className="h-4 w-4 shrink-0" />
      <p className="min-w-0 flex-1 truncate"><span className="hidden sm:inline">You are in </span><b className="font-semibold">{name}</b><span className="hidden lg:inline"> {changes ? 'as a platform admin. What you do here is recorded under your name.' : 'to look around. Your role does not change anything here.'}</span></p>
      <div className="hidden w-60 text-fg sm:block [&_button[role=combobox]]:h-8"><BusinessSwitcher current={{ id, name }} /></div>
      <button type="button" onClick={() => leaveBusiness(id).catch((e) => toast(e.message, 'bad'))} className="flex h-8 shrink-0 items-center gap-1.5 rounded-ctl border border-bg/30 px-3 text-xs font-medium outline-none hover:bg-bg/15 focus-visible:ring-2 focus-visible:ring-bg">
        <LogOut aria-hidden className="h-3.5 w-3.5" /> Exit
      </button>
    </div>
  );
}
