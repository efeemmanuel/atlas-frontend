/** Ask Atlas. The API works out every figure; the AI only words the answer, and the tables behind it always come along. */
import type { ConsentWords } from '@/components/consent/consent-box';
import { useSession } from '@/lib/session';

export interface Found { name: string; title: string; period?: string; headers: string[]; rows: string[][]; note?: string; href?: string }
export interface Answer { id: string; chatId: string; question: string; answer: string | null; note: string | null; found: Found[]; provider: string | null; helpful: boolean | null; createdAt: string }
export interface Start {
  /** The AI that is connected, by name. */
  ai: string | null;
  /** Atlas provides the AI, and nobody in the business has agreed yet to what goes to it. */
  consent: ConsentWords | null;
  /** AI questions this month; null = no limit. */
  left: { of: number; used: number } | null;
  /** How things stand, for owners: the same lines as the morning message. */
  brief: { text: string; href: string; act: boolean }[];
  ready: { key: string; text: string }[];
}

export function useAssistantRights() {
  const s = useSession();
  const on = s.branding.switches.askAtlas;
  return { ask: on && s.can('ai.ask'), connect: s.can('integrations.manage') && s.can('settings.view'), agree: on && s.can('integrations.manage') };
}

/** Examples for the dashboard, with what somebody must be allowed to see for them (the same as in the API). */
const EXAMPLES = [
  { key: 'day', text: 'How is today going?', needs: ['shipments.view'] },
  { key: 'cash', text: 'Who still has cash?', needs: ['fleet.view', 'cash.view', 'private.prices'] },
  { key: 'late', text: 'What is late right now?', needs: ['shipments.view'] },
];
export const examplesFor = (can: (permission: string) => boolean) => EXAMPLES.filter((e) => e.needs.every(can));

/** What people ask first on a screen; the longest address wins. The rest follows after it. */
const FIRST_ON: [path: string, keys: string[]][] = [
  ['/today/cash', ['cash', 'pay']], ['/today/close', ['cash', 'pay']], ['/today/pay', ['pay', 'riders']], ['/today', ['no_rider', 'late', 'failed']],
  ['/command-center', ['late', 'no_rider']], ['/shipments', ['late', 'failed']], ['/routes', ['no_rider', 'late']], ['/drivers', ['riders', 'cash']], ['/vehicles', ['riders', 'late']],
  ['/customers', ['clients', 'owed']], ['/invoices', ['owed', 'pay']], ['/reports', ['made', 'riders']], ['/dashboard', ['day', 'made']],
];
export function readyFor(path: string, ready: Start['ready']) {
  const first = FIRST_ON.filter(([p]) => path === p || path.startsWith(`${p}/`)).sort((a, b) => b[0].length - a[0].length)[0]?.[1] ?? [];
  return [...first.flatMap((k) => ready.filter((r) => r.key === k)), ...ready.filter((r) => !first.includes(r.key))];
}
