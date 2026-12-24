import { apiRequest } from '@/api/apiClient';
import type { MissionSessionView } from '@/api/playerApi';

export interface CampaignMissionCatalogView {
  id: string;
  missionCode: string;
  title: string;
  description: string;
  disasterType: string;
  difficulty: string;
  durationSeconds: number;
  scenarioVersion: string;
  prerequisiteMissionId: string | null;
  supportedModes: string[];
  available: boolean;
}

export interface CampaignProgressItemView {
  missionId: string;
  missionCode: string;
  title: string;
  prerequisiteMissionId: string | null;
  unlocked: boolean;
  completed: boolean;
  verifiedCompleted: boolean;
  bestReportedScore: number;
  bestVerifiedScore: number;
  attemptCount: number;
}

export interface CompleteSessionPayload {
  success: boolean;
  civiliansRescued: number;
  civiliansLost: number;
  objectivesCompleted: number;
  durationSeconds: number;
  resourceEfficiency: number;
  reportedScore: number;
}

export interface PendingSessionSubmission {
  userId: string;
  sessionId: string;
  idempotencyKey: string;
  payload: CompleteSessionPayload;
  queuedAtIso: string;
}

function pendingKey(userId: string): string {
  return `crisisverse_pending_submissions_${userId}`;
}

export const missionSessionManager = {
  async getCatalog(): Promise<CampaignMissionCatalogView[]> {
    const res = await apiRequest<CampaignMissionCatalogView[]>('/campaign/missions', {
      skipAuth: true,
    });
    return res.data;
  },

  async getProgress(): Promise<CampaignProgressItemView[]> {
    const res = await apiRequest<CampaignProgressItemView[]>('/campaign/progress');
    return res.data;
  },

  async createAndStartSession(
    missionId: string,
    gameMode: 'CAMPAIGN' | 'TRAINING' | 'SANDBOX' | 'CHAMPIONSHIP',
    difficulty: string,
  ): Promise<MissionSessionView> {
    const created = await apiRequest<MissionSessionView>('/mission-sessions', {
      method: 'POST',
      body: { missionId, gameMode, difficulty },
    });
    const started = await apiRequest<MissionSessionView>(
      `/mission-sessions/${created.data.id}/start`,
      { method: 'POST' },
    );
    return started.data;
  },

  async completeSession(
    sessionId: string,
    payload: CompleteSessionPayload,
    idempotencyKey: string,
  ): Promise<MissionSessionView> {
    const res = await apiRequest<MissionSessionView>(`/mission-sessions/${sessionId}/complete`, {
      method: 'POST',
      body: payload,
      idempotencyKey,
    });
    return res.data;
  },

  async abandonSession(sessionId: string): Promise<MissionSessionView> {
    const res = await apiRequest<MissionSessionView>(`/mission-sessions/${sessionId}/abandon`, {
      method: 'POST',
    });
    return res.data;
  },

  queuePendingSubmission(userId: string, item: PendingSessionSubmission): void {
    try {
      const existing = this.loadPendingSubmissions(userId).filter(
        (p) => p.sessionId !== item.sessionId,
      );
      existing.push(item);
      window.localStorage.setItem(pendingKey(userId), JSON.stringify(existing.slice(-10)));
    } catch {
      // Ignore storage errors
    }
  },

  loadPendingSubmissions(userId: string): PendingSessionSubmission[] {
    try {
      const raw = window.localStorage.getItem(pendingKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw) as PendingSessionSubmission[];
      return Array.isArray(parsed) ? parsed.filter((p) => p.userId === userId) : [];
    } catch {
      return [];
    }
  },

  async flushPendingSubmissions(userId: string): Promise<number> {
    const pending = this.loadPendingSubmissions(userId);
    if (pending.length === 0) return 0;
    const remaining: PendingSessionSubmission[] = [];
    let flushed = 0;

    for (const item of pending) {
      try {
        await this.completeSession(item.sessionId, item.payload, item.idempotencyKey);
        flushed++;
      } catch {
        remaining.push(item);
      }
    }

    try {
      window.localStorage.setItem(pendingKey(userId), JSON.stringify(remaining));
    } catch {
      // Ignore
    }
    return flushed;
  },
};
