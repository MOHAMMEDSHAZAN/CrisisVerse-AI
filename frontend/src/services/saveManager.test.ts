import { beforeEach, describe, expect, it } from 'vitest';
import { LocalSimulationEngine } from '@sim/index';
import {
  SAVE_STORAGE_KEY,
  clearSavedGame,
  hasValidSavedGame,
  loadSavedGameState,
  loadUserSettings,
  saveGameState,
  saveUserSettings,
} from '@/services/saveManager';

describe('SaveManager', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('saves and loads a valid versioned game state', () => {
    const engine = new LocalSimulationEngine();
    engine.resume();
    engine.step(1);
    const state = engine.getState();

    expect(saveGameState(state)).toBe(true);
    expect(hasValidSavedGame()).toBe(true);

    const loaded = loadSavedGameState();
    expect(loaded.ok).toBe(true);
    expect(loaded.payload?.gameState.tickCount).toBe(1);
    expect(loaded.payload?.gameState.scenarioId).toBe(state.scenarioId);
  });

  it('handles corrupted JSON and incompatible save versions gracefully', () => {
    window.localStorage.setItem(SAVE_STORAGE_KEY, '{not-valid-json');
    expect(hasValidSavedGame()).toBe(false);
    expect(loadSavedGameState().ok).toBe(false);

    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify({ version: 999, gameState: {} }));
    const incompatible = loadSavedGameState();
    expect(incompatible.ok).toBe(false);
    expect(incompatible.error).toContain('Incompatible');

    clearSavedGame();
    expect(hasValidSavedGame()).toBe(false);
  });

  it('persists and validates user settings', () => {
    saveUserSettings({ graphicsQuality: 'HIGH', soundEnabled: false, floodIntensity: 1.4 });
    const loaded = loadUserSettings();
    expect(loaded).toEqual({ graphicsQuality: 'HIGH', soundEnabled: false, floodIntensity: 1.4 });
  });
});
