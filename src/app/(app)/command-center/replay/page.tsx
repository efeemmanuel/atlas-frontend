'use client';
import { Suspense } from 'react';
import { Replay } from '@/components/command/replay';

export default function ReplayRoute() {
  return <Suspense><Replay /></Suspense>;
}
