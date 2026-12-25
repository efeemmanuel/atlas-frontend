/** What the integration screens share: the shapes the API sends, and the words for each kind of service. */
import type { ConsentWords } from '@/components/consent/consent-box';
import { Bot, HardDrive, LucideIcon, Mail, MessageCircle, MessageSquare } from 'lucide-react';

export type Kind = 'email' | 'sms' | 'whatsapp' | 'storage' | 'ai';

export interface Connection {
  id: string;
  live: boolean;
  settings: Record<string, string>;
  secretHint: Record<string, string>;
  lastTestedAt: string | null;
  lastTestOk: boolean | null;
  updatedAt: string;
}

export interface Service {
  key: string;
  kind: Kind;
  label: string;
  settings: string[];
  optionalSettings?: string[];
  secrets: string[];
  example?: Record<string, string>;
  /** Its key can be checked without sending anything. */
  canCheck: boolean;
  connection: Connection | null;
  /** Atlas's own account does this job while the business has none in use. */
  atlasDefault: boolean;
}

export interface FullService extends Service {
  checks: { id: string; ok: boolean; source: 'check' | 'test' | 'use'; detail: string; createdAt: string }[];
  /** An AI: what somebody has to agree to before a key is saved. */
  consent?: ConsentWords | null;
  changes: { id: string; action: string; at: string; by: string | null; keys: string[] | null }[];
}

export const KINDS: Record<Kind, { title: string; icon: LucideIcon; usedFor: string }> = {
  ai: { title: 'AI', icon: Bot, usedFor: 'AI orders and AI paperwork' },
  email: { title: 'Email', icon: Mail, usedFor: 'invitations, password resets and delivery updates' },
  sms: { title: 'SMS', icon: MessageSquare, usedFor: 'delivery codes and updates for customers' },
  whatsapp: { title: 'WhatsApp', icon: MessageCircle, usedFor: 'delivery updates for customers' },
  storage: { title: 'File storage', icon: HardDrive, usedFor: 'photos, logos and documents' },
};

export const FIELDS: Record<string, string> = { fromEmail: 'Send from (email)', fromName: 'Sender name', token: 'Token', apiKey: 'API key', apiSecret: 'API secret', senderId: 'Sender ID', username: 'Username', cloudName: 'Cloud name', folder: 'Folder', model: 'Model', phoneNumberId: 'Phone number ID', templateName: 'Template name', templateLanguage: 'Template language', accessToken: 'Access token' };

/** The message a business gets approved by Meta. The API fills {{1}} to {{5}} in this order. */
export const WHATSAPP_TEMPLATE = 'Hello {{1}}. News about your delivery {{2}} from {{3}}: {{4}} Follow it here: {{5}} Thank you.';

/** The permission that lets someone change this kind of service. */
export const permissionFor = (kind: Kind) => (kind === 'ai' ? 'integrations.ai' : 'integrations.manage');

const CHANGED = 'atlas:integrations';
/** Call after a service changes, so the AI button in the top bar follows at once. */
export const integrationsChanged = () => window.dispatchEvent(new Event(CHANGED));
export function onIntegrationsChanged(f: () => void) {
  window.addEventListener(CHANGED, f);
  return () => window.removeEventListener(CHANGED, f);
}
