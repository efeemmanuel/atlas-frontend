/** Reports of damage, losses and finds as the API sends them, and the words for them. */
export type LossStatus = 'to_confirm' | 'to_approve' | 'approved' | 'rejected' | 'cancelled';
export type LossType = 'damage' | 'loss' | 'found' | 'count';
export const LOSS_WORDS: Record<LossStatus, string> = { to_confirm: 'Second person to look', to_approve: 'Waiting for approval', approved: 'Approved', rejected: 'Refused', cancelled: 'Taken back' };
export const LOSS_TONES = { to_confirm: 'warn', to_approve: 'warn', approved: 'ok', rejected: 'bad', cancelled: 'neutral' } as const;
export const LOSS_TYPES: Record<LossType, string> = { damage: 'Damage', loss: 'Loss', found: 'Found', count: 'Count' };

export interface LossRow {
  id: string; number: string; type: LossType; status: LossStatus; branchId: string; location: string; reason: string; createdAt: string; decidedAt: string | null;
  witnessAgrees: boolean | null; reportedBy: string | null; decidedBy: string | null; goods: { product: string; unit: string; change: number }[]; photos: number;
}
export interface LossSummary { open: number; approved: number; rejected: number; doubted: number; mine: number }
export interface Loss {
  id: string; number: string; type: LossType; status: LossStatus; branchId: string; location: { id: string; name: string }; reason: string; note: string | null; createdAt: string;
  needsWitness: boolean; needsOutside: boolean; /** Nobody else at the branch could have confirmed it. */ nobodyToConfirm: boolean;
  reportedBy: string | null; witness: string | null; witnessAgrees: boolean | null; witnessNote: string | null; witnessedAt: string | null; decidedBy: string | null; decidedAt: string | null; decisionNote: string | null;
  adjustment: { id: string; number: string } | null;
  lines: { id: string; productId: string; product: string; sku: string; unit: string; batch: string | null; counted: number | null; change: number }[];
  photos: string[]; waitingFor: string[];
  /** What this person can do now. The API decides. */
  you: { confirm: boolean; decide: boolean; cancel: boolean; alone: boolean };
}
