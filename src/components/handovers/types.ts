/** What the handovers API returns, as far as the screens use it. Other people's figures arrive only once the counts agree. */
import { CreateProduction } from '@/components/production/types';

export const STAGES = {
  production: 'Production',
  transfer_dispatch: 'Transfer leaving',
  transfer_receive: 'Transfer arriving',
  shipment_loading: 'Shipment loading',
};
export type Stage = keyof typeof STAGES;
export const STATUSES = ['awaiting_check', 'recount', 'needs_supervisor', 'confirmed', 'cancelled'] as const;

export interface Handover {
  id: string;
  number: string;
  stage: Stage;
  sourceId: string | null;
  resultId: string | null;
  locationId: string | null;
  branchId: string;
  status: (typeof STATUSES)[number];
  round: number;
  lines: { key: string; lineNumber: number; productId: string | null; description?: string | null; agreed?: number }[];
  payload: Partial<CreateProduction> | null;
  makerId: string;
  checkerId: string | null;
  /** Atlas picked who checks. The one who counted first isn't told who (pickedId stays empty) until it is done. */
  picked: boolean;
  pickedId: string | null;
  makerName: string | null;
  supervisorId: string | null;
  supervisorNote: string | null;
  mismatchedLines: number[];
  createdAt: string;
  confirmedAt: string | null;
  cancelReason: string | null;
}
export interface CountedLine { key: string; quantity: number; reason?: string | null }
export type CountRole = 'maker' | 'checker' | 'supervisor';
export interface FullHandover extends Handover {
  counts: { round: number; role: CountRole; userId: string | null; countedAt: string; lines?: CountedLine[] }[];
  /** Everyone Atlas picked, and why it moved on. For whoever settles counts, and for everyone once it is done. */
  picks: { userId: string; at: string; why?: 'late' | 'asked' | null; note?: string | null; by?: string | null }[];
  /** Names of everyone above. */
  people: Record<string, string>;
  /** What this user can do now. `why`: the rule that keeps them from counting. */
  you: { count: CountRole | null; why: string | null; swap: boolean; cancel: boolean };
}
