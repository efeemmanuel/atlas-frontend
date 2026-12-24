/** What the recipes API returns, as far as the screens use it. */
export type RecipeStatus = 'waiting' | 'active' | 'refused' | 'taken_back' | 'retired';
export interface RecipeRow { id: string; productId: string; product: string; sku: string; unitCode: string; version: number; status: RecipeStatus; makes: number; allowance: number; materials: number; by: string | null; createdAt: string }
export interface RecipeLine { productId: string; name: string; sku: string; unitCode: string; quantity: number; waste: number }
interface Mix { id: string; version: number; makes: number; allowance: number; lines: RecipeLine[] }
export interface Recipe extends Mix {
  productId: string; product: string; sku: string; unitCode: string; status: RecipeStatus; note: string | null; by: string | null; createdAt: string;
  decidedBy: string | null; decidedAt: string | null; decisionNote: string | null; retiredBy: string | null; retiredAt: string | null;
  /** The one in use, while this one waits. */
  current: Mix | null;
  versions: { id: string; version: number; status: RecipeStatus; createdAt: string }[];
  canDecide: boolean; canTakeBack: boolean; waitingFor: string[];
}
/** What making a quantity needs. No recipe: nothing is taken out of stock. */
export interface Needs {
  recipe: { id: string; version: number; makes: number; allowance: number } | null;
  lines: { productId: string; name: string; unitCode: string; expected: number; available: number | null }[];
  canMake: number | null;
}
export const RECIPE_WORDS: Record<RecipeStatus, string> = { waiting: 'Waiting for approval', active: 'In use', refused: 'Refused', taken_back: 'Taken back', retired: 'No longer used' };
export const RECIPE_TONES: Record<RecipeStatus, 'warn' | 'ok' | 'bad' | 'neutral'> = { waiting: 'warn', active: 'ok', refused: 'bad', taken_back: 'neutral', retired: 'neutral' };
export const toMix = (p: { id: string; name: string; sku: string; unitCode: string }) => ({ id: p.id, label: p.name, note: `${p.sku} · ${p.unitCode}`, unitCode: p.unitCode });
