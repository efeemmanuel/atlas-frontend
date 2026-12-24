/** What the handovers API returns, as far as the screens use it. Other people's figures arrive only once the counts agree. */
import { CreateProduction } from '@/components/production/types';

export const STAGES = {
  production: 'Production',
  transfer_dispatch: 'Transfer leaving',
  transfer_receive: 'Transfer arriving',
  shipment_loading: 'Shipment loading',
};
export type Stage = keyof typeof STAGES;
export const STATUSES = ['awaiting_check', 'recount', 'confirmed', 'cancelled'] as const;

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
  mismatchedLines: number[];
  createdAt: string;
  confirmedAt: string | null;
  cancelReason: string | null;
}
export interface CountedLine { key: string; quantity: number; reason?: string | null }
export interface FullHandover extends Handover {
  counts: { round: number; role: 'maker' | 'checker'; userId: string; countedAt: string; lines?: CountedLine[] }[];
}
