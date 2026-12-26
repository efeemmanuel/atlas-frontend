/**
 * Appearance: light or dark (each user) and the brand colour and logo (each business).
 * The last values are kept in localStorage so the next page paints right before anything loads.
 */
export type Mode = 'light' | 'dark' | 'system';

export const DEFAULT_BRAND = '#2b5ce6';
/** Colours offered first when choosing one. */
export const SWATCHES = ['#2b5ce6', '#0f766e', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#475569'];

export function prefersDark() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyMode(mode: Mode) {
  localStorage.setItem('atlas.mode', mode);
  document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'system' && prefersDark()));
}

/** What the pages before sign-in show of a business. */
export interface Look { name: string; logoUrl: string | null; brandColor: string | null }

/** White on most colours, dark on the light ones (a yellow button with white words can't be read). */
function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 3 ? '#ffffff' : '#101828';
}

/** The page takes this colour; Atlas's own without one. */
export function showBrand(colour?: string | null) {
  const c = colour ?? DEFAULT_BRAND, at = document.documentElement.style;
  at.setProperty('--brand', c);
  at.setProperty('--brand-fg', inkOn(c));
  return [c, inkOn(c)];
}

/** Shows it, and keeps it so the next page paints right before anything loads. */
export function keepBrand(colour: string | null) {
  localStorage.setItem('atlas.brand', showBrand(colour).join());
}

/**
 * Runs in <head> before the page paints (no flash of the wrong colours). Kept tiny on purpose. The pages before sign-in never start in the colour
 * of whoever was in here last. `atlas.look` is what older versions kept of that company: it goes.
 */
export const PAINT_FIRST = `(function(){try{var s=localStorage,h=document.documentElement,m=s.getItem('atlas.mode')||'system';s.removeItem('atlas.look');
if(m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))h.classList.add('dark');
var b=(s.getItem('atlas.brand')||'').split(',');if(b[1]&&!/^\\/(platform\\/)?(login|start|forgot-password|reset-password|accept-invite)\\b/.test(location.pathname)){h.style.setProperty('--brand',b[0]);h.style.setProperty('--brand-fg',b[1]);}}catch(e){}})();`;

/** Animations play unless the device asks for less motion. */
export const motionAllowed = () => !(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
