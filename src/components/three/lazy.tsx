/** The 3D code downloads only when the sign-in page shows its scene, never on the server. */
'use client';
import dynamic from 'next/dynamic';

const placeholder = () => <div className="h-full w-full animate-pulse rounded-[inherit] bg-surface-2/40" />;
export const SupplyChainScene = dynamic(() => import('./scenes').then((m) => m.SupplyChainScene), { ssr: false, loading: placeholder });
