/**
 * Before the first screen: the terms, when the Atlas team has put some in use and this person hasn't agreed to that version.
 * Also hands the words to the account menu, so everybody can read again what they agreed to.
 */
'use client';
import { createContext, ReactNode, useContext } from 'react';
import { useGet } from '@/components/platform/types';
import { Button, Dialog } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { ConsentBox, ConsentText, ConsentWords } from './consent-box';

interface Mine { words: ConsentWords | null; ask: boolean }
const Terms = createContext<ConsentWords | null>(null);
export const useTerms = () => useContext(Terms);

export function TermsGate({ children }: { children: ReactNode }) {
  const s = useSession();
  const { data, loading, set, reload } = useGet<Mine>('/consent/terms');
  if (loading) return <div className="page-bg min-h-screen" aria-busy="true" />;
  // Nothing to ask, or it couldn't be asked just now: a question never keeps people from their work.
  if (!data?.ask || !data.words) return <Terms value={data?.words ?? null}>{children}</Terms>;
  const words = data.words;
  const agree = () => api<Mine>('/consent/terms', { method: 'POST', body: { version: words.version } }).then(set, (e) => { if (e.code === 'CONSENT_CHANGED') reload(); throw e; });
  return (
    <main className="page-bg flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-xl">
        <ConsentBox key={words.version} words={words} label="I have read this and I agree" go="Continue" onAgree={agree} more={<Button type="button" variant="ghost" onClick={s.signOut}>Sign out</Button>} />
      </div>
    </main>
  );
}

export function TermsDialog({ onClose }: { onClose: () => void }) {
  const words = useTerms();
  return words && <Dialog open title={words.title} onClose={onClose} width="max-w-xl"><ConsentText words={words} /></Dialog>;
}
