/**
 * The picture of a guide: a small drawing of the kind of screen it happens on. Drawn here, in the business's own colour (the `--art-…` tokens in globals.css).
 * A film takes its place once a guide has one (`video` in lib/guides.ts).
 */
import type { Drawing } from '@/lib/guides';

const C = { ink: 'var(--art-ink)', paper: 'var(--art-paper)', soft: 'var(--art-soft)', mid: 'var(--art-mid)', brand: 'var(--brand)', on: 'var(--brand-fg)', grey: 'var(--art-grey)', skin: 'var(--art-skin)', box: 'var(--art-box)', boxDark: 'var(--art-box-dark)', sun: 'var(--art-sun)', ok: 'var(--ok)' };
const Line = ({ x, y, w, c = C.grey, h = 5 }: { x: number; y: number; w: number; c?: string; h?: number }) => <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={c} />;
const Tick = ({ x, y, r = 9, c = C.ok }: { x: number; y: number; r?: number; c?: string }) => (
  <g transform={`translate(${x} ${y})`}><circle r={r} fill={c} /><path d={`M${-r * 0.42} 0l${r * 0.32} ${r * 0.34} ${r * 0.54}-${r * 0.62}`} fill="none" stroke={C.paper} strokeWidth={r * 0.26} strokeLinecap="round" strokeLinejoin="round" /></g>
);
const Person = ({ x, y, c, s = 1 }: { x: number; y: number; c: string; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-24 44c0-18 10-28 24-28s24 10 24 28z" fill={c} /><circle r="14" fill={C.skin} /><path d="M-14-1a14 14 0 0 1 28 0c-8-5-20-5-28 0z" fill={C.ink} /></g>
);
const Parcel = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><rect width="44" height="36" rx="3" fill={C.box} /><path d="M0 3a3 3 0 0 1 3-3h38a3 3 0 0 1 3 3v6H0z" fill={C.boxDark} /><rect x="18" width="8" height="16" fill={C.sun} /></g>
);
/** A window with its menu on the left. */
const Screen = ({ children }: { children: React.ReactNode }) => (
  <g>
    <rect x="42" y="26" width="236" height="154" rx="10" fill={C.paper} />
    <path d="M42 36a10 10 0 0 1 10-10h38v154H42z" fill={C.soft} />
    <circle cx="58" cy="42" r="6" fill={C.brand} /><Line x={52} y={62} w={28} c={C.mid} /><Line x={52} y={76} w={22} c={C.mid} /><Line x={52} y={90} w={26} c={C.mid} />
    {children}
  </g>
);
const Phone = ({ x, children }: { x: number; children: React.ReactNode }) => (
  <g transform={`translate(${x} 14)`}><rect width="92" height="176" rx="15" fill={C.ink} /><rect x="5" y="5" width="82" height="170" rx="11" fill={C.paper} /><rect x="34" y="10" width="24" height="4" rx="2" fill={C.ink} />{children}</g>
);

const Bike = () => (
  <><circle cx="80" cy="146" r="24" fill={C.ink} /><circle cx="80" cy="146" r="12" fill={C.grey} /><circle cx="180" cy="146" r="24" fill={C.ink} /><circle cx="180" cy="146" r="12" fill={C.grey} />
    <path d="M80 146 112 116h44l24 30-14-52h-14" fill="none" stroke={C.ink} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><rect x="52" y="66" width="46" height="40" rx="5" fill={C.brand} /><path d="M96 108h36c6-14 18-16 32-12l-8 20h-52z" fill={C.sun} /></>
);
const Shop = () => (
  <><rect x="70" y="72" width="150" height="102" rx="5" fill={C.paper} /><rect x="86" y="104" width="38" height="70" rx="4" fill={C.brand} /><circle cx="116" cy="140" r="3" fill={C.sun} /><rect x="138" y="104" width="66" height="42" rx="4" fill={C.soft} />
    {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${62 + i * 33.2} 38h33.2v36a16.6 16.6 0 0 1-33.2 0z`} fill={i % 2 ? C.paper : C.brand} stroke={C.soft} strokeWidth="1" />)}</>
);
const Note = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}><rect width="104" height="60" rx="7" fill={C.ok} /><circle cx="52" cy="30" r="18" fill={C.paper} opacity=".92" /><text x="52" y="37" textAnchor="middle" fontSize="20" fontWeight="700" fill={C.ink}>₦</text></g>
);

const DRAWINGS: Record<Drawing, () => React.ReactNode> = {
  form: () => (
    <><Screen><Line x={106} y={42} w={62} c={C.ink} h={7} />
      {[62, 88, 114].map((y, i) => <g key={y}><rect x="106" y={y} width="156" height="19" rx="5" fill={C.soft} /><Line x={114} y={y + 7} w={[82, 108, 58][i]} c={C.ink} /></g>)}
      <rect x="198" y="144" width="64" height="20" rx="6" fill={C.brand} /><Line x={214} y={152} w={32} c={C.on} /></Screen><Parcel x={244} y={122} s={1.25} /></>
  ),
  list: () => (
    <Screen><Line x={106} y={42} w={74} c={C.ink} h={7} />
      {[66, 94, 122, 150].map((y, i) => <g key={y}><circle cx="114" cy={y + 6} r="8" fill={[C.brand, C.mid, C.sun, C.mid][i]} /><Line x={130} y={y} w={[58, 44, 66, 50][i]} c={C.ink} /><Line x={130} y={y + 10} w={[80, 70, 54, 72][i]} /><rect x="230" y={y - 1} width="32" height="14" rx="7" fill={[C.ok, C.soft, C.ok, C.sun][i]} /></g>)}</Screen>
  ),
  phone: () => (
    <><Phone x={82}><Line x={14} y={26} w={38} c={C.ink} h={6} />
      {[42, 88].map((y, i) => <g key={y}><rect x="11" y={y} width="70" height="40" rx="7" fill={C.soft} /><Line x={18} y={y + 9} w={[34, 42][i]} c={C.ink} /><Line x={18} y={y + 20} w={50} /><rect x="18" y={y + 28} width="28" height="7" rx="3.5" fill={i ? C.mid : C.brand} /></g>)}
      <rect x="11" y="140" width="70" height="20" rx="7" fill={C.brand} /></Phone>
      <path d="M196 60h60a14 14 0 0 1 14 14v18a14 14 0 0 1-14 14h-44l-16 14v-46a14 14 0 0 1 0-14z" fill={C.ok} /><path d="m216 90 9-9m-13 2-4 4a7 7 0 0 0 10 10l4-4m-2-14 4-4a7 7 0 0 1 10 10l-4 4" fill="none" stroke={C.paper} strokeWidth="4" strokeLinecap="round" /></>
  ),
  money: () => (
    <><g transform="rotate(-7 150 100)"><rect x="74" y="58" width="146" height="78" rx="8" fill={C.mid} /></g>
      <rect x="84" y="62" width="146" height="78" rx="8" fill={C.ok} /><circle cx="157" cy="101" r="23" fill={C.paper} opacity=".92" /><text x="157" y="110" textAnchor="middle" fontSize="26" fontWeight="700" fill={C.ink}>₦</text><circle cx="101" cy="101" r="6" fill={C.paper} opacity=".6" /><circle cx="213" cy="101" r="6" fill={C.paper} opacity=".6" />
      {[0, 1, 2, 3].map((i) => <g key={i}><rect x="236" y={138 - i * 11} width="40" height="12" rx="6" fill={i % 2 ? C.sun : C.boxDark} /></g>)}<Tick x={232} y={62} r={15} c={C.brand} /></>
  ),
  map: () => (
    <><rect x="42" y="26" width="236" height="154" rx="10" fill={C.paper} /><path d="M42 74h236M42 134h236M104 26v154M196 26v154" stroke={C.soft} strokeWidth="13" />
      <path d="M72 154V134h32V74h92v60h50" fill="none" stroke={C.brand} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><circle cx="72" cy="154" r="9" fill={C.ink} />
      {[[104, 100], [196, 74], [246, 134]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><path d="M0 0c-8-10-12-16-12-22a12 12 0 0 1 24 0c0 6-4 12-12 22z" fill={i === 2 ? C.sun : C.brand} stroke={C.paper} strokeWidth="2" /><text y="-17" textAnchor="middle" fontSize="12" fontWeight="700" fill={i === 2 ? C.ink : C.on}>{i + 1}</text></g>)}</>
  ),
  people: () => (
    <><Person x={88} y={88} c={C.mid} s={1.15} /><Person x={232} y={88} c={C.mid} s={1.15} /><rect x="110" y="34" width="100" height="136" rx="12" fill={C.paper} /><Person x={160} y={76} c={C.brand} s={1.2} /><Line x={132} y={138} w={56} c={C.ink} h={7} /><Line x={140} y={152} w={40} /><Tick x={206} y={42} r={14} /></>
  ),
  door: () => (
    <><rect x="58" y="34" width="92" height="140" rx="7" fill={C.brand} /><rect x="72" y="48" width="64" height="46" rx="4" fill={C.paper} opacity=".35" /><circle cx="138" cy="112" r="5" fill={C.sun} /><Parcel x={118} y={136} s={1.1} />
      <rect x="140" y="50" width="136" height="62" rx="13" fill={C.paper} />{['4', '0', '7', '2'].map((n, i) => <g key={i}><rect x={150 + i * 30} y="63" width="25" height="36" rx="6" fill={C.soft} /><text x={162.5 + i * 30} y="88" textAnchor="middle" fontSize="18" fontWeight="600" fill={C.ink}>{n}</text></g>)}<Tick x={274} y={52} r={13} /></>
  ),
  switches: () => (
    <Screen><Line x={106} y={42} w={54} c={C.ink} h={7} />
      {[66, 98, 130].map((y, i) => <g key={y}><Line x={106} y={y} w={[70, 54, 78][i]} c={C.ink} /><Line x={106} y={y + 11} w={96} /><rect x="228" y={y - 2} width="34" height="19" rx="9.5" fill={i === 1 ? C.grey : C.brand} /><circle cx={i === 1 ? 237.5 : 252.5} cy={y + 7.5} r="7" fill={C.paper} /></g>)}</Screen>
  ),
  paper: () => (
    <><rect x="100" y="18" width="120" height="164" rx="7" fill={C.paper} /><circle cx="118" cy="38" r="8" fill={C.brand} /><Line x={164} y={34} w={42} c={C.ink} h={7} />
      {[62, 80, 98].map((y) => <g key={y}><Line x={112} y={y} w={50} /><Line x={184} y={y} w={22} c={C.ink} /></g>)}<path d="M112 116h96" stroke={C.grey} strokeWidth="2" /><Line x={112} y={126} w={30} c={C.ink} h={7} /><rect x="168" y="123" width="38" height="13" rx="4" fill={C.brand} /><Tick x={218} y={160} r={17} /></>
  ),
  message: () => (
    <><path d="M50 40h92a14 14 0 0 1 14 14v62a14 14 0 0 1-14 14H76l-24 18v-20a14 14 0 0 1-14-14V54a14 14 0 0 1 12-14z" fill={C.ok} />{[58, 74, 90, 106].map((y, i) => <Line key={y} x={54} y={y} w={[70, 84, 52, 66][i]} c={C.paper} />)}
      <path d="M166 88h20m-7-8 8 8-8 8" fill="none" stroke={C.ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      {[38, 80, 122].map((y, i) => <g key={y}><rect x="198" y={y} width="86" height="34" rx="7" fill={C.paper} /><circle cx="212" cy={y + 17} r="7" fill={[C.brand, C.sun, C.mid][i]} /><Line x={226} y={y + 9} w={38} c={C.ink} /><Line x={226} y={y + 20} w={48} /></g>)}</>
  ),
  chart: () => (
    <><rect x="42" y="30" width="236" height="32" rx="16" fill={C.paper} /><circle cx="60" cy="46" r="7" fill={C.brand} /><Line x={76} y={43} w={122} c={C.ink} /><rect x="42" y="74" width="236" height="108" rx="10" fill={C.paper} /><Line x={58} y={88} w={100} c={C.ink} />
      {[34, 52, 28, 60, 44].map((h, i) => <rect key={i} x={62 + i * 42} y={170 - h} width="26" height={h} rx="4" fill={i === 3 ? C.brand : C.mid} />)}</>
  ),
  shop: () => (
    <><Shop /><Parcel x={222} y={136} s={1.2} /></>
  ),
  till: () => (
    <><Shop /><Note x={176} y={104} /><Tick x={278} y={108} r={14} c={C.brand} /></>
  ),
  pay: () => (
    <><Person x={102} y={84} c={C.brand} s={1.9} /><Note x={166} y={92} /><path d="M176 66h64m-12-11 12 11-12 11" fill="none" stroke={C.ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" transform="rotate(180 208 66)" /></>
  ),
  parcel: () => (
    <><path d="M60 168c60 0 40-62 100-62s50-44 96-44" fill="none" stroke={C.paper} strokeWidth="9" strokeLinecap="round" strokeDasharray="2 18" /><Parcel x={56} y={82} s={2} /><g transform="translate(256 74) scale(1.7)"><path d="M0 0c-8-10-12-16-12-22a12 12 0 0 1 24 0c0 6-4 12-12 22z" fill={C.brand} /><circle cy="-22" r="5" fill={C.paper} /></g></>
  ),
  bike: () => (
    <><g transform="translate(20 -4)"><Bike /></g><Person x={236} y={70} c={C.brand} s={1.5} /><path d="M190 60h-22m9-9-9 9 9 9" fill="none" stroke={C.ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></>
  ),
  papers: () => (
    <><g transform="rotate(8 220 90)"><rect x="180" y="34" width="84" height="112" rx="7" fill={C.paper} /><Line x={194} y={50} w={44} c={C.ink} h={7} /><Line x={194} y={68} w={56} /><Line x={194} y={80} w={46} /><Tick x={242} y={122} r={13} /></g>
      <Bike /></>
  ),
};

export function GuideArt({ drawing, className = '' }: { drawing: Drawing; className?: string }) {
  const Art = DRAWINGS[drawing];
  return <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden className={`art block w-full bg-[var(--art-ground)] ${className}`}><Art /></svg>;
}
