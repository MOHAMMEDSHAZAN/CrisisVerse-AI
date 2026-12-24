import { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { Grid } from '@react-three/drei';
import { useAppStore } from '@/store/useAppStore';
import { useSimulationStore } from '@/store/useSimulationStore';
import { CameraController } from './CameraController';
import { CityEnvironment } from './CityEnvironment';
import { DisasterEffects } from './DisasterEffects';
import { EmergencyVehicles } from './EmergencyVehicles';

function SimulationTicker() {
  const phase = useSimulationStore((s) => s.gameState.phase);
  const tick = useSimulationStore((s) => s.tick);

  useEffect(() => {
    if (phase !== 'ACTIVE') return;
    const interval = window.setInterval(() => {
      tick(0.25);
    }, 250);
    return () => window.clearInterval(interval);
  }, [phase, tick]);

  return null;
}

export function DigitalTwinCanvas() {
  const city = useSimulationStore((s) => s.gameState.city);
  const hazards = useSimulationStore((s) => s.gameState.hazards);
  const units = useSimulationStore((s) => s.gameState.units);
  const civilians = useSimulationStore((s) => s.gameState.civilians ?? []);
  const fires = useSimulationStore((s) => s.gameState.fires ?? []);
  const infrastructure = useSimulationStore((s) => s.gameState.infrastructure ?? []);
  const selectEntity = useSimulationStore((s) => s.selectEntity);
  const graphicsQuality = useAppStore((s) => s.settings.graphicsQuality);

  const dpr: [number, number] =
    graphicsQuality === 'LOW' ? [1, 1] : graphicsQuality === 'HIGH' ? [1, 2] : [1, 1.5];
  const enableShadows = graphicsQuality !== 'LOW';

  return (
    <div className="relative h-full w-full">
      <SimulationTicker />
      <Canvas
        shadows={enableShadows}
        dpr={dpr}
        camera={{ position: [24, 24, 26], fov: 45 }}
        onPointerMissed={() => selectEntity(null)}
      >
        <color attach="background" args={['#070b14']} />
        <fog attach="fog" args={['#070b14', 42, 95]} />

        <ambientLight intensity={0.5} />
        <directionalLight
          position={[20, 32, 18]}
          intensity={1.25}
          castShadow={enableShadows}
          shadow-mapSize-width={graphicsQuality === 'HIGH' ? 2048 : 1024}
          shadow-mapSize-height={graphicsQuality === 'HIGH' ? 2048 : 1024}
        />
        <pointLight position={[-15, 10, -15]} intensity={0.5} color="#06b6d4" />

        <Grid
          infiniteGrid
          fadeDistance={55}
          fadeStrength={4}
          cellSize={2}
          sectionSize={10}
          cellColor="#172033"
          sectionColor="#0e7490"
        />

        {city && <CityEnvironment city={city} hazards={hazards} />}
        <DisasterEffects fires={fires} hazards={hazards} infrastructure={infrastructure} />
        <EmergencyVehicles units={units} civilians={civilians} />
        <CameraController />
      </Canvas>
    </div>
  );
}

export default DigitalTwinCanvas;
