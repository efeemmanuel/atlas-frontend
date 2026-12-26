/**
 * What Atlas does, in three small moving drawings beside the sign-in and sign-up forms: add a delivery, follow the rider, hand it over with a code.
 * Drawn here (no pictures to load); the colours are the `--art-…` tokens and the movement the `art-…` classes, both in globals.css.
 */
'use client';
import { Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { motionAllowed } from '@/lib/appearance';

const F = { ink: 'var(--art-ink)', paper: 'var(--art-paper)', soft: 'var(--art-soft)', mid: 'var(--art-mid)', brand: 'var(--brand)', skin: 'var(--art-skin)', box: 'var(--art-box)', boxDark: 'var(--art-box-dark)', sun: 'var(--art-sun)', ground: 'var(--art-ground)', grey: 'var(--art-grey)', ok: 'var(--ok)', far: 'var(--art-far)' };

/** A cardboard box with tape and a label. */
const Parcel = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect width="96" height="78" rx="6" fill={F.box} />
    <path d="M0 6a6 6 0 0 1 6-6h84a6 6 0 0 1 6 6v14H0z" fill={F.boxDark} />
    <rect x="40" width="16" height="34" fill={F.sun} />
    <rect x="12" y="44" width="38" height="24" rx="3" fill={F.paper} />
    <path d="M18 52h26M18 60h16" stroke={F.ink} strokeWidth="3" strokeLinecap="round" />
  </g>
);

/** The place on a map. */
const Pin = ({ x, y, fill, s = 1 }: { x: number; y: number; fill: string; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M0 0c-10-13-15-20-15-28a15 15 0 0 1 30 0c0 8-5 15-15 28z" fill={fill} /><circle cy="-28" r="5.5" fill={F.paper} /></g>
);

function AddIt() {
  const row = (y: number, w: number, dot: string, i: number) => (
    <g key={y}>
      <rect x="150" y={y} width="152" height="42" rx="10" fill={F.soft} />
      <circle cx="168" cy={y + 21} r="6" fill={dot} />
      <path className={`art-write art-d${i}`} pathLength={1} d={`M184 ${y + 21}h${w}`} stroke={F.ink} strokeWidth="6" strokeLinecap="round" />
    </g>
  );
  return (
    <>
      <ellipse cx="250" cy="352" rx="190" ry="12" fill={F.ground} />
      <rect x="130" y="34" width="192" height="318" rx="28" fill={F.ink} />
      <rect x="138" y="42" width="176" height="302" rx="21" fill={F.paper} />
      <rect x="200" y="50" width="52" height="8" rx="4" fill={F.ink} />
      <path d="M152 84h74" stroke={F.ink} strokeWidth="8" strokeLinecap="round" />
      <path d="M152 102h44" stroke={F.grey} strokeWidth="6" strokeLinecap="round" />
      {row(120, 92, F.brand, 1)}
      {row(172, 70, F.sun, 2)}
      {row(224, 84, F.grey, 3)}
      <g className="art-press">
        <rect x="150" y="284" width="152" height="42" rx="12" fill={F.brand} />
        <path className="art-write art-d4" pathLength={1} d="m214 305 9 9 17-18" fill="none" stroke="var(--brand-fg)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g className="art-drop"><Parcel x={286} y={240} s={1.42} /></g>
    </>
  );
}

/** The rider: the wheels turn, the street goes by. */
function OnTheWay() {
  const house = (x: number, y: number, w: number, fill: string, cols: number, rows: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={w} height={300 - y} rx="4" fill={fill} />
      {Array.from({ length: cols * rows }, (_, i) => <rect key={i} x={x + 14 + (i % cols) * ((w - 28 + 12) / cols)} y={y + 18 + Math.floor(i / cols) * 32} width="12" height="16" rx="2" fill={F.paper} opacity=".8" />)}
    </g>
  );
  const street = (at: number) => (
    <g key={at} transform={`translate(${at} 0)`}>
      {house(10, 170, 84, F.mid, 2, 3)}{house(104, 214, 70, F.far, 2, 2)}{house(250, 150, 78, F.mid, 2, 4)}{house(338, 200, 96, F.far, 3, 2)}
      <path d="M212 300v-58" stroke={F.boxDark} strokeWidth="7" strokeLinecap="round" /><circle cx="212" cy="226" r="28" fill={F.brand} opacity=".55" /><circle cx="196" cy="242" r="17" fill={F.brand} opacity=".55" />
      <path d="M470 300v-46" stroke={F.boxDark} strokeWidth="7" strokeLinecap="round" /><circle cx="470" cy="240" r="24" fill={F.brand} opacity=".55" />
    </g>
  );
  const wheel = (cx: number) => (
    <g>
      <circle cx={cx} cy="314" r="31" fill={F.ink} /><circle cx={cx} cy="314" r="19" fill={F.grey} />
      <g className="art-spin" style={{ transformOrigin: `${cx}px 314px` }}><path d={`M${cx - 18} 314h36M${cx} 296v36`} stroke={F.ink} strokeWidth="3" /></g>
      <circle cx={cx} cy="314" r="6" fill={F.ink} />
    </g>
  );
  return (
    <>
      <defs>
        <linearGradient id="art-sides"><stop offset="0" stopColor="black" /><stop offset=".14" stopColor="white" /><stop offset=".86" stopColor="white" /><stop offset="1" stopColor="black" /></linearGradient>
        <mask id="art-street-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="500" height="380"><rect width="500" height="380" fill="url(#art-sides)" /></mask>
      </defs>
      <circle cx="104" cy="112" r="30" fill={F.sun} />
      <g mask="url(#art-street-mask)">
        <g className="art-street">{street(0)}{street(500)}</g>
        <rect y="300" width="500" height="64" fill={F.ground} />
        <path className="art-road" d="M0 353h600" stroke={F.paper} strokeWidth="5" strokeDasharray="34 26" strokeLinecap="round" />
      </g>
      {/* rides in, then speeds up and slows down; the wheels stay on the road while the bike and the rider bounce, each in their own time */}
      <g className="art-arrive"><g className="art-drive">
        <ellipse cx="248" cy="347" rx="112" ry="7" fill={F.ink} opacity=".18" />
        {[[70, 214, 34], [52, 250, 46], [78, 288, 28]].map(([x, y, w], i) => <path key={y} className={`art-wind art-w${i}`} d={`M${x} ${y}h${w}`} stroke={F.paper} strokeWidth="5" strokeLinecap="round" />)}
        {[0, 1, 2].map((i) => <circle key={i} className={`art-puff art-w${i}`} cx="126" cy="318" r="7" fill={F.grey} />)}
        {wheel(172)}{wheel(326)}
        <g className="art-bike">
          {/* the box on the back */}
          <rect x="116" y="196" width="78" height="68" rx="9" fill={F.brand} /><path d="M116 216h78" stroke={F.ink} strokeOpacity=".25" strokeWidth="4" />
          <rect x="142" y="230" width="26" height="18" rx="3" fill={F.paper} />
          {/* the motorcycle */}
          <path d="M172 314 216 286h54l-18 28z" fill={F.grey} /><path d="M208 314h50" stroke={F.ink} strokeWidth="9" strokeLinecap="round" />
          <path d="M132 268h108c10 0 14-4 20-12 6-7 16-10 28-8l14 3-8 30c-2 7-8 10-15 10h-83c-16 0-20-12-32-12h-32z" fill={F.ink} />
          <path d="M240 262c6-12 20-18 36-16l22 3-6 22c-12 6-38 4-52-9z" fill={F.sun} />
          <path d="m326 314-30-92" stroke={F.ink} strokeWidth="8" strokeLinecap="round" /><path d="M300 278a34 34 0 0 1 52 8" fill="none" stroke={F.ink} strokeWidth="7" strokeLinecap="round" />
          <path d="m296 222-20-6" stroke={F.ink} strokeWidth="7" strokeLinecap="round" /><path d="M298 228h16a9 9 0 0 1 0 20h-10z" fill={F.paper} stroke={F.ink} strokeWidth="4" />
        </g>
        <g className="art-body">
          {/* the rider */}
          <path d="M222 256c14 2 30 0 40 4l-8 42" fill="none" stroke={F.ink} strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" /><path d="M222 256c14 2 30 0 40 4l-8 38" fill="none" stroke={F.mid} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M248 308h26" stroke={F.paper} strokeWidth="12" strokeLinecap="round" />
          <path d="M204 262c-4-34 4-62 24-74 14-8 28 0 28 16 0 20-8 34-12 58z" fill={F.brand} />
          <path d="m236 200 16 26 26-8" fill="none" stroke={F.skin} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" /><path d="m234 198 14 23" stroke={F.brand} strokeWidth="18" strokeLinecap="round" />
          <path d="M238 176h20v14h-20z" fill={F.skin} />
          <circle cx="250" cy="158" r="25" fill={F.sun} /><path d="M258 147h14.5a25 25 0 0 1 0 22H258a6 6 0 0 1-6-6v-10a6 6 0 0 1 6-6z" fill={F.ink} />
        </g>
      </g></g>
      {/* where it goes */}
      <g transform="translate(24 -66)"><g className="art-float"><rect x="286" y="96" width="150" height="58" rx="16" fill={F.paper} /><Pin x={312} y={144} fill={F.brand} s={0.85} /><path d="M338 116h74" stroke={F.ink} strokeWidth="7" strokeLinecap="round" /><path d="M338 134h74" stroke={F.soft} strokeWidth="7" strokeLinecap="round" /><path className="art-along" pathLength={1} d="M338 134h74" stroke={F.brand} strokeWidth="7" strokeLinecap="round" /></g></g>
    </>
  );
}

function AtTheDoor() {
  return (
    <>
      <rect x="40" y="70" width="230" height="272" rx="6" fill={F.soft} />
      <path d="M26 82 40 44h230l14 38z" fill={F.mid} />
      <rect x="70" y="140" width="104" height="202" rx="8" fill={F.brand} /><rect x="86" y="158" width="72" height="62" rx="5" fill={F.paper} opacity=".35" /><rect x="86" y="236" width="72" height="84" rx="5" fill={F.ink} opacity=".14" /><circle cx="160" cy="250" r="5" fill={F.sun} />
      <rect x="196" y="150" width="52" height="60" rx="5" fill={F.paper} /><path d="M222 150v60M196 180h52" stroke={F.mid} strokeWidth="4" />
      <rect x="20" y="342" width="460" height="12" rx="6" fill={F.ground} />
      <g className="art-drop"><Parcel x={150} y={252} s={1.16} /></g>
      {/* the code, box by box */}
      <g>
        <rect x="246" y="92" width="216" height="104" rx="20" fill={F.paper} />
        {['4', '0', '7', '2'].map((n, i) => (
          <g key={i}>
            <rect x={264 + i * 46} y="116" width="40" height="56" rx="10" fill={F.soft} />
            <text className={`art-pop art-d${i + 1}`} x={284 + i * 46} y="153" textAnchor="middle" fontSize="26" fontWeight="600" fill={F.ink} style={{ transformOrigin: `${284 + i * 46}px 144px` }}>{n}</text>
          </g>
        ))}
        <g className="art-pop art-d5" style={{ transformOrigin: '458px 98px' }}><circle cx="458" cy="98" r="20" fill={F.ok} /><path d="m449 98 7 7 12-13" fill="none" stroke={F.paper} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></g>
      </g>
      {/* the money, counted */}
      <g className="art-note art-d5">
        <rect x="318" y="262" width="136" height="70" rx="8" fill={F.mid} /><rect x="308" y="250" width="136" height="70" rx="8" fill={F.ok} />
        <circle cx="376" cy="285" r="20" fill={F.paper} opacity=".9" /><text x="376" y="293" textAnchor="middle" fontSize="23" fontWeight="700" fill={F.ink}>₦</text>
        <circle cx="324" cy="285" r="5" fill={F.paper} opacity=".6" /><circle cx="428" cy="285" r="5" fill={F.paper} opacity=".6" />
      </g>
    </>
  );
}

const SLIDES = [
  { Art: AddIt, title: 'Add a delivery', text: 'Who sends it, where it goes and who pays.' },
  { Art: OnTheWay, title: 'Follow the rider', text: 'You and your client see where it is.' },
  { Art: AtTheDoor, title: 'Hand it over with a code', text: 'You know it arrived, and who has the money.' },
];
const EVERY = 6500;

export function AtlasInThree() {
  const [at, setAt] = useState(0);
  const [plays, setPlays] = useState(false);
  const [held, setHeld] = useState(false);
  // Decided in the browser: the server can't know whether somebody's device asks for less movement.
  useEffect(() => { const t = setTimeout(() => setPlays(motionAllowed())); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!plays || held) return;
    const t = setTimeout(() => setAt((at + 1) % SLIDES.length), EVERY);
    return () => clearTimeout(t);
  }, [plays, held, at]);
  return (
    <section aria-roledescription="carousel" aria-label="How Atlas works, in 3 steps" className="w-full max-w-lg xl:max-w-xl" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>
      <div className="grid overflow-hidden">
        {SLIDES.map(({ Art, title, text }, i) => (
          <div key={title} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}`} aria-hidden={i !== at}
            className={`col-start-1 row-start-1 text-center transition duration-500 ease-out ${i === at ? 'opacity-100' : `pointer-events-none opacity-0 ${i < at ? '-translate-x-8' : 'translate-x-8'}`}`}>
            <svg viewBox="0 0 500 380" className="art w-full" aria-hidden key={i === at ? 'on' : 'off'}><Art /></svg>
            <p className="mt-6 text-2xl font-semibold tracking-tight text-fg">{title}</p>
            <p className="mt-1.5 text-base text-muted">{text}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-center gap-1">
        {SLIDES.map((s, i) => (
          <button key={s.title} type="button" onClick={() => setAt(i)} aria-label={s.title} aria-current={i === at || undefined} className="group flex h-8 items-center rounded-full px-1 outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <span className={`h-2 rounded-full transition-all duration-300 ${i === at ? 'w-7 bg-brand' : 'w-2 bg-fg/25 group-hover:bg-fg/45'}`} />
          </button>
        ))}
        <button type="button" onClick={() => setPlays(!plays)} aria-label={plays ? 'Pause' : 'Play'} className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-brand">
          {plays ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
      </div>
    </section>
  );
}
