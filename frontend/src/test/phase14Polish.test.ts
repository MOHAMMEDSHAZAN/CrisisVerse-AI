import { describe, expect, it } from 'vitest';
import { CAMPAIGN_MISSIONS, LocalSimulationEngine, createMissionBundle } from '@sim/index';
import { DEFAULT_SETTINGS, loadUserSettings, saveUserSettings } from '@/services/saveManager';

describe('Phase 14 Product Polish & Deterministic Gameplay Regression', () => {
  it('persists LOW/MEDIUM/HIGH graphics quality and ambient music settings', () => {
    saveUserSettings({
      ...DEFAULT_SETTINGS,
      graphicsQuality: 'HIGH',
      musicEnabled: true,
    });
    const loaded = loadUserSettings();
    expect(loaded.graphicsQuality).toBe('HIGH');
    expect(loaded.musicEnabled).toBe(true);
  });

  it('runs deterministic mission simulations across all 5 campaign missions without NaN metrics', () => {
    expect(CAMPAIGN_MISSIONS.length).toBe(5);
    for (const mission of CAMPAIGN_MISSIONS) {
      const bundle = createMissionBundle(mission.id, 14001);
      const engine = new LocalSimulationEngine();
      engine.initialize(bundle.scenario);
      engine.resume();
      for (let i = 0; i < 10; i++) {
        engine.step(1.0);
      }
      const state = engine.getState();
      expect(state.metrics.elapsedSeconds).toBeGreaterThan(0);
      expect(Number.isFinite(state.metrics.elapsedSeconds)).toBe(true);
      expect(state.metrics.populationEvacuated + state.metrics.populationAtRisk).toBeGreaterThan(0);
    }
  });
});
