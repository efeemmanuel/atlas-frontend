/** What the employees, roles and settings API returns, as far as the screens use it. */
import type { FeeFrom } from '@/components/cash/types';
import type { Switches } from '@/lib/session';
export interface Employee {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: 'active' | 'invited' | 'deactivated';
  isOwner: boolean;
  lastLoginAt: string | null;
  mustChangePassword: boolean;
  /** Since when they use an authenticator app. */
  appOnAt: string | null;
}
export interface Invitation {
  id: string;
  fullName: string;
  email: string;
  access: { roles?: string[]; branches?: string[] };
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expiresAt: string;
}
export interface Role {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  /** Joined permissions it had only a part of, until somebody chooses. */
  waiting?: { key: string; name: string; description: string; had: string[]; lacks: string[] }[];
  userCount: number;
}
/** A role given to someone, for every branch or only some. */
export interface Assignment {
  id: string;
  roleId: string;
  roleName: string | null;
  scopeType: 'tenant' | 'branches';
  branchIds: string[];
}
/** When a second person has to agree: the API follows the size of the team unless the business chose. */
export type TeamSize = 'one' | 'few' | 'many';
export type ApprovalLevel = 'none' | 'important' | 'all';
export type ApprovalChoice = 'auto' | ApprovalLevel;
export const TEAM_SIZES: { value: TeamSize; label: string }[] = [{ value: 'one', label: 'Only the owner' }, { value: 'few', label: '2 to 10 people' }, { value: 'many', label: 'More than 10 people' }];
export interface ApprovalRules { teamSize?: TeamSize | null; approvals?: ApprovalChoice; cashSecondCountFrom?: number }
export interface Organisation {
  /** When it was last saved: an edit form sends it back, and is refused if somebody saved since. */
  updatedAt?: string;
  tradingName: string;
  legalName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: { line1?: string | null; city?: string | null; state?: string | null };
  country: string;
  currency: string;
  timezone: string;
  settings: { delivers?: 'others' | 'own'; riderOnMap: boolean; proofOfDeliveryRequired: boolean; proofMethod: 'code' | 'signature' | 'both'; deliveryLinkHours: number; lostSignalHours: number; stopMinutes: number; offRouteKm: number; askDriverMinutes: number; tellArrivals: boolean; deliveriesUntil: number; tellReceivers: boolean; customerUpdates: boolean; customerUpdatesBy: ('email' | 'sms' | 'whatsapp')[]; customerUpdatesWhen: string[]; customerUpdatesEvery: number; feeFrom: FeeFrom; deliveryCode: boolean; riderPay: 'none' | 'fixed' | 'percent'; riderPayValue: number; morningMessage: boolean; morningAt: number; eveningSummary: boolean; eveningAt: number; photoAlways: boolean; codeForAll: boolean } & Switches & ApprovalRules;
}
