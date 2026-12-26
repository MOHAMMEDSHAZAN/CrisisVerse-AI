export interface ClientPlatformManifest {
  platform: 'WEB' | 'ANDROID';
  applicationId: string;
  versionName: string;
  versionCode: number;
  sdkInt: number;
  apiBaseUrl: string;
  online: boolean;
  batteryLevelPct: number;
  hasStoredSession: boolean;
}

export interface MobileGameSettings {
  graphicsProfile: 'LOW' | 'MEDIUM' | 'HIGH';
  batterySaverFpsCap: 30 | 60;
  touchSensitivity: number;
  hapticsEnabled: boolean;
}

declare global {
  interface Window {
    CrisisVerseAndroid?: {
      getPlatformManifestJson: () => string;
      triggerHaptic: (kind: 'TAP' | 'DISPATCH' | 'ALERT') => boolean;
      setSessionActive: (active: boolean) => void;
    };
  }
}

export function getClientPlatformManifest(): ClientPlatformManifest {
  if (typeof window !== 'undefined' && window.CrisisVerseAndroid) {
    try {
      return JSON.parse(
        window.CrisisVerseAndroid.getPlatformManifestJson(),
      ) as ClientPlatformManifest;
    } catch {
      // Fall back to web manifest
    }
  }
  return {
    platform: 'WEB',
    applicationId: 'com.crisisverse.web',
    versionName: '0.11.0',
    versionCode: 110,
    sdkInt: 0,
    apiBaseUrl: '',
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    batteryLevelPct: 100,
    hasStoredSession: false,
  };
}

export function triggerMobileHaptic(kind: 'TAP' | 'DISPATCH' | 'ALERT'): boolean {
  if (typeof window !== 'undefined' && window.CrisisVerseAndroid) {
    try {
      return window.CrisisVerseAndroid.triggerHaptic(kind);
    } catch {
      return false;
    }
  }
  return false;
}
