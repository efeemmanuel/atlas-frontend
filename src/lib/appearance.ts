/**
 * Appearance: light or dark (each user) and the brand colour and logo (each business).
 * The last values are kept in localStorage so the next page paints right before anything loads.
 */
export type Mode = 'light' | 'dark' | 'system';

export const DEFAULT_BRAND = '#0f766e';
/** Colours offered first when choosing one. */
export const SWATCHES = ['#0f766e', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#0f172a'];

export function prefersDark() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyMode(mode: Mode) {
  localStorage.setItem('atlas.mode', mode);
  document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'system' && prefersDark()));
}

/** Shows a business's colour. `remember: false` is for previews: shown here, not stored for the next page load or other tabs. */
export function applyBusiness(a: { brandColor: string | null }, remember = true) {
  document.documentElement.style.setProperty('--brand', a.brandColor ?? DEFAULT_BRAND);
  if (remember) localStorage.setItem('atlas.brand', a.brandColor ?? DEFAULT_BRAND);
}

/** Runs in <head> before the page paints (no flash of the wrong colours). Kept tiny on purpose. */
export const PAINT_FIRST = `(function(){try{var s=localStorage,h=document.documentElement,m=s.getItem('atlas.mode')||'system';
if(m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))h.classList.add('dark');
var b=s.getItem('atlas.brand');if(b)h.style.setProperty('--brand',b);}catch(e){}})();`;

/** Animations play unless the device asks for less motion. */
export const motionAllowed = () => !(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
