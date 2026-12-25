'use client';
import { useEffect, useState } from 'react';
import { fileUrl } from '@/lib/api';
import { Notice, Skeleton } from './feedback';
import { Dialog } from './overlay';

/** Only signed-in people may fetch it, so it can't be an ordinary picture address. */
export function PrivatePhoto({ path, label }: { path: string; label: string }) {
  const [src, setSrc] = useState<string>();
  const [error, setError] = useState('');
  const [big, setBig] = useState(false);
  useEffect(() => {
    let made: string | undefined, live = true;
    fileUrl(path).then((u) => { made = u; if (live) setSrc(u); else URL.revokeObjectURL(u); }, (e) => live && setError(e.message));
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [path]);
  if (error) return <Notice>{error}</Notice>;
  if (!src) return <Skeleton className="aspect-square w-full" />;
  // eslint-disable-next-line @next/next/no-img-element -- a private picture held in this page, nothing to optimise
  const image = (className: string) => <img src={src} alt={label} className={className} />;
  return (
    <>
      <button type="button" onClick={() => setBig(true)} className="overflow-hidden rounded-ctl border border-line focus-visible:outline-2 focus-visible:outline-brand">{image('aspect-square w-full object-cover transition hover:scale-105')}</button>
      <Dialog open={big} onClose={() => setBig(false)} title={label} width="max-w-3xl">{image('max-h-[70vh] w-full rounded-ctl object-contain')}</Dialog>
    </>
  );
}
