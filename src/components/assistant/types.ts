/** Ask Atlas and early warnings. The API works out every figure; the AI only words the answer, and the tables behind it always come along. */
import { useSession } from '@/lib/session';

export interface Found { name: string; title: string; period?: string; headers: string[]; rows: string[][]; note?: string; href?: string }
export interface Answer { id: string; chatId: string; question: string; answer: string | null; note: string | null; found: Found[]; provider: string | null; helpful: boolean | null; createdAt: string }
export interface Start { ai: string | null; ready: { key: string; text: string }[] }
export interface Warning {
  id: string; tone: 'bad' | 'warn'; title: string; why: string; next: string; href: string; status: 'open' | 'handled' | 'gone'; firstSeenAt: string; closedAt: string | null; note: string | null; branch: string | null; handledBy: string | null;
}
export interface Warnings { data: Warning[]; counts: { open: number; bad: number; handled: number }; lookedAt: string | null }

export function useAssistantRights() {
  const s = useSession();
  const on = s.moduleOn('assistant');
  return { ask: on && s.can('ai.ask'), warnings: on && s.can('warnings.view'), close: on && s.can('warnings.manage'), connect: s.can('integrations.ai') && s.can('integrations.view') };
}

/** A question typed on another screen (the search, the dashboard): asked as soon as Ask Atlas opens. */
let waiting = '';
export const askNext = (question: string) => { waiting = question; };
export const takeQuestion = () => { const q = waiting; waiting = ''; return q; };
