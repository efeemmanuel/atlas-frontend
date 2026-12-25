/** The papers of a load as the API returns them. A null number: hidden from whoever still counts, or not for this person. */
import type { Address } from '@/components/shipments/types';

export const KINDS = { town: 'Town', checkpoint: 'Checkpoint', weighbridge: 'Weighbridge', toll: 'Toll gate', border: 'Border' };
export type Kind = keyof typeof KINDS;
export interface Paper { name: string; onBoard: boolean; number: string | null }
export interface Point { id: string; name: string; kind: Kind; latitude: number | null; longitude: number | null; passedAt: string | null; passedHow: 'driver' | 'office' | 'phone' | null; passedBy: string | null; note: string | null }
export interface CountedLine { lineId: string; quantity: number }
export type At = 'loading' | 'unloading';
export interface Counts { state: 'none' | 'one' | 'differ' | 'agreed'; people: { name: string | null; driver: boolean; mine: boolean; at: string; note: string | null; lines: CountedLine[] | null }[] }
export interface Item { lineId: string; name: string; unit: string | null; /** Once delivered: what the receiver confirmed. */ received: number | null }
export interface Load {
  waybill: { number: string; at: string; weightKg: number | null; declaredValue: number | null; note: string | null; crossesBorder: boolean; papers: Paper[] } | null;
  borderPapers: string[];
  checkpoints: Point[];
  /** The way the last load to the same town took. */
  before: { number: string; points: Pick<Point, 'name' | 'kind' | 'latitude' | 'longitude'>[] } | null;
  counting: { items: Item[]; loading: Counts; unloading: Counts } | null;
  you: { edit: boolean; pass: boolean; value: boolean; count: At | null };
}
export interface DriverLoad {
  paper: boolean;
  checkpoints: Pick<Point, 'id' | 'name' | 'kind' | 'passedAt' | 'note'>[];
  count: { at: At; state: 'open' | 'done' | 'differ' | 'agreed'; lines: Item[] } | null;
}
export interface PaperData {
  number: string; shipment: string; at: string; currency: string; timezone: string;
  business: { name: string; logoUrl: string | null; address: Address | null; phone: string | null; email: string | null };
  from: { name: string | null; address: Address | null }; to: { name: string | null; address: Address | null };
  sender: string | null; receiver: string | null; driver: string | null; plate: string | null; vehicleType: string | null;
  lines: { id: string; name: string; unit: string | null; quantity: number }[];
  weightKg: number | null; declaredValue: number | null; note: string | null; papers: { name: string; number: string | null }[];
}
