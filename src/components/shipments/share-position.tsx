/**
 * On the driver's delivery link: a switch, off until the driver turns it on, that sends this phone's position to the
 * office while the page is open (a phone stops that when the page closes or the screen locks): every ten seconds on the
 * move, every half minute standing still. "Send where I am now" does it once, without the switch.
 * It remembers the choice for this one delivery and ends with it.
 */
'use client';
import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { ConsentBox, ConsentWords } from '@/components/consent/consent-box';
import { Button, Notice, Panel, Switch } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { Ask } from './road-help';

const EVERY = 30_000;
const MOVING = 10_000;
const METRES = 20;
const metres = (a: GeolocationCoordinates, b: GeolocationCoordinates) => Math.hypot(a.latitude - b.latitude, (a.longitude - b.longitude) * Math.cos((a.latitude * Math.PI) / 180)) * 111_320;

/** What the API takes from one reading of the phone. */
const placeOf = ({ latitude, longitude, accuracy, heading, speed }: GeolocationCoordinates) => ({ latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)), accuracy: Math.round(accuracy), ...(heading != null && !Number.isNaN(heading) && (speed ?? 0) > 1 && { heading: Math.round(heading) }) });

/** Who sees it, in words that fit what is on the vehicle. */
interface Said { help?: string; once?: string }

/** Asks first (`consent` comes from the API, which takes no position before the box is ticked), then shows the switch. */
export function SharePosition({ path, consent, agreeAt, onAgreed, onAsk, ...said }: Said & { path: string; /** Atlas has a question for the driver, or no longer. */ onAsk?: (a: Ask | null) => void; consent?: ConsentWords | null; agreeAt: string; onAgreed: () => Promise<unknown> | void }) {
  if (!consent) return <Sharing path={path} onAsk={onAsk} {...said} />;
  const agree = async () => {
    await api(agreeAt, { method: 'POST', body: { version: consent.version } }).catch(async (e) => { if (e.code === 'CONSENT_CHANGED') await onAgreed(); throw e; });
    await onAgreed();
  };
  return <ConsentBox key={consent.version} words={consent} label="I agree to share my position for this" go="Agree and go on" onAgree={agree} />;
}

function Sharing({ path, onAsk, help = 'The office and the person waiting for the goods see where they are and how long is left. You can turn it off at any time.', once }: Said & { path: string; onAsk?: (a: Ask | null) => void }) {
  const key = `atlas.share.${path}`;
  const [on, setOnState] = useState(() => localStorage.getItem(key) === '1');
  const [sent, setSent] = useState<Date>();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const heard = useRef(onAsk);
  useEffect(() => { heard.current = onAsk; });
  const sendOnce = () => {
    setProblem('');
    if (!navigator.geolocation) return setProblem("This phone can't share its position.");
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => api(`${path}/position`, { method: 'POST', body: placeOf(p.coords) }).then((r) => { setSent(new Date()); heard.current?.(r.ask ?? null); }, (e) => setProblem(e.message)).finally(() => setBusy(false)),
      (e) => { setBusy(false); setProblem(e.code === e.PERMISSION_DENIED ? 'Allow location for this page in your browser settings, then try again.' : "Can't find your position right now. Try again in the open."); },
      { enableHighAccuracy: true, timeout: 20_000 },
    );
  };
  const setOn = (v: boolean) => {
    if (v) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
    setProblem('');
    setSent(undefined);
    setOnState(v);
  };

  useEffect(() => {
    if (!on) return;
    let last = 0;
    let awake: WakeLockSentinel | undefined;
    let gone = false;
    const stop = (why: string, forget = false) => {
      setProblem(why);
      setOnState(false);
      if (forget) localStorage.removeItem(key);
    };
    if (!navigator.geolocation) {
      queueMicrotask(() => stop("This phone can't share its position."));
      return;
    }
    let here: GeolocationPosition | undefined;
    let before: GeolocationCoordinates | undefined;
    const send = () => {
      if (!here) return;
      const moving = before && metres(before, here.coords) > METRES;
      if (Date.now() - last < (moving ? MOVING : EVERY) - 1000) return;
      last = Date.now();
      before = here.coords;
      api(`${path}/position`, { method: 'POST', body: placeOf(here.coords) }).then(
        (r) => {
          if (gone) return;
          heard.current?.(r.ask ?? null);
          setSent(new Date());
          setProblem('');
        },
        (e) => {
          if (gone) return;
          // The delivery ended or the link closed: stop. Anything else is the network, so keep trying.
          if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) stop(e.message, true);
          else setProblem('No connection right now. It carries on by itself when the network is back.');
        },
      );
    };
    const watch = navigator.geolocation.watchPosition(
      (p) => {
        here = p;
        send();
      },
      (e) => {
        // Browsers also say this while a page closes, and after "allow once". So the choice is kept: opening the page again tries again.
        if (e.code === e.PERMISSION_DENIED) stop('Allow location for this page in your browser settings, then turn it on again.');
        else setProblem("Can't find your position right now. Still trying.");
      },
      { enableHighAccuracy: true, maximumAge: 5_000 },
    );
    // A phone standing still sends no news, so say so ourselves.
    const timer = setInterval(send, EVERY);
    const stayAwake = () => {
      if (!document.hidden) navigator.wakeLock?.request('screen').then((l) => (gone ? void l.release() : (awake = l)), () => null);
    };
    stayAwake();
    document.addEventListener('visibilitychange', stayAwake);
    return () => {
      gone = true;
      navigator.geolocation.clearWatch(watch);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', stayAwake);
      void awake?.release();
    };
  }, [on, path, key]);

  return (
    <Panel>
      <Switch checked={on} onChange={setOn} label="Share my position" help={help} />
      <p className="mt-3 text-sm text-muted">{on ? 'Keep this page open and the screen on. If you close it, open it again and it carries on.' : once ?? 'Only want to send it once? Tap the button. You can do that at every stop.'}</p>
      {problem && <div className="mt-3"><Notice tone="warn">{problem}</Notice></div>}
      {!problem && (sent || on) && <p role="status" className="mt-3 text-sm font-medium text-fg">{sent ? `Sent at ${sent.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : 'Finding your position…'}</p>}
      {!on && <div className="mt-4"><Button size="lg" variant="secondary" className="w-full" busy={busy} icon={<MapPin className="h-4 w-4" />} onClick={sendOnce}>Send where I am now</Button></div>}
    </Panel>
  );
}
