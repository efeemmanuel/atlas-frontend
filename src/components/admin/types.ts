/** What the employees, roles and settings API returns, as far as the screens use it. */
import type { FeeFrom } from '@/components/cash/types';
export interface Employee {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: 'active' | 'invited' | 'deactivated';
  isOwner: boolean;
  lastLoginAt: string | null;
  mustChangePassword: boolean;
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
/** Theft protection. */
export interface ProtectionRules { fixedPrices: boolean; codeToCustomer: boolean }
/** The trip: what is checked before leaving, waiting, fuel, the way back; and the owners' evening summary. */
export interface TripRules {
  safetyCheck: boolean; safetyItems: { name: string; must: boolean }[]; sealTrucks: boolean; countTwice: boolean; borderPapers: string[]; freeWaitMinutes: number; waitPrice: number; fuelExtraPercent: number; returnKm: number;
  feeFrom: FeeFrom;
  eveningSummary: boolean; eveningAt: number;
}
export interface Organisation {
  tradingName: string;
  legalName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: { line1?: string | null; city?: string | null; state?: string | null };
  country: string;
  currency: string;
  timezone: string;
  settings: { proofOfDeliveryRequired: boolean; proofMethod: 'code' | 'signature' | 'both'; deliveryLinkHours: number; lostSignalHours: number; stopMinutes: number; offRouteKm: number; askDriverMinutes: number; tellArrivals: boolean; deliveriesUntil: number; customerUpdates: boolean; customerUpdatesBy: ('email' | 'sms' | 'whatsapp')[]; customerUpdatesWhen: string[]; customerUpdatesEvery: number } & ApprovalRules & ProtectionRules & TripRules;
}
