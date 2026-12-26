/** Message templates: what the API sends, for a business (/templates) and for the Atlas team (/platform/templates). */
'use client';
import { useMaybePlatform } from '@/components/platform/session';
import { useMaybeSession } from '@/lib/session';

export type BlockType = 'logo' | 'heading' | 'text' | 'button' | 'picture' | 'line' | 'space';
export interface Block { type: BlockType; text?: string; link?: string; url?: string; align?: 'left' | 'center' | 'right'; small?: boolean; width?: number }
export interface Design { page: string; card: string; ink: string; /** null = the brand colour */ accent: string | null; font: string; blocks: Block[] }
export interface Field { key: string; label: string; type: 'text' | 'long' | 'html' | 'link'; must: boolean }
export interface Shown { subject: string; html: string }
export interface TemplateRow { id: string; kind: string; name: string; subject: string; inUse: boolean; blocks: boolean; updatedAt: string; updatedBy: string | null }
export interface Template extends TemplateRow { body: string; design: Design | null; preview: Shown }
export interface KindRow {
  key: string; by: 'business' | 'atlas'; channel: 'email' | 'sms'; area: string; name: string; when: string; to: string; templates: number;
  /** general: it comes from "Any notification". */
  inUse: { id: string; name: string; general: boolean } | null;
  /** The Atlas team changed the standard words. */
  standard: boolean;
  /** Why the business's settings stop it going out; null = it goes out. */
  off: string | null;
}
/** Whether emails and texts can go out at all. */
export interface Ready { email: boolean; sms: boolean }
export interface Kind extends Omit<KindRow, 'templates' | 'inUse' | 'standard'> { ready: Ready; templates: TemplateRow[]; fields: Field[]; start: { subject: string; design: Design | null; body: string }; preview: Shown }
export interface Preview extends Shown { body: string; removed: string[]; problems: string[] }
export type Audience = 'customers' | 'people' | 'businesses';
export interface Sent {
  id: string; name: string; subject: string; audience: Audience; everyone: boolean; chosen: number | null; status: 'waiting' | 'sending' | 'done' | 'cancelled'; sendAt: string; createdAt: string; createdBy: string | null; total: number; sent: number; failed: number;
}
export interface SentDetail extends Sent { people: { id: string; name: string; business: string; email: string; status: 'waiting' | 'sent' | 'failed'; problem: string | null }[]; preview: Shown }

/** Messages somebody writes and sends themselves. */
export const FREE = 'free';
export const FONTS = ['Arial', 'Verdana', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Courier New'];
export const AUDIENCES: Record<Audience, string> = { customers: 'Clients', people: 'Colleagues', businesses: 'Businesses' };
export const SENT_WORDS = { waiting: ['Waiting', 'info'], sending: ['Going out', 'warn'], done: ['Sent', 'ok'], cancelled: ['Cancelled', 'neutral'] } as const;

/** Which API and addresses these screens use here. */
export function useTemplates() {
  const platform = useMaybePlatform();
  const s = useMaybeSession();
  const atlas = !!platform;
  // The Atlas team has a permission of its own for each; in a business templates are part of its settings.
  const change = (key: string) => (platform ? platform.can(key) : !!s?.can('settings.manage'));
  const sees = !atlas && !!s?.can('settings.view');
  return {
    api: atlas ? '/platform/templates' : '/templates', home: atlas ? '/platform/templates' : '/templates', atlas, timezone: s?.branding.timezone ?? 'Africa/Lagos', manage: change('templates.manage'), send: change('templates.send'),
    upload: !atlas, integrations: sees, settings: sees,
  };
}
