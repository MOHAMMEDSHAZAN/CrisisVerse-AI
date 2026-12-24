import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { StreetlightProp, TreeProp } from '@sim/index';

interface InstancedCityProps {
  trees: TreeProp[];
  streetlights: StreetlightProp[];
}

export function InstancedCityProps({ trees, streetlights }: InstancedCityProps) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const foliageRef = useRef<THREE.InstancedMesh>(null);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const lampRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (trunkRef.current && foliageRef.current) {
      trees.forEach((tree, i) => {
        dummy.position.set(tree.position.x, 0.35 * tree.scale, tree.position.z);
        dummy.scale.set(tree.scale, tree.scale, tree.scale);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tree.position.x, 1.05 * tree.scale, tree.position.z);
        dummy.updateMatrix();
        foliageRef.current!.setMatrixAt(i, dummy.matrix);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      foliageRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [trees, dummy]);

  useEffect(() => {
    if (poleRef.current && lampRef.current) {
      streetlights.forEach((light, i) => {
        dummy.position.set(light.position.x, 0.9, light.position.z);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        poleRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(light.position.x, 1.85, light.position.z);
        dummy.updateMatrix();
        lampRef.current!.setMatrixAt(i, dummy.matrix);
      });
      poleRef.current.instanceMatrix.needsUpdate = true;
      lampRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [streetlights, dummy]);

  return (
    <group>
      {trees.length > 0 && (
        <>
          <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 0.7, 6]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={foliageRef} args={[undefined, undefined, trees.length]} castShadow>
            <coneGeometry args={[0.52, 1.1, 7]} />
            <meshStandardMaterial color="#15803d" roughness={0.85} />
          </instancedMesh>
        </>
      )}

      {streetlights.length > 0 && (
        <>
          <instancedMesh ref={poleRef} args={[undefined, undefined, streetlights.length]}>
            <cylinderGeometry args={[0.05, 0.06, 1.8, 6]} />
            <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.4} />
          </instancedMesh>
          <instancedMesh ref={lampRef} args={[undefined, undefined, streetlights.length]}>
            <sphereGeometry args={[0.11, 6, 6]} />
            <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.8} />
          </instancedMesh>
        </>
      )}
    </group>
  );
}
