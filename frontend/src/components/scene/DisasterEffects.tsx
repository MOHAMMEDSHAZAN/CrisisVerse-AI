import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { FireCell, HazardZone, InfrastructureNode } from '@sim/index';

interface DisasterEffectsProps {
  fires: FireCell[];
  hazards: HazardZone[];
  infrastructure: InfrastructureNode[];
}

const PARTICLES_PER_FIRE = 10;

export function DisasterEffects({ fires, hazards, infrastructure }: DisasterEffectsProps) {
  const activeFires = useMemo(() => fires.filter((f) => !f.extinguished), [fires]);
  const fireMeshRef = useRef<THREE.InstancedMesh>(null);
  const smokeMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const maxParticles = Math.max(1, activeFires.length * PARTICLES_PER_FIRE);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (fireMeshRef.current && activeFires.length > 0) {
      let idx = 0;
      for (const fire of activeFires) {
        for (let p = 0; p < PARTICLES_PER_FIRE; p++) {
          const phase = (t * 1.8 + p * 0.37) % 1;
          const angle = p * 2.4 + t;
          const spread = 0.75 * (0.4 + fire.intensity * 0.6);
          dummy.position.set(
            fire.position.x + Math.cos(angle) * spread * (1 - phase * 0.5),
            0.8 + phase * 3.2 * (0.5 + fire.intensity),
            fire.position.z + Math.sin(angle) * spread * (1 - phase * 0.5),
          );
          const s = (1 - phase) * (0.28 + fire.intensity * 0.28);
          dummy.scale.set(s, s * 1.4, s);
          dummy.updateMatrix();
          fireMeshRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      fireMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (smokeMeshRef.current && activeFires.length > 0) {
      let idx = 0;
      for (const fire of activeFires) {
        for (let p = 0; p < PARTICLES_PER_FIRE; p++) {
          const phase = (t * 0.9 + p * 0.43) % 1;
          const angle = p * 1.7 - t * 0.5;
          dummy.position.set(
            fire.position.x + Math.cos(angle) * 0.9,
            2.4 + phase * 4.5,
            fire.position.z + Math.sin(angle) * 0.9,
          );
          const s = (0.3 + phase * 0.6) * (0.4 + fire.intensity * 0.4);
          dummy.scale.set(s, s, s);
          dummy.updateMatrix();
          smokeMeshRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      smokeMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const offlineInfra = infrastructure.filter((n) => n.status !== 'ONLINE');

  return (
    <group>
      {/* Pooled Fire & Smoke Particles */}
      {activeFires.length > 0 && (
        <>
          <instancedMesh
            key={`fire-${maxParticles}`}
            ref={fireMeshRef}
            args={[undefined, undefined, maxParticles]}
          >
            <dodecahedronGeometry args={[0.45, 0]} />
            <meshStandardMaterial
              color="#f97316"
              emissive="#ef4444"
              emissiveIntensity={1.2}
              transparent
              opacity={0.9}
            />
          </instancedMesh>
          <instancedMesh
            key={`smoke-${maxParticles}`}
            ref={smokeMeshRef}
            args={[undefined, undefined, maxParticles]}
          >
            <sphereGeometry args={[0.45, 6, 6]} />
            <meshStandardMaterial color="#334155" transparent opacity={0.45} />
          </instancedMesh>
          {activeFires.map((fire) => (
            <pointLight
              key={`light-${fire.id}`}
              position={[fire.position.x, 3, fire.position.z]}
              color="#fb923c"
              intensity={2.2 * fire.intensity}
              distance={12}
            />
          ))}
        </>
      )}

      {/* Earthquake Epicenter Rings */}
      {hazards
        .filter((h) => h.type === 'EARTHQUAKE')
        .map((h) => {
          const r = h.radiusMeters / 30;
          return (
            <group key={h.id} position={[h.center.x, 0.08, h.center.z]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[r * 0.45, r * 0.5, 48]} />
                <meshBasicMaterial color="#f59e0b" transparent opacity={0.65} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[r * 0.92, r, 48]} />
                <meshBasicMaterial color="#ef4444" transparent opacity={0.55} />
              </mesh>
            </group>
          );
        })}

      {/* Offline Infrastructure Warning Beacons */}
      {offlineInfra
        .filter((n) => n.category === 'POWER_SUBSTATION')
        .map((n) => (
          <group key={`infra-beacon-${n.id}`} position={[n.position.x, 2.2, n.position.z]}>
            <mesh>
              <octahedronGeometry args={[0.55, 0]} />
              <meshStandardMaterial color="#eab308" emissive="#f59e0b" emissiveIntensity={0.95} />
            </mesh>
          </group>
        ))}
    </group>
  );
}
