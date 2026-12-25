/**
 * Appearance: theme (business), light/dark (each user), 3D and animations (business), brand colour.
 * The last values are kept in localStorage so the next page paints right before anything loads.
 */
export type Theme = 'glass' | 'clean' | 'midnight' | 'command' | 'tower';
export type Mode = 'light' | 'dark' | 'system';

export type ScenePack = 'city' | 'harbour' | 'dispatch' | 'night' | 'hologram' | 'toys';

/** Each theme lays the whole app out its own way: src/components/frame.tsx (menu and top), the "layouts" part of globals.css (cards, lists, records) and the dashboard. */
export const THEMES: { key: Theme; name: string; about: string }[] = [
  { key: 'glass', name: 'Glass', about: 'Floating menu on the left, frosted panels and a banner' },
  { key: 'clean', name: 'Clean', about: 'Menu across the top, wide white pages, lines instead of boxes' },
  { key: 'midnight', name: 'Midnight', about: 'Two-step menu, big glowing numbers, rows as cards' },
  { key: 'command', name: 'Command', about: 'A dock at the bottom, a 3D stage on every page, tiles' },
  { key: 'tower', name: 'Control Tower', about: 'A control room: slim rail, dense screens, a live status line' },
];

/** The sets of 3D models and scenes, drawn in src/components/three (packs.tsx; City yard in scenes.tsx). The API's list is in settings/extras.ts. */
export const SCENE_PACKS: { key: ScenePack; name: string; about: string }[] = [
  { key: 'city', name: 'City yard', about: 'Warehouses, trucks and a delivery van' },
  { key: 'harbour', name: 'Harbour', about: 'A ship, cranes and containers' },
  { key: 'dispatch', name: 'Dispatch town', about: 'Riders on bikes, shops and homes' },
  { key: 'night', name: 'Night city', about: 'Lit windows, lamps and headlights' },
  { key: 'hologram', name: 'Hologram', about: 'Glowing outlines in your colour' },
  { key: 'toys', name: 'Toy box', about: 'Bright, chunky building blocks' },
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

/** Shows a business's look. `remember: false` is for previews: shown here, not stored for the next page load or other tabs. */
/** What a sign-in page shows of a business (sign-in-look on the API), before anybody signs in. */
export interface SignInLook { themed: boolean; name?: string; slug?: string | null; theme?: Theme; scenePack?: ScenePack; brandColor?: string | null; logoUrl?: string | null; show3d?: boolean; animations?: boolean }

export function applyBusiness(a: { theme: Theme; scenePack?: ScenePack; brandColor: string | null; animations: boolean; modules?: string[]; name?: string; slug?: string | null; logoUrl?: string | null; show3d?: boolean; themedSignIn?: boolean }, remember = true) {
  const html = document.documentElement;
  html.dataset.theme = a.theme;
  html.dataset.pack = a.scenePack ?? 'city';
  html.classList.toggle('no-motion', !a.animations);
  html.style.setProperty('--brand', a.brandColor ?? DEFAULT_BRAND);
  if (!remember) return;
  localStorage.setItem('atlas.theme', a.theme);
  localStorage.setItem('atlas.brand', a.brandColor ?? DEFAULT_BRAND);
  localStorage.setItem('atlas.motion', a.animations ? '1' : '0');
  // Remembered so the sign-in scene on this device shows this business's part of the chain.
  if (a.modules) localStorage.setItem('atlas.modules', JSON.stringify(a.modules));
  // And whether this device's sign-in pages show the business's look next time.
  if (a.themedSignIn !== undefined) {
    const look: SignInLook = a.themedSignIn ? { themed: true, name: a.name, slug: a.slug, theme: a.theme, scenePack: a.scenePack, brandColor: a.brandColor, logoUrl: a.logoUrl, show3d: a.show3d, animations: a.animations } : { themed: false };
    localStorage.setItem('atlas.signin', JSON.stringify(look));
  }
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
