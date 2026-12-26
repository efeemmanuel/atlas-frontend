/**
 * The page's title lives in the top bar (breadcrumb, title, one-line description), as in production
 * admin apps. Screens set it through PageHeader; the shell shows it.
 */
'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { createContext, ReactNode, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { nameHere, walk } from './trail';

export interface PageTitle {
  title: string;
  subtitle?: ReactNode;
  /** The trail above the title, e.g. ['Deliveries', 'SHP-00004'] or ['Routes']. */
  crumbs?: { label: string; href?: string }[];
  /** The page shows its title itself (a record), so the bar only says where it belongs. */
  own?: boolean;
}

const Ctx = createContext<{ value: PageTitle | null; set: (t: PageTitle | null) => void } | null>(null);

export function PageTitleProvider({ children }: { children: ReactNode }) {
  const [value, set] = useState<PageTitle | null>(null);
  const path = usePathname(), query = useSearchParams().toString();
  // Before the screen says its title, so that the title lands on the right step.
  useLayoutEffect(() => walk(path, query ? `${path}?${query}` : path), [path, query]);
  return <Ctx.Provider value={{ value, set }}>{children}</Ctx.Provider>;
}

export function usePageTitleValue() {
  return useContext(Ctx)?.value ?? null;
}

/** Sets the top-bar title while the screen is open. Returns false outside the app shell. */
export function useSetPageTitle(t: PageTitle) {
  const ctx = useContext(Ctx);
  const set = ctx?.set;
  const key = JSON.stringify({ t: t.title, s: typeof t.subtitle === 'string' ? t.subtitle : '', c: t.crumbs, o: t.own });
  useEffect(() => {
    if (!set) return;
    set(t);
    nameHere(t.title);
    return () => set(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set, key]);
  return !!ctx;
}
