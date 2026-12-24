/** What the support API sends, and its words seen from each side. */
export const KINDS = { problem: 'Something is not working', question: 'A question', feature: 'A new feature', billing: 'Plan or billing' } as const;
export type Kind = keyof typeof KINDS;
export type Status = 'open' | 'answered' | 'solved';
export type Side = 'business' | 'atlas';

export interface SupportRow {
  id: string; number: string; subject: string; kind: Kind; urgent: boolean; status: Status; startedBy: Side; lastSide: Side;
  lastMessageAt: string; createdAt: string; createdBy: string; createdByName: string | null; unread?: boolean; tenantId?: string; tenant?: string;
}
export interface SupportFull extends SupportRow {
  tenantId: string; tenant: string; createdByEmail: string | null; createdByPhone: string | null;
  messages: { id: string; side: Side; authorId: string; author: string | null; body: string; createdAt: string }[];
}

/** 'open' waits for Atlas, 'answered' for the business. */
export const STATUS: Record<Side, Record<Status, { label: string; tone: 'warn' | 'info' | 'ok' }>> = {
  business: { open: { label: 'Waiting for Atlas', tone: 'info' }, answered: { label: 'Atlas replied', tone: 'warn' }, solved: { label: 'Solved', tone: 'ok' } },
  atlas: { open: { label: 'Needs a reply', tone: 'warn' }, answered: { label: 'Waiting for them', tone: 'info' }, solved: { label: 'Solved', tone: 'ok' } },
};
