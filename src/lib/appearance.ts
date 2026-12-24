/**
 * Appearance: theme (business), light/dark (each user), 3D and animations (business), brand colour.
 * The last values are kept in localStorage so the next page paints right before anything loads.
 */
export type Theme = 'glass' | 'clean' | 'midnight' | 'command' | 'tower';
export type Mode = 'light' | 'dark' | 'system';

export const THEMES: { key: Theme; name: string; about: string }[] = [
  { key: 'glass', name: 'Glass', about: 'Frosted panels over a soft 3D scene' },
  { key: 'clean', name: 'Clean', about: 'White cards, crisp lines, no effects' },
  { key: 'midnight', name: 'Midnight', about: 'Dark menu, high contrast, glowing charts' },
  { key: 'command', name: 'Command', about: 'A full 3D stage with floating panels' },
  { key: 'tower', name: 'Control Tower', about: 'A dark control room: a slim menu, a full map and panels over it' },
];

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

export function applyBusiness(a: { theme: Theme; brandColor: string | null; animations: boolean; modules?: string[] }) {
  const html = document.documentElement;
  html.dataset.theme = a.theme;
  html.classList.toggle('no-motion', !a.animations);
  html.style.setProperty('--brand', a.brandColor ?? DEFAULT_BRAND);
  localStorage.setItem('atlas.theme', a.theme);
  localStorage.setItem('atlas.brand', a.brandColor ?? DEFAULT_BRAND);
  localStorage.setItem('atlas.motion', a.animations ? '1' : '0');
  // Remembered so the sign-in scene on this device shows this business's part of the chain.
  if (a.modules) localStorage.setItem('atlas.modules', JSON.stringify(a.modules));
}

/** Runs in <head> before the page paints (no flash of the wrong theme). Kept tiny on purpose. */
export const PAINT_FIRST = `(function(){try{var s=localStorage,h=document.documentElement,m=s.getItem('atlas.mode')||'system';
h.dataset.theme=s.getItem('atlas.theme')||'glass';
if(m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))h.classList.add('dark');
if(s.getItem('atlas.motion')==='0')h.classList.add('no-motion');
var b=s.getItem('atlas.brand');if(b)h.style.setProperty('--brand',b);}catch(e){}})();`;

/** Turn animation off when the business switched it off or the device asks for less motion. */
export function motionAllowed(businessAllows: boolean) {
  return businessAllows && !(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
