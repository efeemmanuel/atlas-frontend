/** The map downloads only when a page shows one, and never on the server. */
'use client';
import dynamic from 'next/dynamic';

const placeholder = () => <div className="h-full w-full animate-pulse rounded-[inherit] bg-surface-2" />;
export const MapView = dynamic(() => import('./map-view').then((m) => m.MapView), { ssr: false, loading: placeholder });
