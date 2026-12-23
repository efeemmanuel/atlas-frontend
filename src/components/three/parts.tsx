/**
 * 3D building blocks, all drawn in code from simple shapes (no downloaded models):
 * buildings, warehouse, store, trees, vans and trucks, roads, floating info cards and parcels.
 * Colours come from the business's brand colour plus a calm neutral palette.
 */
'use client';
import { Float, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

export const COLORS = {
  concrete: '#c9ced6',
  concreteDark: '#a9afb9',
  road: '#8e949e',
  roadLine: '#eef1f5',
  glass: '#9fb4cf',
  wall: '#e9edf2',
  accent: '#f08a7e',
  tree: '#3fc1a5',
  treeDark: '#2a9d8f',
  water: '#4fb6d6',
  van: '#2f4fd1',
  truck: '#f5f7fa',
};

/** A closed road loop with a dashed centre line; returns the path vehicles drive along. */
export function useLoop(w: number, d: number, r = 1.2, y = 0.06) {
  return useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const hw = w / 2, hd = d / 2;
    const corner = (cx: number, cz: number, a0: number) => {
      for (let i = 0; i <= 6; i++) {
        const a = a0 + (i / 6) * (Math.PI / 2);
        pts.push(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
      }
    };
    corner(hw - r, hd - r, 0);
    corner(-hw + r, hd - r, Math.PI / 2);
    corner(-hw + r, -hd + r, Math.PI);
    corner(hw - r, -hd + r, (3 * Math.PI) / 2);
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1);
  }, [w, d, r, y]);
}

export function Road({ curve, width = 0.9 }: { curve: THREE.CatmullRomCurve3; width?: number }) {
  const { road, line } = useMemo(() => {
    const road = new THREE.TubeGeometry(curve, 160, width / 2, 2, true);
    road.scale(1, 0.02, 1);
    const dashes: THREE.Vector3[] = curve.getSpacedPoints(70);
    return { road, line: dashes };
  }, [curve, width]);
  return (
    <group>
      <mesh geometry={road} receiveShadow>
        <meshStandardMaterial color={COLORS.road} roughness={0.95} />
      </mesh>
      {line.map((p, i) => (i % 2 ? null : (
        <mesh key={i} position={[p.x, p.y + 0.02, p.z]}>
          <boxGeometry args={[0.12, 0.01, 0.12]} />
          <meshStandardMaterial color={COLORS.roadLine} />
        </mesh>
      )))}
    </group>
  );
}

/** A vehicle driving round a loop. */
export function Driving({ curve, speed = 0.04, offset = 0, children }: { curve: THREE.CatmullRomCurve3; speed?: number; offset?: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(offset);
  useFrame((_, dt) => {
    if (!ref.current) return;
    t.current = (t.current + dt * speed) % 1;
    const p = curve.getPointAt(t.current);
    const tan = curve.getTangentAt(t.current);
    ref.current.position.set(p.x, p.y, p.z);
    ref.current.rotation.y = Math.atan2(tan.x, tan.z);
  });
  const start = curve.getPointAt(offset);
  return <group ref={ref} position={[start.x, start.y, start.z]}>{children}</group>;
}

export function Van({ color = COLORS.van }: { color?: string }) {
  return (
    <group scale={0.32}>
      <RoundedBox args={[0.9, 0.8, 1.7]} radius={0.12} position={[0, 0.55, 0]} castShadow>
        <meshStandardMaterial color={color} roughness={0.4} />
      </RoundedBox>
      <mesh position={[0, 0.7, 0.86]}>
        <boxGeometry args={[0.75, 0.32, 0.02]} />
        <meshStandardMaterial color="#1b2333" roughness={0.2} metalness={0.4} />
      </mesh>
      {[[-0.45, 0.6], [0.45, 0.6], [-0.45, -0.5], [0.45, -0.5]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.18, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.18, 0.18, 0.12, 14]} />
          <meshStandardMaterial color="#20242c" />
        </mesh>
      ))}
    </group>
  );
}

export function Truck({ brand }: { brand: string }) {
  return (
    <group scale={0.34}>
      <RoundedBox args={[1, 1.1, 2.4]} radius={0.06} position={[0, 0.85, -0.4]} castShadow>
        <meshStandardMaterial color={COLORS.truck} roughness={0.5} />
      </RoundedBox>
      <mesh position={[0.505, 0.9, -0.4]}>
        <boxGeometry args={[0.01, 0.3, 1.6]} />
        <meshStandardMaterial color={brand} />
      </mesh>
      <RoundedBox args={[1, 0.85, 0.8]} radius={0.12} position={[0, 0.65, 1.25]} castShadow>
        <meshStandardMaterial color={brand} roughness={0.4} />
      </RoundedBox>
      <mesh position={[0, 0.8, 1.66]}>
        <boxGeometry args={[0.8, 0.32, 0.02]} />
        <meshStandardMaterial color="#1b2333" roughness={0.2} metalness={0.4} />
      </mesh>
      {[1.2, 0.2, -1.2].flatMap((z) => [-0.5, 0.5].map((x) => (
        <mesh key={`${x}${z}`} position={[x, 0.2, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.2, 0.2, 0.14, 14]} />
          <meshStandardMaterial color="#20242c" />
        </mesh>
      )))}
    </group>
  );
}

export function Tree({ position, s = 1 }: { position: [number, number, number]; s?: number }) {
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.03, 0.04, 0.24, 6]} />
        <meshStandardMaterial color="#6b5a4a" />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow>
        <coneGeometry args={[0.16, 0.5, 10]} />
        <meshStandardMaterial color={COLORS.tree} roughness={0.7} />
      </mesh>
    </group>
  );
}

export function RoundTree({ position, s = 1 }: { position: [number, number, number]; s?: number }) {
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.03, 0.04, 0.24, 6]} />
        <meshStandardMaterial color="#6b5a4a" />
      </mesh>
      <mesh position={[0, 0.38, 0]} castShadow>
        <icosahedronGeometry args={[0.2, 1]} />
        <meshStandardMaterial color={COLORS.treeDark} roughness={0.8} flatShading />
      </mesh>
    </group>
  );
}

/** An office tower with window bands and an accent stripe. */
export function Tower({ position, h = 2, w = 0.8, d = 0.8, accent = COLORS.accent }: { position: [number, number, number]; h?: number; w?: number; d?: number; accent?: string }) {
  const bands = Math.floor(h / 0.22);
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={COLORS.wall} roughness={0.8} />
      </mesh>
      {Array.from({ length: bands }).map((_, i) => (
        <mesh key={i} position={[0, 0.25 + i * 0.22, d / 2 + 0.001]}>
          <planeGeometry args={[w * 0.82, 0.1]} />
          <meshStandardMaterial color={COLORS.glass} roughness={0.15} metalness={0.5} />
        </mesh>
      ))}
      {Array.from({ length: bands }).map((_, i) => (
        <mesh key={`s${i}`} position={[w / 2 + 0.001, 0.25 + i * 0.22, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[d * 0.82, 0.1]} />
          <meshStandardMaterial color={COLORS.glass} roughness={0.15} metalness={0.5} />
        </mesh>
      ))}
      <mesh position={[-w / 2 - 0.001, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[d * 0.2, h]} />
        <meshStandardMaterial color={accent} />
      </mesh>
    </group>
  );
}

/** A warehouse: big shed, roller doors, pitched roof and a brand stripe. */
export function WarehouseModel({ position = [0, 0, 0], brand, s = 1 }: { position?: [number, number, number]; brand: string; s?: number }) {
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[2, 0.9, 1.3]} />
        <meshStandardMaterial color={COLORS.wall} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.98, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.66, 0.66, 2.02, 3, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={COLORS.concreteDark} roughness={0.6} />
      </mesh>
      {[-0.6, 0, 0.6].map((x) => (
        <mesh key={x} position={[x, 0.3, 0.651]}>
          <planeGeometry args={[0.42, 0.5]} />
          <meshStandardMaterial color="#5d6675" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 0.75, 0.652]}>
        <planeGeometry args={[2, 0.08]} />
        <meshStandardMaterial color={brand} />
      </mesh>
    </group>
  );
}

/** A small store / depot with an awning. */
export function StoreModel({ position = [0, 0, 0], brand, s = 1 }: { position?: [number, number, number]; brand: string; s?: number }) {
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 0.6, 0.7]} />
        <meshStandardMaterial color={COLORS.wall} />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <boxGeometry args={[0.96, 0.05, 0.76]} />
        <meshStandardMaterial color={COLORS.concreteDark} />
      </mesh>
      <mesh position={[0, 0.45, 0.4]} rotation={[0.5, 0, 0]}>
        <boxGeometry args={[0.92, 0.02, 0.2]} />
        <meshStandardMaterial color={brand} />
      </mesh>
      <mesh position={[0, 0.2, 0.351]}>
        <planeGeometry args={[0.6, 0.32]} />
        <meshStandardMaterial color={COLORS.glass} metalness={0.5} roughness={0.15} />
      </mesh>
    </group>
  );
}

/** A floating info card (like a notification over the scene): icon tile + text bars. */
export function InfoCard({ position, color, kind = 'chart' }: { position: [number, number, number]; color: string; kind?: 'chart' | 'alert' | 'settings' }) {
  return (
    <Float speed={1.6} rotationIntensity={0.15} floatIntensity={0.6}>
      <group position={position} rotation={[0, Math.PI / 4, 0]}>
        <RoundedBox args={[1.3, 0.75, 0.06]} radius={0.06} castShadow>
          <meshStandardMaterial color="#f8fafc" roughness={0.3} />
        </RoundedBox>
        <RoundedBox args={[0.32, 0.32, 0.04]} radius={0.05} position={[-0.38, 0.05, 0.04]}>
          <meshStandardMaterial color={kind === 'alert' ? '#f5b82e' : color} />
        </RoundedBox>
        {[0.15, 0.03, -0.09].map((y, i) => (
          <mesh key={y} position={[0.2, y, 0.035]}>
            <boxGeometry args={[0.55 - i * 0.12, 0.05, 0.01]} />
            <meshStandardMaterial color={i ? '#9fb7e8' : '#3d63c9'} />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

/** A parcel box with tape. */
export function Parcel({ position = [0, 0, 0], s = 1 }: { position?: [number, number, number]; s?: number }) {
  return (
    <group position={position} scale={s}>
      <RoundedBox args={[0.5, 0.36, 0.42]} radius={0.03} position={[0, 0.18, 0]} castShadow>
        <meshStandardMaterial color="#d9a464" roughness={0.9} />
      </RoundedBox>
      <mesh position={[0, 0.361, 0]}>
        <boxGeometry args={[0.08, 0.002, 0.43]} />
        <meshStandardMaterial color="#b98642" />
      </mesh>
    </group>
  );
}

/** A slab platform (the "island" everything sits on). */
export function Platform({ w, d, h = 0.25, color = COLORS.concrete }: { w: number; d: number; h?: number; color?: string }) {
  return (
    <RoundedBox args={[w, h, d]} radius={0.12} position={[0, -h / 2, 0]} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.9} />
    </RoundedBox>
  );
}

/** A patch of lawn or water. */
export function Patch({ position, w, d, color = '#4cc9a6' }: { position: [number, number, number]; w: number; d: number; color?: string }) {
  return (
    <mesh position={[position[0], 0.02, position[2]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
}

/** A factory: main hall, saw-tooth roof and a chimney with rising puffs. */
export function FactoryModel({ position = [0, 0, 0], brand, motion = true }: { position?: [number, number, number]; brand: string; motion?: boolean }) {
  const puffs = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!motion || !puffs.current) return;
    puffs.current.children.forEach((p, i) => {
      const t = (clock.elapsedTime * 0.35 + i / 3) % 1;
      p.position.y = 1.55 + t * 1.1;
      p.scale.setScalar(0.12 + t * 0.22);
      ((p as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.7 * (1 - t);
    });
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.8, 1.1]} />
        <meshStandardMaterial color={COLORS.wall} roughness={0.85} />
      </mesh>
      {[-0.55, -0.15, 0.25].map((x) => (
        <mesh key={x} position={[x + 0.2, 0.92, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 1.1, 3, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color={COLORS.concreteDark} roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[-0.6, 0.95, -0.3]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 1.2, 12]} />
        <meshStandardMaterial color="#b9bfc9" />
      </mesh>
      <mesh position={[-0.6, 1.25, -0.3]}>
        <cylinderGeometry args={[0.115, 0.115, 0.08, 12]} />
        <meshStandardMaterial color={brand} />
      </mesh>
      <group ref={puffs} position={[-0.6, 0, -0.3]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 1.6 + i * 0.3, 0]}>
            <sphereGeometry args={[1, 10, 10]} />
            <meshStandardMaterial color="#eef2f7" transparent opacity={0.5} />
          </mesh>
        ))}
      </group>
      <mesh position={[0.3, 0.3, 0.551]}>
        <planeGeometry args={[0.5, 0.5]} />
        <meshStandardMaterial color="#5d6675" />
      </mesh>
    </group>
  );
}

/** A conveyor belt from a to b (along x) with parcels riding on it. */
export function Conveyor({ from, to, z = 0, motion = true, count = 4 }: { from: number; to: number; z?: number; motion?: boolean; count?: number }) {
  const boxes = useRef<THREE.Group>(null);
  const len = to - from;
  useFrame(({ clock }) => {
    if (!boxes.current) return;
    boxes.current.children.forEach((b, i) => {
      const t = ((motion ? clock.elapsedTime * 0.12 : 0) + i / count) % 1;
      b.position.x = from + t * len;
    });
  });
  return (
    <group position={[0, 0, z]}>
      <mesh position={[(from + to) / 2, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[Math.abs(len), 0.08, 0.36]} />
        <meshStandardMaterial color="#4b5563" roughness={0.6} />
      </mesh>
      {Array.from({ length: Math.floor(Math.abs(len) / 0.6) + 1 }).map((_, i) => (
        <mesh key={i} position={[from + Math.sign(len) * i * 0.6, 0.07, 0]}>
          <boxGeometry args={[0.05, 0.14, 0.32]} />
          <meshStandardMaterial color="#9ca3af" />
        </mesh>
      ))}
      <group ref={boxes}>
        {Array.from({ length: count }).map((_, i) => (
          <group key={i} position={[from, 0.22, 0]}><Parcel s={0.45} /></group>
        ))}
      </group>
    </group>
  );
}

/** A house (the end customer) with a bobbing delivery pin above it. */
export function HouseWithPin({ position, brand, motion = true }: { position: [number, number, number]; brand: string; motion?: boolean }) {
  const pin = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (motion && pin.current) pin.current.position.y = 1.35 + Math.sin(clock.elapsedTime * 2) * 0.08;
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.5, 0.55]} />
        <meshStandardMaterial color="#fdf6ec" />
      </mesh>
      <mesh position={[0, 0.66, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.5, 0.35, 4]} />
        <meshStandardMaterial color={COLORS.accent} />
      </mesh>
      <group ref={pin} position={[0, 1.35, 0]}>
        <mesh>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshStandardMaterial color={brand} emissive={brand} emissiveIntensity={0.25} />
        </mesh>
        <mesh position={[0, -0.2, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.1, 0.22, 16]} />
          <meshStandardMaterial color={brand} />
        </mesh>
        <mesh position={[0, 0, 0.13]}>
          <sphereGeometry args={[0.06, 12, 12]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  );
}

/** A straight-ish open road between points (a vehicle drives it there and back). */
export function usePath(points: [number, number][], y = 0.06) {
  return useMemo(() => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.2), [points, y]);
}
