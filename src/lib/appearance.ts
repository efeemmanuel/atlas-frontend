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

/** What a sign-in page shows of a business (sign-in-look on the API), before anybody signs in. */
export interface SignInLook { themed: boolean; name?: string; slug?: string | null; brandColor?: string | null; logoUrl?: string | null }

/** Shows a business's look. `remember: false` is for previews: shown here, not stored for the next page load or other tabs. */
export function applyBusiness(a: { brandColor: string | null; name?: string; slug?: string | null; logoUrl?: string | null; themedSignIn?: boolean }, remember = true) {
  document.documentElement.style.setProperty('--brand', a.brandColor ?? DEFAULT_BRAND);
  if (!remember) return;
  localStorage.setItem('atlas.brand', a.brandColor ?? DEFAULT_BRAND);
  // Whether this device's sign-in pages show the business's look next time.
  if (a.themedSignIn !== undefined) {
    const look: SignInLook = a.themedSignIn ? { themed: true, name: a.name, slug: a.slug, brandColor: a.brandColor, logoUrl: a.logoUrl } : { themed: false };
    localStorage.setItem('atlas.signin', JSON.stringify(look));
  }
}

/** Runs in <head> before the page paints (no flash of the wrong colours). Kept tiny on purpose. */
export const PAINT_FIRST = `(function(){try{var s=localStorage,h=document.documentElement,m=s.getItem('atlas.mode')||'system';
if(m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))h.classList.add('dark');
var b=s.getItem('atlas.brand');if(b)h.style.setProperty('--brand',b);}catch(e){}})();`;

/** Animations play unless the device asks for less motion. */
export const motionAllowed = () => !(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
