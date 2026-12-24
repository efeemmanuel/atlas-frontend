/**
 * The 3D packs a business can choose from (Appearance), besides City yard, which is in scenes.tsx.
 *   harbour    a quay with a ship, a crane lifting containers, stacks and lorries
 *   dispatch   a small town: riders on bikes, shops, homes with delivery pins
 *   night      the yard after dark: lit windows, street lamps, headlights
 *   hologram   see-through shapes in the brand colour with glowing edges
 *   toys       chunky, shiny building blocks in bright colours
 * Every shape is built from Box, Tube and Ball below, which draw themselves in the pack's own style.
 * Drawn in code; no downloaded models.
 */
'use client';
import { ContactShadows, Edges, OrthographicCamera, RoundedBox } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ScenePack } from '@/lib/appearance';
import { Driving, useLoop } from './parts';
import type { ModelKind } from './scenes';

export type DrawnPack = Exclude<ScenePack, 'city'>;
type V3 = [number, number, number];
const Look = createContext<{ pack: DrawnPack; brand: string; motion: boolean }>({ pack: 'harbour', brand: '#0f766e', motion: true });
const useLook = () => useContext(Look);

// ================================================================== shapes

/** c: its colour. glow: lit from inside (windows, lamps); plain in daylight. */
function Skin({ c, glow = false }: { c: string; glow?: boolean }) {
  const { pack, brand } = useLook();
  if (pack === 'hologram') return <meshBasicMaterial color={brand} transparent opacity={glow ? 0.55 : 0.12} depthWrite={false} />;
  if (pack === 'night') return glow
    ? <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1.5} toneMapped={false} />
    : <meshStandardMaterial color={new THREE.Color(c).lerp(new THREE.Color('#1c2748'), 0.62)} roughness={0.7} />;
  if (pack === 'toys') return <meshPhysicalMaterial color={c} roughness={0.35} clearcoat={0.7} clearcoatRoughness={0.25} />;
  return <meshStandardMaterial color={c} roughness={0.7} />;
}
function Lines() {
  const { pack, brand } = useLook();
  return pack === 'hologram' ? <Edges threshold={20} color={brand} /> : null;
}
interface Shape { at?: V3; turn?: V3; c: string; glow?: boolean }
function Box({ size, at, turn, c, glow }: Shape & { size: V3 }) {
  const { pack } = useLook();
  const least = Math.min(...size);
  if (pack === 'toys' && least > 0.1) return <RoundedBox args={size} radius={Math.min(0.09, least / 3)} smoothness={3} position={at} rotation={turn} castShadow receiveShadow><Skin c={c} glow={glow} /></RoundedBox>;
  return <mesh position={at} rotation={turn} castShadow={pack !== 'hologram'} receiveShadow={pack !== 'hologram'}><boxGeometry args={size} /><Skin c={c} glow={glow} /><Lines /></mesh>;
}
/** A cylinder, or a cone when top is 0. */
function Tube({ r, top = r, h, sides = 18, at, turn, c, glow }: Shape & { r: number; top?: number; h: number; sides?: number }) {
  return <mesh position={at} rotation={turn} castShadow><cylinderGeometry args={[top, r, h, sides]} /><Skin c={c} glow={glow} /><Lines /></mesh>;
}
function Ball({ r, at, c, glow }: Shape & { r: number }) {
  return <mesh position={at} castShadow><sphereGeometry args={[r, 18, 14]} /><Skin c={c} glow={glow} /></mesh>;
}

const LIT = '#ffd58a';
const BRIGHT = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'];
const BOXES = ['#c2410c', '#0369a1', '#15803d', '#b45309', '#7c3aed'];

// ================================================================== models

function Wheels({ x, z, r = 0.19 }: { x: number; z: number[]; r?: number }) {
  return <>{z.flatMap((k) => [-x, x].map((s) => <Tube key={`${s}${k}`} r={r} h={0.14} at={[s, r, k]} turn={[0, 0, Math.PI / 2]} c="#22262e" />))}</>;
}
/** Headlights: a glow in front after dark, and faint light in the hologram. */
function Beams({ x, y, z }: { x: number; y: number; z: number }) {
  const { pack } = useLook();
  return (
    <>
      {[-x, x].map((s) => <Box key={s} size={[0.16, 0.12, 0.04]} at={[s, y, z]} c="#fff3c4" glow />)}
      {pack === 'night' && <mesh position={[0, 0.03, z + 1.1]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.75, 24]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>}
    </>
  );
}
function Container({ at, turn, c }: { at?: V3; turn?: V3; c: string }) {
  return (
    <group position={at} rotation={turn}>
      <Box size={[0.5, 0.42, 1.15]} at={[0, 0.21, 0]} c={c} />
      {[-0.42, -0.21, 0, 0.21, 0.42].map((z) => <Box key={z} size={[0.52, 0.34, 0.03]} at={[0, 0.21, z]} c="#ffffff" />)}
    </group>
  );
}
function Lorry({ load }: { load?: string }) {
  const { pack, brand } = useLook();
  return (
    <group scale={pack === 'toys' ? 0.4 : 0.34}>
      {pack === 'harbour'
        ? <><Box size={[0.95, 0.12, 2.5]} at={[0, 0.38, -0.4]} c="#3b4250" /><group position={[0, 0.44, -0.4]} scale={[1.9, 1.9, 1.95]}><Container c={load ?? brand} /></group></>
        : <Box size={[1, pack === 'toys' ? 0.95 : 1.1, pack === 'toys' ? 1.7 : 2.4]} at={[0, 0.85, pack === 'toys' ? -0.25 : -0.4]} c={pack === 'toys' ? (load ?? '#f59e0b') : '#f1f4f8'} />}
      <Box size={[1, 0.95, 0.85]} at={[0, 0.7, 1.25]} c={brand} />
      <Box size={[0.8, 0.34, 0.04]} at={[0, 0.88, 1.69]} c={pack === 'night' ? LIT : '#1b2333'} glow={pack === 'night'} />
      <Beams x={0.34} y={0.45} z={1.69} />
      <Wheels x={0.5} z={pack === 'toys' ? [1.15, -0.7] : [1.2, 0.1, -1.2]} r={pack === 'toys' ? 0.27 : 0.2} />
    </group>
  );
}
function Minivan({ c }: { c?: string }) {
  const { pack, brand } = useLook();
  return (
    <group scale={pack === 'toys' ? 0.38 : 0.32}>
      <Box size={[0.95, 0.82, 1.75]} at={[0, 0.6, 0]} c={c ?? brand} />
      <Box size={[0.76, 0.32, 0.03]} at={[0, 0.76, 0.89]} c={pack === 'night' ? LIT : '#1b2333'} glow={pack === 'night'} />
      <Beams x={0.32} y={0.42} z={0.89} />
      <Wheels x={0.46} z={[0.55, -0.55]} />
    </group>
  );
}
/** A rider on a motorbike with a delivery box. */
function Bike({ c }: { c?: string }) {
  const { brand } = useLook();
  return (
    <group scale={0.34}>
      {[0.62, -0.62].map((z) => <Tube key={z} r={0.3} h={0.12} at={[0, 0.3, z]} turn={[0, 0, Math.PI / 2]} c="#22262e" />)}
      <Box size={[0.24, 0.22, 1]} at={[0, 0.5, 0]} c={c ?? brand} />
      <Tube r={0.04} h={0.6} at={[0, 0.72, 0.56]} turn={[-0.35, 0, 0]} c="#59616f" />
      <Tube r={0.035} h={0.62} at={[0, 0.98, 0.46]} turn={[0, 0, Math.PI / 2]} c="#59616f" />
      <Box size={[0.62, 0.56, 0.56]} at={[0, 0.96, -0.58]} c={brand} />
      <Box size={[0.64, 0.1, 0.58]} at={[0, 1.04, -0.58]} c="#ffffff" />
      <Box size={[0.36, 0.58, 0.28]} at={[0, 0.94, -0.04]} turn={[0.16, 0, 0]} c="#30405e" />
      {[-0.23, 0.23].map((x) => <Box key={x} size={[0.11, 0.11, 0.5]} at={[x, 1.02, 0.22]} c="#30405e" />)}
      <Ball r={0.2} at={[0, 1.42, 0.04]} c={c ?? brand} />
      <Beams x={0} y={0.74} z={0.72} />
    </group>
  );
}
function Shed({ at, s = 1 }: { at?: V3; s?: number }) {
  const { pack, brand } = useLook();
  const lit = pack === 'night' || pack === 'hologram';
  return (
    <group position={at} scale={s}>
      <Box size={[2, 0.9, 1.3]} at={[0, 0.45, 0]} c={pack === 'toys' ? '#fde68a' : '#e9edf2'} />
      <Tube r={0.68} h={2.04} sides={pack === 'toys' ? 20 : 3} at={[0, pack === 'toys' ? 0.75 : 0.98, 0]} turn={[0, 0, Math.PI / 2]} c={pack === 'toys' ? brand : '#a9afb9'} />
      {[-0.6, 0, 0.6].map((x) => <Box key={x} size={[0.42, 0.5, 0.03]} at={[x, 0.27, 0.66]} c={lit ? LIT : '#5d6675'} glow={lit} />)}
      <Box size={[2.02, 0.09, 0.03]} at={[0, 0.72, 0.67]} c={brand} glow={lit} />
    </group>
  );
}
function Shop({ at, s = 1, c, turn }: { at?: V3; s?: number; c?: string; turn?: V3 }) {
  const { pack, brand } = useLook();
  return (
    <group position={at} scale={s} rotation={turn}>
      <Box size={[0.95, 0.7, 0.75]} at={[0, 0.35, 0]} c={pack === 'toys' ? '#bfdbfe' : '#f4efe6'} />
      <Box size={[1.02, 0.08, 0.82]} at={[0, 0.74, 0]} c={pack === 'toys' ? '#ef4444' : '#8f98a6'} />
      <Box size={[0.98, 0.05, 0.28]} at={[0, 0.5, 0.48]} turn={[0.45, 0, 0]} c={c ?? brand} />
      <Box size={[0.42, 0.3, 0.03]} at={[-0.2, 0.24, 0.385]} c={pack === 'night' ? LIT : '#9fb4cf'} glow={pack === 'night'} />
      <Box size={[0.2, 0.4, 0.03]} at={[0.26, 0.2, 0.385]} c="#4b5563" />
    </group>
  );
}
function Home({ at, pin = false, roof = '#d9705f', delay = 0 }: { at: V3; pin?: boolean; roof?: string; delay?: number }) {
  const { brand, motion } = useLook();
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (motion && ref.current) ref.current.position.y = 1.2 + Math.sin(clock.elapsedTime * 2 + delay) * 0.08;
  });
  return (
    <group position={at}>
      <Box size={[0.6, 0.46, 0.55]} at={[0, 0.23, 0]} c="#fbf3e6" />
      <Tube r={0.52} top={0} h={0.36} sides={4} at={[0, 0.64, 0]} turn={[0, Math.PI / 4, 0]} c={roof} />
      <Box size={[0.14, 0.26, 0.02]} at={[0, 0.13, 0.285]} c="#6b4f3a" />
      {pin && <group ref={ref} position={[0, 1.2, 0]}><Ball r={0.15} c={brand} glow /><Tube r={0} top={0.1} h={0.24} at={[0, -0.18, 0]} c={brand} /></group>}
    </group>
  );
}
function Block({ at, h, w = 0.85, c = '#dbe1ea' }: { at: V3; h: number; w?: number; c?: string }) {
  const { pack } = useLook();
  const rows = Math.floor(h / 0.36);
  return (
    <group position={at}>
      <Box size={[w, h, w]} at={[0, h / 2, 0]} c={c} />
      {Array.from({ length: rows }).flatMap((_, i) => [-0.26, 0, 0.26].flatMap((x, k) => {
        const on = (i * 3 + k * 5 + Math.round(h * 10)) % 4 !== 0;
        const lit = pack === 'night' && on;
        return [0, 1].map((side) => <Box key={`${i}${k}${side}`} size={side ? [0.02, 0.18, 0.16] : [0.16, 0.18, 0.02]} at={side ? [w / 2 + 0.005, 0.26 + i * 0.36, x * w * 1.15] : [x * w * 1.15, 0.26 + i * 0.36, w / 2 + 0.005]} c={lit ? LIT : '#8ea3c0'} glow={lit} />);
      }))}
    </group>
  );
}
function Tree({ at, s = 1 }: { at: V3; s?: number }) {
  const { pack } = useLook();
  return (
    <group position={at} scale={s}>
      <Tube r={0.05} h={0.26} at={[0, 0.13, 0]} sides={8} c="#7a5b43" />
      {pack === 'toys' ? <Ball r={0.27} at={[0, 0.46, 0]} c="#22c55e" /> : <Tube r={0.2} top={0} h={0.55} sides={9} at={[0, 0.5, 0]} c="#34a583" />}
    </group>
  );
}
function Lamp({ at }: { at: V3 }) {
  const { pack } = useLook();
  return (
    <group position={at}>
      <Tube r={0.025} h={0.95} at={[0, 0.47, 0]} sides={8} c="#6b7280" />
      <Ball r={0.08} at={[0, 0.97, 0]} c={LIT} glow />
      {pack === 'night' && <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.6, 28]} /><meshBasicMaterial color={LIT} transparent opacity={0.13} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>}
    </group>
  );
}
function Package({ at, s = 1, c = '#d9a464' }: { at?: V3; s?: number; c?: string }) {
  const { pack, brand } = useLook();
  return (
    <group position={at} scale={s}>
      <Box size={[0.5, 0.38, 0.44]} at={[0, 0.19, 0]} c={pack === 'toys' ? '#f59e0b' : c} />
      <Box size={[0.09, 0.39, 0.45]} at={[0, 0.192, 0]} c={pack === 'toys' ? brand : '#b98642'} />
    </group>
  );
}
/** A gantry crane over the quay; its load travels out over the water and back. */
function Crane({ at, load }: { at: V3; load: string }) {
  const { brand, motion } = useLook();
  const hook = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!motion || !hook.current) return;
    const t = clock.elapsedTime * 0.35;
    hook.current.position.z = -0.6 + Math.sin(t) * 1.5;
    hook.current.position.y = -0.55 - Math.abs(Math.cos(t)) * 0.45;
  });
  return (
    <group position={at}>
      {[-0.55, 0.55].flatMap((x) => [0, 1.1].map((z) => <Box key={`${x}${z}`} size={[0.11, 2.3, 0.11]} at={[x, 1.15, z]} c={brand} />))}
      {[-0.55, 0.55].map((x) => <Box key={x} size={[0.1, 0.12, 4.6]} at={[x, 2.32, -0.5]} c={brand} />)}
      {[-2.7, 0.55, 1.7].map((z) => <Box key={z} size={[1.2, 0.1, 0.1]} at={[0, 2.32, z]} c={brand} />)}
      <Box size={[0.5, 0.4, 0.5]} at={[0, 2.6, 1.1]} c="#f1f4f8" />
      <group ref={hook} position={[0, -0.8, -0.6]}>
        {[-0.18, 0.18].map((x) => <Box key={x} size={[0.02, 1.3, 0.02]} at={[x, 2.45, 0]} c="#4b5563" />)}
        <Container at={[0, 1.4, 0]} c={load} turn={[0, Math.PI / 2, 0]} />
      </group>
    </group>
  );
}
function Ship({ at, s = 1 }: { at?: V3; s?: number }) {
  const { brand, motion } = useLook();
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!motion || !ref.current) return;
    ref.current.position.y = Math.sin(clock.elapsedTime * 0.9) * 0.05;
    ref.current.rotation.x = Math.sin(clock.elapsedTime * 0.7) * 0.012;
  });
  return (
    <group position={at} scale={s}>
      <group ref={ref}>
        <Box size={[5.6, 0.62, 1.6]} at={[0, 0.2, 0]} c="#27354f" />
        <Box size={[5.62, 0.12, 1.62]} at={[0, 0.02, 0]} c={brand} />
        <Tube r={0.8} h={0.62} sides={3} at={[3.05, 0.2, 0]} turn={[0, Math.PI / 6, 0]} c="#27354f" />
        <Box size={[0.75, 1.35, 1.3]} at={[-2.25, 1.15, 0]} c="#f1f4f8" />
        <Box size={[0.03, 0.2, 1.1]} at={[-1.86, 1.55, 0]} c="#1b2333" />
        <Tube r={0.15} h={0.5} at={[-2.4, 2.05, 0]} c={brand} />
        {[-1.2, -0.62, -0.04, 0.54, 1.12, 1.7].flatMap((x, i) => [0, 1].filter((k) => k === 0 || i % 3 !== 2).map((k) => <Container key={`${x}${k}`} at={[x, 0.51 + k * 0.43, 0]} c={BOXES[(i + k * 2) % 5]} />))}
      </group>
    </group>
  );
}

// =================================================================== scenes

function Ground({ w, d, c }: { w: number; d: number; c: string }) {
  const { pack } = useLook();
  if (pack === 'hologram') return <gridHelper args={[Math.max(w, d), 18, '#88aabb', '#88aabb']} position={[0, 0, 0]} material-transparent material-opacity={0.22} />;
  return <RoundedBox args={[w, 0.25, d]} radius={0.12} position={[0, -0.125, 0]} receiveShadow><Skin c={c} /></RoundedBox>;
}
function Track({ curve, width = 0.85 }: { curve: THREE.CatmullRomCurve3; width?: number }) {
  const { pack, brand } = useLook();
  const { road, dots } = useMemo(() => {
    const road = new THREE.TubeGeometry(curve, 140, width / 2, 2, true);
    road.scale(1, 0.02, 1);
    return { road, dots: curve.getSpacedPoints(56) };
  }, [curve, width]);
  useEffect(() => () => road.dispose(), [road]);
  return (
    <group>
      <mesh geometry={road} receiveShadow>{pack === 'hologram' ? <meshBasicMaterial color={brand} transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} /> : <meshStandardMaterial color={pack === 'night' ? '#141b2e' : pack === 'toys' ? '#64748b' : '#8b919b'} roughness={0.95} />}</mesh>
      {dots.map((p, i) => i % 2 === 0 && <mesh key={i} position={[p.x, p.y + 0.02, p.z]}><boxGeometry args={[0.11, 0.01, 0.11]} /><meshBasicMaterial color={pack === 'hologram' ? brand : pack === 'night' ? '#6b7690' : '#f3f5f8'} /></mesh>)}
    </group>
  );
}

function Harbour() {
  const loop = useLoop(9.4, 2.5, 0.9);
  const { motion } = useLook();
  const water = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (motion && water.current) water.current.position.y = -0.24 + Math.sin(clock.elapsedTime * 0.8) * 0.02;
  });
  return (
    <group position={[0, -0.3, 0.6]}>
      <group position={[0, 0, 1.4]}><Ground w={11} d={4.4} c="#cfd5de" /></group>
      <mesh ref={water} position={[0, -0.24, -2.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[11, 3.4]} /><meshStandardMaterial color="#3d9cc4" roughness={0.25} metalness={0.25} /></mesh>
      <Ship at={[0.2, -0.3, -2]} />
      <Crane at={[-2.4, 0, -0.45]} load={BOXES[0]} />
      <Crane at={[1.6, 0, -0.45]} load={BOXES[1]} />
      <group position={[0, 0, 2]}>
        <Track curve={loop} />
        {[-2.9, -2.3, -1.7, 1.4, 2, 2.6].flatMap((x, i) => [0, 1, 2].slice(0, 1 + ((i * 2) % 3)).map((k) => <Container key={`${x}${k}`} at={[x, k * 0.43, 0]} c={BOXES[(i + k) % 5]} />))}
        <Shed at={[-0.1, 0, 0]} s={0.7} />
        <Driving curve={loop} speed={0.035}><Lorry load={BOXES[2]} /></Driving>
        <Driving curve={loop} speed={0.035} offset={0.36}><Lorry load={BOXES[3]} /></Driving>
        <Driving curve={loop} speed={0.035} offset={0.7}><Lorry load={BOXES[1]} /></Driving>
      </group>
    </group>
  );
}

function Town() {
  const outer = useLoop(8.8, 5.2, 1.2);
  const inner = useLoop(4, 1.9, 0.6);
  const { brand } = useLook();
  return (
    <group position={[0, -0.4, 0]}>
      <Ground w={10.4} d={6.8} c="#d9e6d3" />
      <Track curve={outer} width={0.75} />
      <Track curve={inner} width={0.55} />
      <Shed at={[0, 0, 0]} s={0.55} />
      <Shop at={[-3, 0, -1.2]} /><Shop at={[-3.1, 0, 0.3]} c="#e0a21b" /><Shop at={[3, 0, -1.3]} c="#d9705f" />
      <Home at={[-1.2, 0, -1.6]} pin /><Home at={[0.1, 0, -1.7]} roof="#6f8fb8" /><Home at={[1.4, 0, -1.6]} pin delay={1} roof="#c98a3d" />
      <Home at={[3, 0, 0.2]} pin delay={2} /><Home at={[3, 0, 1.4]} roof="#6f8fb8" /><Home at={[-3, 0, 1.5]} pin delay={3} roof="#6f8fb8" />
      <Home at={[-0.9, 0, 1.6]} roof="#c98a3d" /><Home at={[0.7, 0, 1.65]} pin delay={4} />
      {[[-2.1, -1.7], [2.2, -1.7], [2.2, 1.7], [-2, 1.7], [4.8, 3], [-4.8, -3], [4.8, -3], [-4.8, 3]].map(([x, z]) => <Tree key={`${x}${z}`} at={[x, 0, z]} />)}
      {[0, 0.22, 0.48, 0.74].map((o, i) => <Driving key={o} curve={outer} speed={0.045} offset={o}><group scale={1.25}><Bike c={i % 2 ? '#e0a21b' : brand} /></group></Driving>)}
      <Driving curve={outer} speed={0.045} offset={0.88}><Minivan c="#f1f4f8" /></Driving>
      {[0.1, 0.6].map((o) => <Driving key={o} curve={inner} speed={0.07} offset={o}><group scale={1.2}><Bike /></group></Driving>)}
    </group>
  );
}

function Yard({ ground }: { ground: string }) {
  const loop = useLoop(8.6, 5, 1.2);
  const { pack } = useLook();
  const toys = pack === 'toys';
  return (
    <group position={[0, -0.4, 0]}>
      <Ground w={10.2} d={6.6} c={ground} />
      <Track curve={loop} />
      <Shed at={[-1.5, 0, 0.2]} s={1.15} />
      <Shop at={[0.8, 0, 0.5]} s={1.1} />
      {toys ? (
        <>
          {[[2.4, 0, 0.5], [2.95, 0, 0.5], [2.68, 0.5, 0.5], [2.5, 0, -0.6], [2.5, 0.5, -0.6]].map((at, i) => <Box key={i} size={[0.5, 0.5, 0.5]} at={[at[0], at[1] + 0.25, at[2]]} turn={[0, i * 0.2, 0]} c={BRIGHT[i]} />)}
          <Tube r={0.32} h={0.9} at={[0.9, 0.45, -1.2]} c="#3b82f6" /><Tube r={0.4} top={0} h={0.5} at={[0.9, 1.15, -1.2]} c="#ef4444" />
          {[[-3, -1.2], [-3.1, 1.2], [3.2, 1.4], [-0.2, -1.4]].map(([x, z]) => <Tree key={`${x}`} at={[x, 0, z]} s={1.3} />)}
        </>
      ) : (
        <>
          <Block at={[2.5, 0, -0.9]} h={2.6} /><Block at={[1.4, 0, -1.1]} h={1.7} w={0.7} /><Block at={[2.9, 0, 0.5]} h={1.5} w={0.75} /><Block at={[-3, 0, -1.2]} h={2} w={0.7} />
          {[[-3.2, 1.2], [0, 1.5], [3.1, 1.5], [0, -1.5]].map(([x, z]) => <Lamp key={`${x}${z}`} at={[x, 0, z]} />)}
        </>
      )}
      {[0, 1, 2].map((i) => <Package key={i} at={[-1.9 + i * 0.36, 0, 1.25]} s={0.6} />)}
      <Driving curve={loop} speed={0.04}><Lorry load="#22c55e" /></Driving>
      <Driving curve={loop} speed={0.04} offset={0.34}><Lorry load="#3b82f6" /></Driving>
      <Driving curve={loop} speed={0.04} offset={0.67}><Minivan c={toys ? '#a855f7' : undefined} /></Driving>
      {pack === 'hologram' && <Scan />}
    </group>
  );
}
/** A ring of light that rises through the hologram. */
function Scan() {
  const { brand, motion } = useLook();
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (motion && ref.current) ref.current.position.y = ((clock.elapsedTime * 0.35) % 1) * 2.8;
  });
  return <mesh ref={ref} position={[0, 0.9, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[3.35, 3.42, 72]} /><meshBasicMaterial color={brand} transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} /></mesh>;
}

const SCENES: Record<DrawnPack, ReactNode> = { harbour: <Harbour />, dispatch: <Town />, night: <Yard ground="#4b5670" />, hologram: <Yard ground="#ffffff" />, toys: <Yard ground="#a7f3d0" /> };

// =============================================================== the stages

/** One canvas. It rests while it is off the screen, so a long page costs nothing extra. */
function Stage({ zoom, children }: { zoom: number; children: ReactNode }) {
  const { pack, motion } = useLook();
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const night = pack === 'night';
  return (
    <div ref={box} className="h-full w-full">
      <Canvas shadows dpr={[1, 1.75]} frameloop={motion && seen ? 'always' : 'demand'} gl={{ antialias: true, alpha: true }}>
        <OrthographicCamera makeDefault position={[10, 9, 10]} zoom={zoom} near={-50} far={100} onUpdate={(c) => c.lookAt(0, 0, 0)} />
        <ambientLight intensity={night ? 0.7 : 0.8} color={night ? '#93a8e8' : '#ffffff'} />
        <directionalLight position={[6, 10, 4]} intensity={night ? 0.7 : 1.5} color={night ? '#b8c8ff' : '#ffffff'} castShadow={pack !== 'hologram'} shadow-mapSize={[1024, 1024]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />
        <hemisphereLight args={[night ? '#5a6fb8' : '#dfe9ff', night ? '#10162a' : '#56607a', 0.4]} />
        {children}
      </Canvas>
    </div>
  );
}

export function PackScene({ pack, brand, motion = true, zoom = 62 }: { pack: DrawnPack; brand: string; motion?: boolean; zoom?: number }) {
  const look = useMemo(() => ({ pack, brand, motion }), [pack, brand, motion]);
  return (
    <Look.Provider value={look}>
      <Stage zoom={zoom * (pack === 'harbour' ? 0.86 : 0.94)}>
        <Look.Provider value={look}>{SCENES[pack]}</Look.Provider>
      </Stage>
    </Look.Provider>
  );
}

/** How wide each model is, turning included, so it always fits its box. */
const SPAN: Record<ModelKind, number> = { truck: 5.4, van: 4.4, warehouse: 4.8, store: 3.9, parcel: 1.4 };
export function PackModel({ pack, kind, brand, motion = true, size = 96 }: { pack: DrawnPack; kind: ModelKind; brand: string; motion?: boolean; size?: number }) {
  const look = useMemo(() => ({ pack, brand, motion }), [pack, brand, motion]);
  const [harbour, dispatch] = [pack === 'harbour', pack === 'dispatch'];
  const span = harbour && kind === 'warehouse' ? 4.4 : harbour && kind === 'parcel' ? 2.4 : dispatch && kind === 'van' ? 4.2 : SPAN[kind];
  return (
    <Look.Provider value={look}>
      <Stage zoom={size / span}>
        <Look.Provider value={look}>
          <Turning>
            <group position={[0, -0.45, 0]}>
              {kind === 'warehouse' && (harbour ? <group scale={1.3}>{[[-0.32, 0, 0], [0.32, 0, 0], [0, 0.43, 0]].map((at, i) => <Container key={i} at={at as V3} c={i === 2 ? brand : BOXES[i]} />)}</group> : <Shed />)}
              {kind === 'store' && <Shop s={1.4} />}
              {kind === 'truck' && <group scale={1.6}>{dispatch ? <Minivan /> : <Lorry />}</group>}
              {kind === 'van' && <group scale={dispatch ? 2.1 : 1.8}>{dispatch ? <Bike /> : <Minivan />}</group>}
              {kind === 'parcel' && (harbour ? <Container c={brand} /> : <Package />)}
            </group>
          </Turning>
          {pack !== 'hologram' && <ContactShadows position={[0, -0.47, 0]} opacity={0.3} scale={5} blur={2} far={2} />}
        </Look.Provider>
      </Stage>
    </Look.Provider>
  );
}
function Turning({ children }: { children: ReactNode }) {
  const { motion } = useLook();
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (motion && ref.current) ref.current.rotation.y += dt * 0.35;
  });
  return <group ref={ref}>{children}</group>;
}
