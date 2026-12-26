/** The 3D scene of the sign-in page. Loaded only there (see lazy.tsx), so other pages stay light. When animation is off, it renders once and stays still. */
'use client';
import { ContactShadows, OrthographicCamera } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { ReactNode, useRef } from 'react';
import * as THREE from 'three';
import { Conveyor, Driving, FactoryModel, HouseWithPin, InfoCard, Parcel, Patch, Platform, Road, RoundTree, StoreModel, Tree, Truck, usePath, Van, WarehouseModel } from './parts';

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
