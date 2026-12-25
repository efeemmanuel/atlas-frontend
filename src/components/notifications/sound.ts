/** The notification sound: a short two-note chime made in code, and this device's on/off choice. */
import { useSyncExternalStore } from 'react';

const KEY = 'atlas.sound';
const CHANGED = 'atlas:sound';
const on = () => localStorage.getItem(KEY) !== 'off';

let audio: AudioContext | undefined;
/** Browsers only allow sound after the person has clicked or typed something, so it is made ready then. */
export function readySound() {
  const wake = () => {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => null);
  };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);
  return () => {
    window.removeEventListener('pointerdown', wake);
    window.removeEventListener('keydown', wake);
  };
}

export function chime() {
  if (!on() || audio?.state !== 'running') return;
  const { currentTime: now, destination } = audio;
  [880, 1174.7].forEach((note, i) => {
    const at = now + i * 0.14;
    const tone = audio!.createOscillator();
    const volume = audio!.createGain();
    tone.type = 'sine';
    tone.frequency.value = note;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.18, at + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    tone.connect(volume).connect(destination);
    tone.start(at);
    tone.stop(at + 0.5);
  });
}

/** For an SOS: louder and longer than the chime, whatever the switch for the bell says. */
export function alarm() {
  if (audio?.state !== 'running') return;
  const { currentTime: now, destination } = audio;
  [0, 0.35, 0.7].forEach((after) => {
    const tone = audio!.createOscillator();
    const volume = audio!.createGain();
    tone.type = 'square';
    tone.frequency.setValueAtTime(760, now + after);
    tone.frequency.linearRampToValueAtTime(1040, now + after + 0.25);
    volume.gain.setValueAtTime(0.14, now + after);
    volume.gain.exponentialRampToValueAtTime(0.001, now + after + 0.3);
    tone.connect(volume).connect(destination);
    tone.start(now + after);
    tone.stop(now + after + 0.3);
  });
}

export function useSound() {
  const value = useSyncExternalStore(
    (f) => {
      window.addEventListener(CHANGED, f);
      window.addEventListener('storage', f);
      return () => {
        window.removeEventListener(CHANGED, f);
        window.removeEventListener('storage', f);
      };
    },
    on,
    () => true,
  );
  const set = (next: boolean) => {
    localStorage.setItem(KEY, next ? 'on' : 'off');
    window.dispatchEvent(new Event(CHANGED));
    if (next) chime(); // so they hear what it sounds like
  };
  return [value, set] as const;
}
