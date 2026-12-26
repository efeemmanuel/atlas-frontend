/**
 * The frame around every page before somebody is in: what Atlas does on the left, the form on the right. On a phone the form comes first.
 * One design, in the look (name, logo, colour) of the business: from its own link (?b=), an invitation, or whoever signed in here last. Without one, or with `atlas`, it is Atlas's.
 */
'use client';
import { useSearchParams } from 'next/navigation';
import { ReactNode, Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Look, LOOK_KEPT, showBrand } from '@/lib/appearance';
import { AtlasInThree } from './auth-art';
import { PoweredBy } from './powered-by';
import { Skeleton } from './ui';

interface Props {
  title: string;
  /** Can say something else on a business's own page. */
  subtitle?: ReactNode | ((look: Look | null) => ReactNode);
  children: ReactNode;
  /** Steps of a longer form: which one this is. */
  step?: { at: number; of: number };
  /** From an invitation: wins over everything else. */
  look?: Look | null;
  /** Always Atlas's own: a new company, the Atlas team. */
  atlas?: boolean;
}

const never = () => () => {};

export function AuthFrame(p: Props) {
  return p.atlas || p.look ? <Page {...p} look={p.look ?? null} /> : <Suspense fallback={<Page {...p} look={undefined} />}><Chosen {...p} /></Suspense>;
}

function Chosen(p: Props) {
  const slug = useSearchParams().get('b');
  const [asked, setAsked] = useState<Look | null>();
  // Read once the page is in the browser: the server can't know it.
  const kept = useSyncExternalStore(never, () => localStorage.getItem(LOOK_KEPT), () => undefined);
  const last = useMemo<Look | null | undefined>(() => { try { return kept === undefined ? undefined : JSON.parse(kept ?? 'null'); } catch { return null; } }, [kept]);
  useEffect(() => {
    if (!slug) return;
    let on = true;
    const say = (l: Look | null) => on && setAsked(l);
    fetch(`/api/sign-in-look/${encodeURIComponent(slug)}`).then((r) => r.json()).then((x) => say(x.look ?? null), () => say(null));
    return () => { on = false; };
  }, [slug]);
  return <Page {...p} look={slug ? asked : last} />;
}

/** `look` undefined: not known yet. */
function Page({ title, subtitle, children, step, look }: Omit<Props, 'look'> & { look: Look | null | undefined }) {
  useEffect(() => { if (look !== undefined) showBrand(look?.brandColor); }, [look]);
  return (
    <main className="plain-page grid min-h-screen lg:grid-cols-2">
      <section className="order-2 flex flex-col items-center bg-[var(--art-page)] px-6 py-12 lg:order-1 lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden lg:p-10">
        <div className="hidden w-full lg:block"><Mark look={look} /></div>
        <div className="flex w-full flex-1 items-center justify-center"><AtlasInThree /></div>
      </section>
      <section className="order-1 flex flex-col px-6 pb-8 pt-6 sm:px-10 lg:order-2 lg:pt-10">
        <div className="lg:hidden"><Mark look={look} /></div>
        <div className="flex flex-1 items-center justify-center pt-10 lg:pt-0">
          <div className="w-full max-w-sm">
            {step && (
              <div className="mb-6">
                <p className="text-sm font-medium text-muted">Step {step.at} of {step.of}</p>
                <div aria-hidden className="mt-2 flex gap-1.5">{Array.from({ length: step.of }, (_, i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < step.at ? 'bg-brand' : 'bg-fg/10'}`} />)}</div>
              </div>
            )}
            <h1 className="text-3xl font-semibold tracking-tight text-fg">{title}</h1>
            {subtitle && <p className="mt-2 min-h-6 text-base text-muted">{typeof subtitle === 'function' ? look !== undefined && subtitle(look) : subtitle}</p>}
            <div className="mt-8 space-y-6">{children}</div>
          </div>
        </div>
        {look && <PoweredBy className="mt-10" />}
      </section>
    </main>
  );
}

function Mark({ look }: { look: Look | null | undefined }) {
  const [broken, setBroken] = useState(false);
  if (look === undefined) return <Skeleton className="h-9 w-36" />;
  const name = look?.name ?? 'Atlas';
  return (
    <span className="flex items-center gap-2.5">
      {look?.logoUrl && !broken
        // eslint-disable-next-line @next/next/no-img-element -- the business's own picture, from wherever they keep it
        ? <img src={look.logoUrl} alt="" className="h-10 w-10 rounded-ctl object-contain" onError={() => setBroken(true)} />
        : <span className="flex h-9 w-9 items-center justify-center rounded-ctl bg-brand text-base font-bold text-brand-fg">{name.charAt(0).toUpperCase()}</span>}
      <span className="min-w-0 truncate text-lg font-semibold tracking-tight text-fg">{name}</span>
    </span>
  );
}
