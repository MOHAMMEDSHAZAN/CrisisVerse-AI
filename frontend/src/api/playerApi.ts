import { apiRequest } from '@/api/apiClient';

export interface GamePreferencesDto {
  soundEnabled?: boolean;
  graphicsQuality?: 'LOW' | 'MEDIUM' | 'HIGH';
  showTooltips?: boolean;
}

export interface PlayerProfileView {
  profileId: string;
  userId: string;
  username: string;
  displayName: string;
  experiencePoints: number;
  playerLevel: number;
  preferredDifficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT' | 'ADAPTIVE';
  avatarId: string;
  gamePreferences: GamePreferencesDto;
  createdAt: string;
  updatedAt: string;
}

export interface UpdatePlayerProfileRequest {
  displayName?: string;
  preferredDifficulty?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT' | 'ADAPTIVE';
  avatarId?: string;
  gamePreferences?: GamePreferencesDto;
}

export interface PlayerStatisticsView {
  totalAttempts: number;
  completedSubmissions: number;
  failedMissions: number;
  abandonedMissions: number;
  verifiedCompletions: number;
  unverifiedCompletions: number;
  reportedCiviliansRescued: number;
  verifiedCiviliansRescued: number;
  bestReportedScore: number;
  bestVerifiedScore: number;
  reportedSuccessRatePercent: number;
  achievementCount: number;
  experiencePoints: number;
  playerLevel: number;
  note: string;
}

export interface AchievementStatusView {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  category: string;
  unlocked: boolean;
  source: string | null;
  progressPercent: number;
  unlockedAt: string | null;
}

export interface MissionSessionView {
  id: string;
  missionId: string;
  scenarioVersion: string;
  engineVersion: string;
  seed: number;
  gameMode: string;
  difficulty: string;
  status: 'CREATED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'ABANDONED';
  verificationStatus: 'UNVERIFIED' | 'VERIFIED' | 'REJECTED';
  startedAt: string | null;
  completedAt: string | null;
  reportedCiviliansRescued: number | null;
  reportedCiviliansLost: number | null;
  reportedObjectivesCompleted: number | null;
  reportedDurationSec: number | null;
  reportedResourceEfficiency: number | null;
  reportedScore: number | null;
  createdAt: string;
}

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export const APPROVED_AVATARS = [
  { id: 'avatar-responder', label: 'First Responder' },
  { id: 'avatar-commander', label: 'Incident Commander' },
  { id: 'avatar-medic', label: 'Field Medic' },
  { id: 'avatar-engineer', label: 'Grid Engineer' },
  { id: 'avatar-analyst', label: 'Crisis Analyst' },
] as const;

export const playerApi = {
  async getMyProfile(): Promise<PlayerProfileView> {
    const res = await apiRequest<PlayerProfileView>('/players/me');
    return res.data;
  },

  async updateMyProfile(payload: UpdatePlayerProfileRequest): Promise<PlayerProfileView> {
    const res = await apiRequest<PlayerProfileView>('/players/me', {
      method: 'PATCH',
      body: payload,
    });
    return res.data;
  },

  async getMyStatistics(): Promise<PlayerStatisticsView> {
    const res = await apiRequest<PlayerStatisticsView>('/players/me/statistics');
    return res.data;
  },

  async getMyAchievements(): Promise<AchievementStatusView[]> {
    const res = await apiRequest<AchievementStatusView[]>('/players/me/achievements');
    return res.data;
  },

  async getMyMissionHistory(page = 0, size = 10): Promise<SpringPage<MissionSessionView>> {
    const res = await apiRequest<SpringPage<MissionSessionView>>(
      `/players/me/mission-history?page=${page}&size=${size}`,
    );
    return res.data;
  },
};
