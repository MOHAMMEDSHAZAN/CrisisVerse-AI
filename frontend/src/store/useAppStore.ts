import { create } from 'zustand';
import { audioManager } from '@/services/audioManager';
import { type UserSettings, loadUserSettings, saveUserSettings } from '@/services/saveManager';

export type AppScreen = 'MENU' | 'GAME' | 'BENGALURU_TWIN';
export type AppModal =
  | 'SETTINGS'
  | 'ABOUT'
  | 'CAMPAIGN'
  | 'SANDBOX'
  | 'ALGO_LAB'
  | 'BUTTERFLY'
  | 'REPLAY'
  | 'TIMELINES'
  | 'CHAMPIONSHIP'
  | 'TOURNAMENT'
  | 'COACH'
  | 'PROGRESSION'
  | 'AUTH'
  | 'PROFILE'
  | 'CLOUD_SAVES'
  | 'CLOUD_REPLAYS'
  | 'CLOUD_TIMELINES'
  | 'SPATIAL_LAB'
  | 'SECURITY_SESSIONS'
  | 'TRAINING_ARENA'
  | 'XAI_LAB'
  | 'ADVANCED_AI_LAB'
  | 'MULTIPLAYER'
  | 'GARAGE'
  | 'AI_LAB'
  | 'ACHIEVEMENTS'
  | null;

interface AppStore {
  screen: AppScreen;
  modal: AppModal;
  settings: UserSettings;
  setScreen: (screen: AppScreen) => void;
  setModal: (modal: AppModal) => void;
  updateSettings: (partial: Partial<UserSettings>) => void;
}

const initialSettings = loadUserSettings();
audioManager.setEnabled(initialSettings.soundEnabled);
audioManager.setMusicEnabled(Boolean(initialSettings.musicEnabled));

export const useAppStore = create<AppStore>((set, get) => ({
  screen: 'MENU',
  modal: null,
  settings: initialSettings,
  setScreen: (screen) => set({ screen }),
  setModal: (modal) => set({ modal }),
  updateSettings: (partial) => {
    const next = { ...get().settings, ...partial };
    audioManager.setEnabled(next.soundEnabled);
    audioManager.setMusicEnabled(Boolean(next.musicEnabled));
    saveUserSettings(next);
    set({ settings: next });
  },
}));
