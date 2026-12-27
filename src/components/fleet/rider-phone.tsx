/** Which phone a rider's page opens on, and the one that asks to be let in. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button, Notice, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, day } from '@/lib/format';
import { useSave } from '@/lib/records';

interface Phones { phone: { name: string; since: string } | null; ask: { id: string; name: string; at: string } | null }

/** `on`: this person may give riders their page. */
export function useRiderPhones(id: string, on: boolean) {
  const [phones, setPhones] = useState<Phones>();
  const load = useCallback(() => (on ? api<Phones>(`/rider-pages/${id}`).then(setPhones, () => null) : undefined), [id, on]);
  useEffect(() => { void load(); }, [load]);
  return { phones, setPhones, load };
}

export const PhoneLine = ({ phones }: { phones?: Phones }) => phones && <p className="mt-3 text-sm text-muted">{phones.phone ? `Opens on: ${phones.phone.name}, since ${day(phones.phone.since)}.` : 'Not opened on a phone yet.'}</p>;

export function PhoneAsks({ id, name, phones, onChanged, setPhones }: { id: string; name: string; phones?: Phones; setPhones: (p: Phones) => void; onChanged: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const x = phones?.ask;
  if (!x) return null;
  const say = (yes: boolean) => run(async () => {
    try {
      setPhones(await api<Phones>(`/rider-pages/${id}/phone`, { method: 'POST', body: { ask: x.id, yes } }));
      toast(yes ? 'Their page opens on the new phone now.' : 'That phone stays out.');
    } catch (e) {
      onChanged(); // another phone may have asked in between
      throw e;
    }
  });
  return (
    <Notice tone="warn" title={`${name} asks to use another phone`}>
      {x.name}, {ago(x.at)}. Not sure it is them? Call them first. {phones.phone && 'The phone they have now stops working.'}
      {error && <span className="mt-2 block text-bad">{error}</span>}
      <span className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" busy={busy} onClick={() => void say(true)}>Let it in</Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void say(false)}>No</Button>
      </span>
    </Notice>
  );
}
