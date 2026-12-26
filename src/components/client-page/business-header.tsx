/** The business a page without a sign-in belongs to: its logo, its name, and one line under it. */
'use client';
import { useEffect } from 'react';
import { DEFAULT_BRAND } from '@/lib/appearance';

export function BusinessHeader({ business: b, children, action }: { business: { name: string; logoUrl: string | null; brandColor: string | null }; children: React.ReactNode; action?: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.style.setProperty('--brand', b.brandColor ?? DEFAULT_BRAND);
  }, [b.brandColor]);
  return (
    <header className="flex items-center gap-3">
      {/* The business's own logo, from wherever they keep it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {b.logoUrl ? <img src={b.logoUrl} alt="" className="h-10 w-10 rounded-ctl object-contain" /> : <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-ctl bg-brand font-semibold text-brand-fg">{b.name.slice(0, 1)}</span>}
      <div className="min-w-0 flex-1"><p className="truncate font-semibold text-fg">{b.name}</p><p className="text-sm text-muted">{children}</p></div>
      {action}
    </header>
  );
}
