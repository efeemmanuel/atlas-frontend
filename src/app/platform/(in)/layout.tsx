import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ReactNode, Suspense } from 'react';
import { PlatformShell } from '@/components/platform/platform-shell';
import { PlatformProvider } from '@/components/platform/session';
import { PLATFORM_REFRESH } from '@/lib/server-api';

async function RequirePlatform({ children }: { children: ReactNode }) {
  if (!(await cookies()).get(PLATFORM_REFRESH)) redirect('/platform/login');
  return children;
}

/** The screens of the people who run Atlas. Their session is separate from any business's. */
export default function PlatformLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">Loading…</div>}>
      <RequirePlatform>
        <PlatformProvider>
          <PlatformShell>{children}</PlatformShell>
        </PlatformProvider>
      </RequirePlatform>
    </Suspense>
  );
}
