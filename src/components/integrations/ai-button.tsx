/** Top bar: is the business's AI connected? Opens its page for people who may connect it; others see who to ask. */
'use client';
import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Menu } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { onIntegrationsChanged } from './types';

interface Status { connected: boolean; working: boolean | null; key: string | null; provider: string | null; model: string | null }

export function AiButton() {
  const s = useSession();
  const connects = s.can('integrations.ai') && s.can('integrations.view');
  const uses = (s.moduleOn('ai_orders') && s.can('ai.orders')) || (s.moduleOn('ai_paperwork') && s.can('ai.paperwork')) || (s.moduleOn('assistant') && s.can('ai.ask'));
  return connects || uses ? <Status connects={connects} /> : null;
}

function Status({ connects }: { connects: boolean }) {
  const [ai, setAi] = useState<Status>();
  useEffect(() => {
    const load = () => api<Status>('/ai/status').then(setAi, () => null);
    load();
    const t = setInterval(load, 5 * 60_000);
    const off = onIntegrationsChanged(load);
    return () => {
      clearInterval(t);
      off();
    };
  }, []);
  if (!ai) return null;
  const bad = ai.connected && ai.working === false;
  const text = !ai.connected ? 'AI not connected' : bad ? 'AI not working' : 'AI connected';
  const look = `flex h-9 items-center gap-2 whitespace-nowrap rounded-ctl border border-edge px-2.5 max-sm:border-0 max-sm:px-2 text-xs font-medium text-fg hover:bg-surface-2`;
  const inside = (
    <>
      <span className="relative">
        <Sparkles className="h-4 w-4" aria-hidden />
        <span aria-hidden className={`absolute -right-1 -top-1 h-2 w-2 rounded-full ${!ai.connected ? 'bg-muted' : bad ? 'bg-bad' : 'bg-ok'}`} />
      </span>
      <span className="hidden xl:inline">{text}</span>
    </>
  );
  if (connects) return <Link href={ai.key ? `/integrations/${ai.key}` : '/integrations?kind=ai'} aria-label={text} title={ai.connected ? `${ai.provider}, ${ai.model}` : 'Connect your AI account'} className={look}>{inside}</Link>;
  return (
    <Menu trigger={() => <button className={look} aria-label={text}>{inside}</button>}>
      <p className="max-w-60 px-3 py-2 text-sm text-muted">{ai.connected && !bad ? `${ai.provider} reads messages and paperwork, and words the answers of Ask Atlas.` : 'Ask your administrator to connect AI under Integrations.'}</p>
    </Menu>
  );
}
