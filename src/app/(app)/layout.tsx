import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ReactNode, Suspense } from 'react';
import { TermsGate } from '@/components/consent/terms-gate';
import { Shell } from '@/components/shell';
import { entered, REFRESH } from '@/lib/server-api';
import { SessionProvider } from '@/lib/session';

/** No session cookie → sign-in page. (Reads the request, so it sits inside Suspense.) */
async function RequireSignIn({ children }: { children: ReactNode }) {
  if (!(await cookies()).get(REFRESH) && !(await entered())) redirect('/login');
  return children;
}

/** Every signed-in screen. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">Loading…</div>}>
      <RequireSignIn>
        <SessionProvider>
          <TermsGate>
            <Shell>{children}</Shell>
          </TermsGate>
        </SessionProvider>
      </RequireSignIn>
    </Suspense>
  );
}
