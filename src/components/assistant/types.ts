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
  return { ask: on && s.can('ai.ask'), connect: s.can('integrations.manage') && s.can('integrations.view'), agree: on && s.can('integrations.manage') };
}

/** A question typed on another screen (the search, the dashboard): asked as soon as Ask Atlas opens, or at once when it is open already. */
let waiting = '';
let listening: (() => void) | null = null;
export const askNext = (question: string) => { waiting = question; listening?.(); };
export const takeQuestion = () => { const q = waiting; waiting = ''; return q; };
export const onQuestion = (hear: () => void) => { listening = hear; return () => { if (listening === hear) listening = null; }; };
