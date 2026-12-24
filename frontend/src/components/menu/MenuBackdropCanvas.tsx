import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid } from '@react-three/drei';
import * as THREE from 'three';

function RotatingCitySilhouettes() {
  const groupRef = useRef<THREE.Group>(null);

  const towers = useMemo(() => {
    const list: Array<{ x: number; z: number; h: number; w: number; d: number; accent: boolean }> =
      [];
    for (let x = -18; x <= 18; x += 6) {
      for (let z = -18; z <= 18; z += 6) {
        if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
        const hash = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
        list.push({
          x,
          z,
          h: 1.5 + hash * 6.5,
          w: 2.2 + (hash % 0.4) * 2,
          d: 2.2 + ((hash * 3) % 0.4) * 2,
          accent: hash > 0.78,
        });
      }
    }
    return list;
  }, []);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.05;
    }
  });

  return (
    <group ref={groupRef}>
      {towers.map((t, idx) => (
        <mesh key={idx} position={[t.x, t.h / 2, t.z]}>
          <boxGeometry args={[t.w, t.h, t.d]} />
          <meshStandardMaterial
            color="#0f172a"
            emissive={t.accent ? '#06b6d4' : '#020617'}
            emissiveIntensity={t.accent ? 0.35 : 0.1}
            roughness={0.5}
            metalness={0.4}
          />
        </mesh>
      ))}
    </group>
  );
}

export function MenuBackdropCanvas() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0">
      <Canvas camera={{ position: [22, 14, 24], fov: 42 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#070b14']} />
        <fog attach="fog" args={['#070b14', 18, 52]} />
        <ambientLight intensity={0.35} />
        <pointLight position={[12, 18, 12]} intensity={1.2} color="#06b6d4" />
        <pointLight position={[-14, 8, -10]} intensity={0.9} color="#f59e0b" />
        <Grid
          infiniteGrid
          fadeDistance={42}
          fadeStrength={3}
          cellSize={2}
          sectionSize={8}
          cellColor="#0f172a"
          sectionColor="#0e7490"
        />
        <RotatingCitySilhouettes />
      </Canvas>
    </div>
  );
}

export default MenuBackdropCanvas;
