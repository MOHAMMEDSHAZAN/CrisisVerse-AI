import { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useSimulationStore } from '@/store/useSimulationStore';

const PRESET_VIEWS = {
  ISOMETRIC: { pos: new THREE.Vector3(24, 24, 26), target: new THREE.Vector3(0, 0, 0) },
  TOP_DOWN: { pos: new THREE.Vector3(0, 44, 0.01), target: new THREE.Vector3(0, 0, 0) },
  RESET: { pos: new THREE.Vector3(24, 24, 26), target: new THREE.Vector3(0, 0, 0) },
};

export function CameraController() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const keysPressed = useRef<Set<string>>(new Set());
  const cameraPreset = useSimulationStore((s) => s.cameraPreset);
  const cameraRequestNonce = useSimulationStore((s) => s.cameraRequestNonce);
  const notifyCameraMoved = useSimulationStore((s) => s.notifyCameraMoved);
  const { camera } = useThree();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysPressed.current.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    if (cameraRequestNonce === 0) return;
    const controls = controlsRef.current;
    if (!controls) return;

    if (cameraPreset === 'FOCUS') {
      const state = useSimulationStore.getState().gameState;
      const targetId = state.selectedEntityId ?? useSimulationStore.getState().selectedUnitId;
      const unit = state.units.find((u) => u.id === targetId);
      const building = state.city?.buildings.find((b) => b.id === targetId);
      const pos = unit?.position ?? building?.position;
      if (pos) {
        controls.target.set(pos.x, 0, pos.z);
        camera.position.set(pos.x + 12, 13, pos.z + 14);
        controls.update();
      }
      return;
    }

    const view = PRESET_VIEWS[cameraPreset] ?? PRESET_VIEWS.ISOMETRIC;
    camera.position.copy(view.pos);
    controls.target.copy(view.target);
    controls.update();
  }, [cameraPreset, cameraRequestNonce, camera]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls || keysPressed.current.size === 0) return;

    const panSpeed = 18 * delta;
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    let moved = false;
    if (keysPressed.current.has('w') || keysPressed.current.has('arrowup')) {
      camera.position.addScaledVector(forward, panSpeed);
      controls.target.addScaledVector(forward, panSpeed);
      moved = true;
    }
    if (keysPressed.current.has('s') || keysPressed.current.has('arrowdown')) {
      camera.position.addScaledVector(forward, -panSpeed);
      controls.target.addScaledVector(forward, -panSpeed);
      moved = true;
    }
    if (keysPressed.current.has('a') || keysPressed.current.has('arrowleft')) {
      camera.position.addScaledVector(right, -panSpeed);
      controls.target.addScaledVector(right, -panSpeed);
      moved = true;
    }
    if (keysPressed.current.has('d') || keysPressed.current.has('arrowright')) {
      camera.position.addScaledVector(right, panSpeed);
      controls.target.addScaledVector(right, panSpeed);
      moved = true;
    }
    if (moved) {
      controls.update();
      notifyCameraMoved();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.12}
      minDistance={7}
      maxDistance={58}
      onStart={() => notifyCameraMoved()}
    />
  );
}
