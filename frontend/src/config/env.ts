export interface AppEnvConfig {
  appTitle: string;
  apiBaseUrl: string;
  wsUrl: string;
  aiEngineUrl: string;
  mapTileUrl: string;
  enableMockSimulation: boolean;
}

export const env: AppEnvConfig = {
  appTitle: import.meta.env.VITE_APP_TITLE || 'CrisisVerse AI',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',
  wsUrl: import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws',
  aiEngineUrl: import.meta.env.VITE_AI_ENGINE_URL || 'http://localhost:8000/api/v1',
  mapTileUrl: import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  enableMockSimulation: import.meta.env.VITE_ENABLE_MOCK_SIMULATION !== 'false',
};
