/**
 * On the driver's delivery link: a switch, off until the driver turns it on, that sends this phone's position to the
 * office every half minute while the page is open. It remembers the choice for this one delivery and ends with it.
 */
'use client';
import { useEffect, useState } from 'react';
import { Notice, Panel, Switch } from '@/components/ui';
import { api, ApiError } from '@/lib/api';

const EVERY = 30_000;

export function SharePosition({ path }: { path: string }) {
  const key = `atlas.share.${path}`;
  const [on, setOnState] = useState(() => localStorage.getItem(key) === '1');
  const [sent, setSent] = useState<Date>();
  const [problem, setProblem] = useState('');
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
    const stop = (why: string) => {
      setProblem(why);
      setOnState(false);
      localStorage.removeItem(key);
    };
    if (!navigator.geolocation) {
      queueMicrotask(() => stop("This phone can't share its position."));
      return;
    }
    let here: GeolocationPosition | undefined;
    const send = () => {
      if (!here || Date.now() - last < EVERY - 1000) return;
      last = Date.now();
      const { latitude, longitude, accuracy } = here.coords;
      api(`${path}/position`, { method: 'POST', body: { latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)), accuracy: Math.round(accuracy) } }).then(
        () => {
          if (gone) return;
          setSent(new Date());
          setProblem('');
        },
        (e) => {
          if (gone) return;
          // The delivery ended or the link closed: stop. Anything else is the network, so keep trying.
          if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) stop(e.message);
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
        if (e.code === e.PERMISSION_DENIED) stop('Allow location for this page in your browser settings, then turn it on again.');
        else setProblem("Can't find your position right now. Still trying.");
      },
      { enableHighAccuracy: true, maximumAge: 15_000 },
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
      <Switch checked={on} onChange={setOn} label="Share my position with the office" help="They see where you are on their map and how long is left. It works while this page is open and stops when the delivery is done. You can turn it off at any time." />
      {problem ? <div className="mt-3"><Notice tone="warn">{problem}</Notice></div> : on && <p className="mt-3 text-sm text-muted">{sent ? `Sent at ${sent.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Keep this page open.` : 'Finding your position…'}</p>}
    </Panel>
  );
}
