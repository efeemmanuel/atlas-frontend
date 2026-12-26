/** Help with typing: the microphone, and the AI that reads deliveries out of a message. Shown only when a service for it is connected. */
'use client';
import { FileAudio, Mic, Square, X } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ConsentText, ConsentWords } from '@/components/consent/consent-box';
import { useGet } from '@/components/platform/types';
import { Button, Checkbox, FormDialog, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { useAssistantRights } from './types';

interface Tool { /** The service that does it, by name; null: none. */ by: string | null; consent: ConsentWords | null }
export interface Tools { orders: Tool; voice: Tool }
type Task = keyof Tools;

export const useTools = () => useGet<Tools>(useSession().branding.switches.askAtlas ? '/assistant/tools' : null);

/** Yes, for the whole business, to what goes to a service that is connected already. */
export function AgreeDialog({ task, tool, onClose, onAgreed }: { task: Task; tool: Tool; onClose: () => void; onAgreed: (t: Tools) => void }) {
  const { busy, error, run } = useSave();
  const words = tool.consent!;
  return (
    <FormDialog title={words.title} submitLabel="Switch it on" onClose={onClose} busy={busy} error={error} onSubmit={() => run(async () => onAgreed(await api<Tools>('/assistant/tools/agree', { method: 'POST', body: { task, version: words.version } })))}>
      <ConsentText words={words} />
      <Checkbox required label={`I agree that this may go to the service (now ${tool.by})`} />
    </FormDialog>
  );
}

const MOST_SECONDS = 120;
const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Speak instead of typing. The words come back into the box, so the person sees them before anything is sent. `notes`: a voice note somebody sent can be chosen too. */
export function Speak({ onWords, disabled, notes, label = 'Speak' }: { onWords: (text: string) => void; disabled?: boolean; notes?: boolean; label?: string }) {
  const toast = useToast();
  const rights = useAssistantRights();
  const tools = useTools();
  const [state, setState] = useState<'idle' | 'recording' | 'listening'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [asking, setAsking] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const kept = useRef(true);
  const file = useRef<HTMLInputElement>(null);
  const voice = tools.data?.voice;

  const listen = async (sound: Blob) => {
    setState('listening');
    try {
      const body = new FormData();
      body.append('file', sound, 'voice');
      onWords((await api<{ text: string }>('/assistant/listen', { method: 'POST', body })).text);
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
    setState('idle');
  };
  const stop = (keep: boolean) => { kept.current = keep; if (recorder.current?.state === 'recording') recorder.current.stop(); };
  const tick = useEffectEvent(() => { if (seconds + 1 >= MOST_SECONDS) stop(true); setSeconds(seconds + 1); });
  useEffect(() => {
    if (state !== 'recording') return;
    const t = setInterval(() => tick(), 1000);
    return () => clearInterval(t);
  }, [state]);
  // Leaving the page switches the microphone off, and what was said is thrown away.
  useEffect(() => () => { kept.current = false; if (recorder.current?.state === 'recording') recorder.current.stop(); }, []);

  if (!voice?.by) return null;
  /** False: somebody has to agree first. */
  const allowed = () => {
    if (!voice.consent) return true;
    if (rights.agree) setAsking(true); else toast('An owner has to agree first to what goes to the speech service.', 'bad');
    return false;
  };
  const start = async () => {
    if (!allowed()) return;
    if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') return toast("This browser can't record. Type it instead.", 'bad');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return toast('The microphone is not allowed or not there. Allow it in your browser, or type it.', 'bad');
    }
    const r = new MediaRecorder(stream), parts: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (kept.current && parts.length) listen(new Blob(parts, { type: r.mimeType })); else setState('idle');
    };
    recorder.current = r;
    kept.current = true;
    setSeconds(0);
    r.start();
    setState('recording');
  };

  return (
    <span className="flex items-center gap-2">
      {state === 'recording' ? (
        <>
          <Button variant="danger" icon={<Square aria-hidden className="h-3.5 w-3.5" />} aria-label="Stop and use what I said" onClick={() => stop(true)}><span className="tabular-nums">{time(seconds)}</span></Button>
          <Button variant="ghost" size="icon" icon={<X aria-hidden className="h-4 w-4" />} aria-label="Throw the recording away" onClick={() => stop(false)} />
        </>
      ) : (
        <>
          <Button variant="secondary" disabled={disabled} busy={state === 'listening'} icon={<Mic aria-hidden className="h-4 w-4" />} aria-label={label} onClick={start}>{notes && <span>{state === 'listening' ? 'Listening' : label}</span>}</Button>
          {notes && <Button variant="secondary" disabled={disabled || state === 'listening'} icon={<FileAudio aria-hidden className="h-4 w-4" />} onClick={() => { if (allowed()) file.current?.click(); }}>Voice note</Button>}
          {notes && <input ref={file} type="file" hidden aria-label="Choose a voice note" accept="audio/*,.ogg,.opus,.m4a,.mp3,.wav,.webm" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) listen(f); }} />}
        </>
      )}
      {asking && <AgreeDialog task="voice" tool={voice} onClose={() => setAsking(false)} onAgreed={(t) => { tools.set(t); setAsking(false); toast(notes ? 'Switched on. Speak, or choose a voice note.' : 'Switched on. Press the microphone to speak.'); }} />}
    </span>
  );
}
