/** The office reads a message with the AI when there is one; otherwise, or when it doesn't answer, Atlas reads it by its own rules. */
import type { Tools } from '@/components/assistant/tools';
import { api } from '@/lib/api';
import { readList } from '@/lib/read-list';
import type { Row } from './rows-editor';

interface ReadOrder { name: string; phone: string; address: string; item: string; quantity: string; collect: string; note: string; check: Row['check'] }
export interface ReadAnswer { by: string | null; why: string | null; deliveries: ReadOrder[]; client: { id: string; label: string } | null; clientSaid: string | null; pickup: string | null; deliverOn: string | null }
/** The API reads this many letters at once. */
const MOST = 8000;

export const canRead = (t: Tools | undefined) => !!t?.orders.by && !t.orders.consent;

export async function readMessage(text: string, tools: Tools | undefined): Promise<{ rows: Partial<Row>[]; said: string; answer: ReadAnswer | null }> {
  const own = (why: string) => ({ rows: readList(text) as Partial<Row>[], said: why && `${why} Atlas read it by its own rules.`, answer: null });
  if (!canRead(tools)) return own('');
  if (text.length > MOST) return own('This is too long for the AI.');
  try {
    const answer = await api<ReadAnswer>('/assistant/read', { method: 'POST', body: { text } });
    return answer.deliveries.length ? { rows: answer.deliveries, said: answer.why ?? '', answer } : own(answer.why ?? '');
  } catch (e) {
    return own((e as Error).message);
  }
}
