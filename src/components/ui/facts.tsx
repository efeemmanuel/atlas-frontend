/** Label and value pairs for details, and links inside them. */
'use client';
import { isHidden } from '@/lib/format';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, ReactNode, SyntheticEvent, useContext } from 'react';

export function Facts({ children }: { children: ReactNode }) {
  return <dl className="grid gap-x-8 gap-y-5 text-sm sm:grid-cols-2">{children}</dl>;
}

/** Left out when there is nothing to show, so a page isn't full of dashes. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children == null || children === false || children === '' || children === '—') return null;
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wider text-muted">{label}</dt>
      <dd className="mt-1 break-words font-medium text-fg">{children}</dd>
    </div>
  );
}

/** Inside a row or card that is one big link: a link in a link is not allowed, so a small one acts by itself there. */
export const InsideLink = createContext(false);

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  const inside = useContext(InsideLink), router = useRouter();
  if (isHidden(href)) return <>{children}</>; // a hidden phone or email can't be called or written to
  // Normal text colour with a brand underline: a dark brand colour is hard to read on dark themes.
  const className = 'rounded text-fg underline decoration-brand decoration-2 underline-offset-4 outline-none hover:decoration-fg focus-visible:ring-2 focus-visible:ring-brand';
  if (inside && href.startsWith('/')) {
    const go = (e: SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); router.push(href); };
    return <span role="link" tabIndex={0} onClick={go} onKeyDown={(e) => e.key === 'Enter' && go(e)} className={`cursor-pointer ${className}`}>{children}</span>;
  }
  return href.startsWith('/') ? <Link href={href} onClick={(e) => e.stopPropagation()} className={className}>{children}</Link> : <a href={href} className={className}>{children}</a>;
}
