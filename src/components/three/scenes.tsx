/**
 * The 3D scenes. Loaded only on pages that show them (see lazy.tsx), so other pages stay light.
 *   CityScene   sign-in and front pages: an isometric city island, roads, vans and trucks, floating cards
 *   YardScene   dashboard stage: warehouse yard with trucks on a loop and parcels
 *   ModelScene  one small model (warehouse, store, truck, van, parcel) for cards and empty pages
 * When animation is off, the scene renders once and stays still.
 */
'use client';
import { ContactShadows, OrthographicCamera } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { ReactNode, useRef } from 'react';
import * as THREE from 'three';
import { COLORS, Conveyor, Driving, FactoryModel, HouseWithPin, InfoCard, Parcel, Patch, Platform, Road, RoundTree, StoreModel, Tower, Tree, Truck, useLoop, usePath, Van, WarehouseModel } from './parts';

/**
 * Sign-in scene: the supply chain end to end, kept minimal.
 *   supply     supplier factory -> conveyor -> warehouse
 *   logistics  warehouse -> trucks on the road -> store and a customer's door (delivery pin)
 * Shows the parts the business uses (remembered on this device); both when unknown.
 */
export function SupplyChainScene({ brand, motion = true, supply = true, logistics = true }: { brand: string; motion?: boolean; supply?: boolean; logistics?: boolean }) {
  const both = supply && logistics;
  // The road loops from the warehouse dock out to the store and the customer and back.
  const road = usePath(
    both
      ? [[0.4, 1.6], [2.6, 1.9], [4.2, 1.2], [4.4, -0.6], [3.2, -1.9], [1.6, -1.4], [1.1, 0.2]]
      : [[-2.2, 1.6], [0.6, 2.0], [2.8, 1.2], [3.0, -0.8], [1.6, -2.0], [-0.6, -1.6], [-1.4, 0.2]],
  );
  const shift = both ? 0 : supply ? 1.6 : -1.4;
  return (
    <Stage zoom={both ? 52 : 64} motion={motion}>
      <group position={[shift - (both ? 0.4 : 0), -0.6, 0]}>
        <Platform w={both ? 11 : 8} d={6.6} />
        {supply && (
          <>
            <FactoryModel position={[-3.9, 0, -0.6]} brand={brand} motion={motion} />
            <Conveyor from={-3.0} to={-1.3} z={0.4} motion={motion} />
            <Patch position={[-4.2, 0, 1.9]} w={1.6} d={1.1} />
            {[[-4.6, 1.7], [-3.9, 2.2], [-3.4, 1.6]].map(([x, z], i) => <RoundTree key={i} position={[x, 0, z]} s={1.1} />)}
          </>
        )}
        <WarehouseModel position={supply ? [-0.2, 0, 0.1] : [-2.8, 0, 0.1]} brand={brand} s={1.05} />
        {Array.from({ length: 3 }).map((_, i) => <Parcel key={i} position={[(supply ? 0.2 : -2.4) + i * 0.3, 0, 1.25]} s={0.5} />)}
        {logistics && (
          <>
            <Road curve={road} width={0.8} />
            <StoreModel position={both ? [3.4, 0, 2.6] : [1.6, 0, 2.8]} brand={brand} s={0.9} />
            <HouseWithPin position={both ? [5.0, 0, -1.2] : [3.4, 0, -1.6]} brand={brand} motion={motion} />
            <Driving curve={road} speed={0.045}><Truck brand={brand} /></Driving>
            <Driving curve={road} speed={0.045} offset={0.5}><Van /></Driving>
            {[[2.4, -0.4], [2.9, 0.2], [both ? 5.2 : 3.6, 0.9]].map(([x, z], i) => <Tree key={i} position={[x, 0, z]} s={1.05} />)}
          </>
        )}
        {supply && <InfoCard position={[-3.6, 2.6, -2.2]} color="#3d63c9" kind="settings" />}
        <InfoCard position={[supply ? 0.2 : -2.4, 2.9, -2.4]} color={brand} kind="chart" />
        {logistics && <InfoCard position={[both ? 4.2 : 2.6, 2.6, -2.4]} color={brand} kind="alert" />}
      </group>
      <ContactShadows position={[0, -0.86, 0]} opacity={0.35} scale={20} blur={2.6} far={4} />
    </Stage>
  );
}

export type ModelKind = 'warehouse' | 'store' | 'truck' | 'van' | 'parcel';

function Stage({ children, zoom, motion, height = '100%', tilt = true }: { children: ReactNode; zoom: number; motion: boolean; height?: string; tilt?: boolean }) {
  return (
    <Canvas shadows dpr={[1, 1.75]} frameloop={motion ? 'always' : 'demand'} style={{ height }} gl={{ antialias: true, alpha: true }}>
      <OrthographicCamera makeDefault position={[10, 9, 10]} zoom={zoom} near={-50} far={100} onUpdate={(c) => c.lookAt(0, 0, 0)} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[6, 10, 4]} intensity={1.4} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />
      <hemisphereLight args={['#dfe9ff', '#56607a', 0.35]} />
      {tilt ? <Sway motion={motion}>{children}</Sway> : children}
    </Canvas>
  );
}

/** A very slow sway so the scene feels alive without moving the camera around. */
function Sway({ motion, children }: { motion: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (motion && ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.12) * 0.06;
  });
  return <group ref={ref}>{children}</group>;
}

export function CityScene({ brand, motion = true }: { brand: string; motion?: boolean }) {
  const outer = useLoop(9, 7, 1.4);
  const inner = useLoop(4.2, 3.2, 0.7, 0.07);
  return (
    <Stage zoom={58} motion={motion}>
      <group position={[0, -0.6, 0]}>
        <Platform w={10.2} d={8.2} />
        <Road curve={outer} width={0.95} />
        <Road curve={inner} width={0.6} />

        {/* control room in the middle: a glass box with the brand ring */}
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[2.6, 0.06, 1.8]} />
          <meshStandardMaterial color="#3b4ba8" roughness={0.6} />
        </mesh>
        <mesh position={[-0.4, 0.65, -0.85]}>
          <boxGeometry args={[1.8, 1.2, 0.04]} />
          <meshPhysicalMaterial color="#dbe8ff" transmission={0.6} transparent opacity={0.55} roughness={0.1} />
        </mesh>
        <mesh position={[-1.25, 0.65, 0]} rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[1.7, 1.2, 0.04]} />
          <meshPhysicalMaterial color="#dbe8ff" transmission={0.6} transparent opacity={0.55} roughness={0.1} />
        </mesh>
        <mesh position={[-0.6, 0.8, -0.82]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.28, 0.06, 12, 40, Math.PI * 1.5]} />
          <meshStandardMaterial color={brand} emissive={brand} emissiveIntensity={0.3} />
        </mesh>
        {[[-0.3, 0.2], [0.5, -0.1]].map(([x, z], i) => (
          <group key={i} position={[x, 0.06, z]}>
            <mesh position={[0, 0.2, 0]} castShadow>
              <boxGeometry args={[0.6, 0.06, 0.35]} />
              <meshStandardMaterial color="#2aa198" />
            </mesh>
            <mesh position={[0, 0.36, -0.12]}>
              <boxGeometry args={[0.36, 0.22, 0.03]} />
              <meshStandardMaterial color="#e8eefc" emissive="#a8c4ff" emissiveIntensity={0.4} />
            </mesh>
          </group>
        ))}

        <Tower position={[-3.2, 0, -2.2]} h={2.6} />
        <Tower position={[1.6, 0, -2.6]} h={3.4} w={0.9} d={0.9} accent={brand} />
        <Tower position={[3.3, 0, 0.2]} h={2.2} w={0.75} d={0.75} />
        <Tower position={[2.9, 0, 2.6]} h={1.8} w={1} d={0.8} />
        <WarehouseModel position={[-3.0, 0, 2.4]} brand={brand} s={0.7} />
        <StoreModel position={[-0.9, 0, 2.6]} brand={brand} s={0.8} />
        <StoreModel position={[0.6, 0, 2.6]} brand={COLORS.accent} s={0.7} />

        <Patch position={[-3.2, 0, -0.3]} w={1.2} d={1.4} />
        <Patch position={[1.4, 0, -1.1]} w={1.3} d={0.4} color={COLORS.water} />
        {[[-3.6, -0.7], [-2.8, -0.1], [-3.5, 0.2], [0.8, 1.2], [1.6, 1.3], [2.2, -1.8], [-1.8, -2.6], [-1.2, -2.7]].map(([x, z], i) =>
          i % 2 ? <Tree key={i} position={[x, 0, z]} s={1.1} /> : <RoundTree key={i} position={[x, 0, z]} s={1.1} />,
        )}

        <Driving curve={outer} speed={0.035}><Van /></Driving>
        <Driving curve={outer} speed={0.035} offset={0.5}><Truck brand={brand} /></Driving>
        <Driving curve={outer} speed={0.03} offset={0.25}><Van color="#e05a4f" /></Driving>
        <Driving curve={inner} speed={0.06} offset={0.1}><Van color="#5fd0c4" /></Driving>

        <InfoCard position={[-2.6, 2.6, -2.8]} color="#3d63c9" kind="settings" />
        <InfoCard position={[3.6, 2.8, -1.0]} color={brand} kind="alert" />
        <InfoCard position={[0.6, 2.4, -3.2]} color={brand} kind="chart" />
      </group>
      <ContactShadows position={[0, -0.86, 0]} opacity={0.35} scale={18} blur={2.6} far={4} />
    </Stage>
  );
}

export function YardScene({ brand, motion = true, zoom = 62 }: { brand: string; motion?: boolean; zoom?: number }) {
  const loop = useLoop(8, 4.6, 1.1);
  return (
    <Stage zoom={zoom} motion={motion}>
      <group position={[0.8, -0.4, 0]}>
        <Platform w={9.4} d={6} color="#d4d9e1" />
        <Road curve={loop} width={0.9} />
        <WarehouseModel position={[-1.2, 0, -0.2]} brand={brand} s={1.25} />
        <WarehouseModel position={[1.6, 0, -0.2]} brand={brand} s={0.95} />
        <StoreModel position={[3.1, 0, 0.6]} brand={brand} s={0.8} />
        {[[-3.4, 0.9], [-3.6, -0.8], [3.5, -1.2]].map(([x, z], i) => <Tree key={i} position={[x, 0, z]} s={1.1} />)}
        {Array.from({ length: 6 }).map((_, i) => <Parcel key={i} position={[-0.6 + (i % 3) * 0.35, (i > 2 ? 0.37 : 0), 0.8]} s={0.6} />)}
        <Driving curve={loop} speed={0.04}><Truck brand={brand} /></Driving>
        <Driving curve={loop} speed={0.04} offset={0.33}><Truck brand={brand} /></Driving>
        <Driving curve={loop} speed={0.04} offset={0.66}><Van /></Driving>
      </group>
      <ContactShadows position={[0, -0.66, 0]} opacity={0.3} scale={16} blur={2.4} far={4} />
    </Stage>
  );
}

/** One model turning slowly; for cards and empty pages. */
/** How wide each model is (world units, turning included), so it always fits its box with a margin. */
const SPAN: Record<ModelKind, number> = { truck: 5.6, van: 4.2, warehouse: 4.8, store: 3.8, parcel: 1.3 };

export function ModelScene({ kind, brand, motion = true, size = 96 }: { kind: ModelKind; brand: string; motion?: boolean; size?: number }) {
  return (
    <Stage zoom={size / SPAN[kind]} motion={motion} tilt={false}>
      <Spin motion={motion}>
        <group position={[0, -0.4, 0]}>
          {kind === 'warehouse' && <WarehouseModel brand={brand} />}
          {kind === 'store' && <StoreModel brand={brand} s={1.4} />}
          {kind === 'truck' && <group scale={1.6}><Truck brand={brand} /></group>}
          {kind === 'van' && <group scale={1.8}><Van color={brand} /></group>}
          {kind === 'parcel' && <Parcel />}
        </group>
      </Spin>
      <ContactShadows position={[0, -0.42, 0]} opacity={0.3} scale={5} blur={2} far={2} />
    </Stage>
  );
}

function Spin({ motion, children }: { motion: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (motion && ref.current) ref.current.rotation.y += dt * 0.35;
  });
  return <group ref={ref}>{children}</group>;
}
