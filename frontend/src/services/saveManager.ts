import type { GameState } from '@sim/index';
import type { ExperienceLevel } from '@/styles/designTokens';

export const SAVE_STORAGE_KEY = 'crisisverse_save_v3';
export const LEGACY_SAVE_KEY_V2 = 'crisisverse_save_v2';
export const SETTINGS_STORAGE_KEY = 'crisisverse_settings_v1';
export const CAMPAIGN_STORAGE_KEY = 'crisisverse_campaign_v1';
export const CURRENT_SAVE_VERSION = 3;

export type GraphicsQuality = 'LOW' | 'MEDIUM' | 'HIGH';
export type OptimizationExecutionMode = 'AUTO' | 'JAVA' | 'LOCAL';

export interface UserSettings {
  graphicsQuality: GraphicsQuality;
  soundEnabled: boolean;
  musicEnabled?: boolean;
  floodIntensity: number;
  reducedMotion?: boolean;
  autoCloudSave?: boolean;
  optimizationMode?: OptimizationExecutionMode;
  experienceLevel?: ExperienceLevel;
  targetFps?: 30 | 60;
}

export const DEFAULT_SETTINGS: UserSettings = {
  graphicsQuality: 'MEDIUM',
  soundEnabled: true,
  musicEnabled: false,
  floodIntensity: 1.0,
  reducedMotion: false,
  autoCloudSave: false,
  optimizationMode: 'AUTO',
};

export interface VersionedSavePayload {
  version: number;
  savedAtIso: string;
  gameState: GameState;
}

export interface CampaignMissionRecord {
  completed: boolean;
  bestScore: number;
  bestGrade: string;
}

export type CampaignProgressMap = Record<string, CampaignMissionRecord>;

export function isValidGameState(candidate: unknown): candidate is GameState {
  if (!candidate || typeof candidate !== 'object') return false;
  const g = candidate as Partial<GameState>;
  return (
    typeof g.scenarioId === 'string' &&
    typeof g.scenarioTitle === 'string' &&
    typeof g.phase === 'string' &&
    typeof g.tickCount === 'number' &&
    Array.isArray(g.units) &&
    Array.isArray(g.hazards) &&
    Array.isArray(g.shelters) &&
    Boolean(g.metrics) &&
    typeof g.metrics?.elapsedSeconds === 'number'
  );
}

/**
 * Migrates a v2 save payload to v3 without losing mission progress.
 */
export function migrateV2ToV3(v2Payload: VersionedSavePayload): VersionedSavePayload {
  return {
    version: CURRENT_SAVE_VERSION,
    savedAtIso: v2Payload.savedAtIso ?? new Date().toISOString(),
    gameState: {
      ...v2Payload.gameState,
      fires: v2Payload.gameState.fires ?? [],
      infrastructure: v2Payload.gameState.infrastructure ?? [],
      causalEvents: v2Payload.gameState.causalEvents ?? [],
    },
  };
}

export function saveGameState(state: GameState): boolean {
  try {
    const payload: VersionedSavePayload = {
      version: CURRENT_SAVE_VERSION,
      savedAtIso: new Date().toISOString(),
      gameState: state,
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedGameState(): {
  ok: boolean;
  payload?: VersionedSavePayload;
  migratedFromV2?: boolean;
  error?: string;
} {
  try {
    const rawV3 = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<VersionedSavePayload>;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Corrupted v3 save data.' };
      }
      if (parsed.version === 2 && isValidGameState(parsed.gameState)) {
        const migrated = migrateV2ToV3(parsed as VersionedSavePayload);
        return { ok: true, payload: migrated, migratedFromV2: true };
      }
      if (parsed.version !== CURRENT_SAVE_VERSION) {
        return { ok: false, error: `Incompatible save version (${String(parsed.version)}).` };
      }
      if (!isValidGameState(parsed.gameState)) {
        return { ok: false, error: 'Save file failed structural validation.' };
      }
      return { ok: true, payload: parsed as VersionedSavePayload };
    }

    // Attempt graceful migration from legacy v2 key without deleting it
    const rawV2 = window.localStorage.getItem(LEGACY_SAVE_KEY_V2);
    if (!rawV2) {
      return { ok: false, error: 'No saved mission found.' };
    }
    const parsedV2 = JSON.parse(rawV2) as Partial<VersionedSavePayload>;
    if (parsedV2?.version === 2 && isValidGameState(parsedV2.gameState)) {
      const migrated = migrateV2ToV3(parsedV2 as VersionedSavePayload);
      return { ok: true, payload: migrated, migratedFromV2: true };
    }
    return { ok: false, error: 'Incompatible or corrupted legacy v2 save.' };
  } catch {
    return { ok: false, error: 'Failed to parse saved mission data.' };
  }
}

export function hasValidSavedGame(): boolean {
  return loadSavedGameState().ok;
}

export function clearSavedGame(): void {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_SAVE_KEY_V2);
  } catch {
    // Ignore storage errors
  }
}

export function loadCampaignProgress(): CampaignProgressMap {
  try {
    const raw = window.localStorage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CampaignProgressMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordMissionCompletion(
  missionId: string,
  score: number,
  grade: string,
): CampaignProgressMap {
  const current = loadCampaignProgress();
  const prev = current[missionId];
  const next: CampaignProgressMap = {
    ...current,
    [missionId]: {
      completed: true,
      bestScore: Math.max(prev?.bestScore ?? 0, score),
      bestGrade: prev?.bestScore && prev.bestScore > score ? prev.bestGrade : grade,
    },
  };
  try {
    window.localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function saveUserSettings(settings: UserSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadUserSettings(): UserSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    const quality: GraphicsQuality =
      parsed.graphicsQuality === 'LOW' ||
      parsed.graphicsQuality === 'MEDIUM' ||
      parsed.graphicsQuality === 'HIGH'
        ? parsed.graphicsQuality
        : DEFAULT_SETTINGS.graphicsQuality;
    const soundEnabled =
      typeof parsed.soundEnabled === 'boolean'
        ? parsed.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled;
    const floodIntensity =
      typeof parsed.floodIntensity === 'number' &&
      parsed.floodIntensity >= 0.5 &&
      parsed.floodIntensity <= 2.0
        ? parsed.floodIntensity
        : DEFAULT_SETTINGS.floodIntensity;

    const result: UserSettings = { graphicsQuality: quality, soundEnabled, floodIntensity };
    if (typeof parsed.musicEnabled === 'boolean') result.musicEnabled = parsed.musicEnabled;
    if (typeof parsed.reducedMotion === 'boolean') result.reducedMotion = parsed.reducedMotion;
    if (typeof parsed.autoCloudSave === 'boolean') result.autoCloudSave = parsed.autoCloudSave;
    if (parsed.optimizationMode) result.optimizationMode = parsed.optimizationMode;
    if (
      parsed.experienceLevel === 'BEGINNER' ||
      parsed.experienceLevel === 'STRATEGIC' ||
      parsed.experienceLevel === 'EXPERT'
    ) {
      result.experienceLevel = parsed.experienceLevel;
    }
    if (parsed.targetFps === 30 || parsed.targetFps === 60) {
      result.targetFps = parsed.targetFps;
    }
    return result;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
