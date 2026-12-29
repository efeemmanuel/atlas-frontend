/** The three people of a delivery side by side: whose goods, who gets them, who carries them. Each name opens its page, each number calls. */
'use client';
import { MessageCircle, Phone } from 'lucide-react';
import { ReactNode } from 'react';
import { LinkButton, Panel } from '@/components/ui';
import { isHidden } from '@/lib/format';
import { useSay } from '@/lib/session';

export interface Person { name: ReactNode; /** For the buttons. */ called: string; phone?: string | null; note?: ReactNode }

function One({ role, person: p, none }: { role: string; person: Person | null; none: string }) {
  const phone = p?.phone && !isHidden(p.phone) ? p.phone : null;
  return (
    <li className="flex items-start justify-between gap-3 p-4 max-sm:border-b max-sm:border-line max-sm:last:border-0 sm:border-l sm:border-line sm:first:border-0">
      <div className="min-w-0 text-sm">
        <p className="text-[13px] text-muted">{role}</p>
        {p ? <p className="mt-0.5 break-words font-medium text-fg">{p.name}</p> : <p className="mt-0.5 text-muted">{none}</p>}
        {p?.phone && <p className="text-muted">{p.phone}</p>}
        {p?.note && <div className="text-xs text-muted">{p.note}</div>}
      </div>
      {phone && (
        <span className="flex shrink-0 gap-1">
          <LinkButton size="icon" href={`tel:${phone}`} aria-label={`Call ${p!.called}`} icon={<Phone className="h-4 w-4" />} />
          <LinkButton size="icon" href={`https://wa.me/${phone.replace(/\D/g, '')}`} target="_blank" rel="noopener" aria-label={`WhatsApp ${p!.called}`} icon={<MessageCircle className="h-4 w-4" />} />
        </span>
      )}
    </li>
  );
}

export function People({ client, receiver, rider }: { /** Undefined: this person may not see clients. */ client?: Person | null; receiver: Person | null; rider: Person | null }) {
  const say = useSay();
  return (
    <Panel pad={false}>
      <ul className={`grid ${client === undefined ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
        {client !== undefined && <One role="Client" person={client} none="No saved client" />}
        <One role={say('Receiver')} person={receiver} none="No name" />
        <One role="Rider" person={rider} none="Nobody yet" />
      </ul>
    </Panel>
  );
}
