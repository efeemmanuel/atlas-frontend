/**
 * Tooltips for the whole app. <Tooltips> sits once in the root layout and finds by itself what needs one, so screens add nothing:
 *   title="..."                       the words, drawn in our look instead of the browser's
 *   a button or link without words    its aria-label
 *   text that is cut off              the whole text
 * <About> is the small "i" beside a figure or column that says how it is worked out. It also opens with a tap or the keyboard.
 */
'use client';
import { Info } from 'lucide-react';
import { useEffect, useRef } from 'react';

const WAIT = 400, GAP = 8, EDGE = 8;

const cutOff = (el: Element) => {
  if (!(el instanceof HTMLElement) || el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1) return false;
  const s = getComputedStyle(el);
  return (s.textOverflow === 'ellipsis' && s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) || (s.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1);
};

/** The nearest element that has something to say, and its words. */
function find(from: EventTarget | null): { el: HTMLElement; text: string } | null {
  let cut = false;
  for (let el = from instanceof Element ? from : null; el && el !== document.body; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const words = el.innerText?.trim() ?? '';
    if (!cut && cutOff(el)) cut = true;
    const said = el.dataset.about ?? el.title;
    // A title that only repeats what is on screen in full adds nothing.
    if (said && (cut || said.trim() !== words)) return { el, text: said };
    if (cut && words && !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return { el, text: words };
    if (!words && el.ariaLabel && /^(BUTTON|A)$/.test(el.tagName) && el.role !== 'switch') return { el, text: el.ariaLabel };
  }
  return null;
}

export function Tooltips() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = box.current!;
    let on: HTMLElement | null = null, tapped = false, timer = 0, closedAt = 0, given: string | null = null;
    /** Titles taken off while the pointer is there, or the browser would show its own as well. */
    let titles: [HTMLElement, string][] = [];

    const hide = () => {
      clearTimeout(timer);
      if (!on) return;
      if (tip.matches(':popover-open')) { tip.hidePopover(); closedAt = Date.now(); }
      for (const [el, title] of titles) if (!el.title) el.title = title;
      if (given !== null) { if (given) on.setAttribute('aria-describedby', given); else on.removeAttribute('aria-describedby'); }
      [on, titles, tapped, given] = [null, [], false, null];
    };
    const show = (el: HTMLElement, text: string) => {
      if (!el.isConnected) return hide();
      tip.textContent = text;
      tip.showPopover(); // the top layer: above dialogs and menus
      const a = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
      const beside = !!el.closest('aside') && a.right + GAP + t.width < innerWidth - EDGE;
      const x = beside ? a.right + GAP : a.left + a.width / 2 - t.width / 2;
      const y = beside ? a.top + a.height / 2 - t.height / 2 : a.top - GAP - t.height >= EDGE ? a.top - GAP - t.height : a.bottom + GAP;
      tip.style.left = `${Math.max(EDGE, Math.min(x, innerWidth - t.width - EDGE))}px`;
      tip.style.top = `${Math.max(EDGE, Math.min(y, innerHeight - t.height - EDGE))}px`;
    };
    const aim = (el: HTMLElement, text: string, wait: number) => {
      on = el;
      if (wait) timer = window.setTimeout(() => show(el, text), wait);
      else show(el, text);
    };

    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const f = find(e.target);
      if (f?.el === on && on) return;
      if (!f) return tapped && on?.contains(e.target as Node) ? undefined : hide();
      hide();
      for (let el: HTMLElement | null = f.el; el; el = el.parentElement) if (el.title) { titles.push([el, el.title]); el.removeAttribute('title'); }
      aim(f.el, f.text, Date.now() - closedAt < 300 ? 0 : WAIT);
    };
    const focus = (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (!el.matches(':focus-visible') || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      const f = find(el);
      if (f?.el !== el) return;
      hide();
      aim(el, f.text, 0);
      if (f.text === el.ariaLabel) return;
      given = el.getAttribute('aria-describedby') ?? '';
      el.setAttribute('aria-describedby', tip.id);
    };
    /** A tap on an "i" opens it, also where the card around it is a link. */
    const click = (e: MouseEvent) => {
      const el = (e.target as Element).closest<HTMLElement>('[data-about]');
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const again = on === el && tapped;
      hide();
      if (again) return;
      aim(el, el.dataset.about!, 0);
      tapped = true;
    };
    // A finger "leaves" at every tap; that must not close what the tap itself opens and closes.
    const leave = (e: PointerEvent) => { if (e.pointerType !== 'touch') hide(); };
    const down = (e: PointerEvent) => { if (!(tapped && on?.contains(e.target as Node))) hide(); };
    const key = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).dataset?.about) { e.preventDefault(); e.stopPropagation(); return; }
      if (e.key !== 'Tab' && e.key !== 'Shift') hide();
    };

    const all: [string, EventListener][] = [['pointerover', over as EventListener], ['pointerdown', down as EventListener], ['focusin', focus as EventListener], ['focusout', hide], ['click', click as EventListener], ['keydown', key as EventListener], ['scroll', hide]];
    for (const [name, fn] of all) document.addEventListener(name, fn, true);
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', hide);
    return () => {
      hide();
      for (const [name, fn] of all) document.removeEventListener(name, fn, true);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', hide);
    };
  }, []);
  return <div ref={box} id="tooltip" role="tooltip" popover="manual" className="tooltip pointer-events-none fixed inset-auto m-0 w-max max-w-72 whitespace-pre-line break-words rounded-ctl bg-fg px-2.5 py-1.5 text-xs font-medium normal-case leading-relaxed tracking-normal text-bg shadow-lg" />;
}

/** `text` in one or two plain sentences: what the figure counts, and what it leaves out. */
export function About({ text }: { text: string }) {
  return (
    <span data-about={text} role="img" aria-label="How this is worked out" tabIndex={0} className="relative inline-flex shrink-0 cursor-help rounded-full align-middle text-muted outline-none after:absolute after:-inset-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-brand">
      <Info aria-hidden className="h-3.5 w-3.5" />
    </span>
  );
}
