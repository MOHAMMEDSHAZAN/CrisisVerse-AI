import { apiRequest } from '@/api/apiClient';
import type { SpringPage } from '@/api/playerApi';

export interface SaveMetadataView {
  id: string;
  saveName: string;
  slotType: 'MANUAL' | 'AUTOSAVE';
  slotKey: string;
  missionId: string;
  missionSessionId: string | null;
  scenarioSeed: number;
  difficulty: string;
  gameMode: string;
  simulationTick: number;
  engineVersion: string;
  schemaVersion: number;
  currentRevision: number;
  uncompressedSizeBytes: number;
  compressedSizeBytes: number;
  contentHash: string;
  simulationChecksum: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaveDetailView {
  metadata: SaveMetadataView;
  payloadJson: string;
}

export interface SaveVersionMetadataView {
  id: string;
  saveGameId: string;
  revisionNumber: number;
  saveName: string;
  simulationTick: number;
  engineVersion: string;
  schemaVersion: number;
  uncompressedSizeBytes: number;
  compressedSizeBytes: number;
  contentHash: string;
  createdAt: string;
}

export interface SaveVersionDetailView {
  metadata: SaveVersionMetadataView;
  payloadJson: string;
}

export interface ReplayMetadataView {
  id: string;
  title: string;
  missionId: string;
  missionSessionId: string | null;
  scenarioSeed: number;
  engineVersion: string;
  schemaVersion: number;
  totalTicks: number;
  durationSeconds: number;
  commandCount: number;
  checkpointCount: number;
  reportedOutcomeJson: string;
  verificationStatus: string;
  uncompressedSizeBytes: number;
  compressedSizeBytes: number;
  contentHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReplayDetailView {
  metadata: ReplayMetadataView;
  payloadJson: string;
}

export interface CheckpointMetadataView {
  id: string;
  replayId: string;
  clientCheckpointId: string;
  label: string;
  simulationTick: number;
  timestampSec: number;
  prngState: number;
  simulationChecksum: string;
  commandLogLength: number;
  checkpointType: string;
  schemaVersion: number;
}

export interface TimelineMetadataView {
  id: string;
  timelineName: string;
  parentReplayId: string;
  parentCheckpointId: string;
  parentTimelineId: string | null;
  branchTick: number;
  scenarioSeed: number;
  engineVersion: string;
  schemaVersion: number;
  verificationStatus: string;
  reportedOriginalOutcomeJson: string;
  reportedAlternateOutcomeJson: string;
  comparisonMetricsJson: string;
  uncompressedSizeBytes: number;
  compressedSizeBytes: number;
  contentHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimelineDetailView {
  metadata: TimelineMetadataView;
  payloadJson: string;
}

export interface StorageUsageView {
  usedBytes: number;
  remainingBytes: number;
  limitBytes: number;
  savedGamesBytes: number;
  saveVersionsBytes: number;
  replaysBytes: number;
  checkpointsBytes: number;
  timelinesBytes: number;
  manualSavesCount: number;
  autosavesCount: number;
  replaysCount: number;
  timelinesCount: number;
  limits: {
    maxManualSaves: number;
    maxAutosaves: number;
    maxRevisionsPerSave: number;
    maxReplays: number;
    maxTimelines: number;
    maxCheckpointsPerReplay: number;
    maxSavePayloadBytes: number;
    maxReplayPayloadBytes: number;
    maxTimelinePayloadBytes: number;
    maxTotalPlayerStorageBytes: number;
  };
}

export const persistenceApi = {
  async listSaves(page = 0, size = 20): Promise<SpringPage<SaveMetadataView>> {
    const res = await apiRequest<SpringPage<SaveMetadataView>>(`/saves?page=${page}&size=${size}`);
    return res.data;
  },

  async createSave(body: {
    saveName: string;
    slotType: 'MANUAL' | 'AUTOSAVE';
    slotKey: string;
    missionSessionId?: string | null;
    engineVersion: string;
    schemaVersion: number;
    simulationChecksum?: string;
    payloadJson: string;
  }): Promise<SaveMetadataView> {
    const res = await apiRequest<SaveMetadataView>('/saves', { method: 'POST', body });
    return res.data;
  },

  async upsertAutosave(body: {
    saveName: string;
    slotType: 'AUTOSAVE';
    slotKey: 'autosave';
    missionSessionId?: string | null;
    engineVersion: string;
    schemaVersion: number;
    simulationChecksum?: string;
    payloadJson: string;
  }): Promise<SaveMetadataView> {
    const res = await apiRequest<SaveMetadataView>('/saves/autosave', { method: 'PUT', body });
    return res.data;
  },

  async getSave(saveId: string): Promise<SaveDetailView> {
    const res = await apiRequest<SaveDetailView>(`/saves/${saveId}`);
    return res.data;
  },

  async updateSave(
    saveId: string,
    expectedRevision: number,
    body: {
      saveName?: string;
      missionSessionId?: string | null;
      engineVersion: string;
      schemaVersion: number;
      simulationChecksum?: string;
      payloadJson: string;
    },
  ): Promise<SaveMetadataView> {
    const res = await apiRequest<SaveMetadataView>(`/saves/${saveId}`, {
      method: 'PUT',
      ifMatch: `"rev-${expectedRevision}"`,
      body: { ...body, expectedRevision },
    });
    return res.data;
  },

  async renameSave(saveId: string, saveName: string): Promise<SaveMetadataView> {
    const res = await apiRequest<SaveMetadataView>(`/saves/${saveId}/metadata`, {
      method: 'PATCH',
      body: { saveName },
    });
    return res.data;
  },

  async deleteSave(saveId: string): Promise<void> {
    await apiRequest<void>(`/saves/${saveId}`, { method: 'DELETE' });
  },

  async listSaveVersions(saveId: string): Promise<SaveVersionMetadataView[]> {
    const res = await apiRequest<SaveVersionMetadataView[]>(`/saves/${saveId}/versions`);
    return res.data;
  },

  async restoreSaveVersion(saveId: string, versionId: string): Promise<SaveMetadataView> {
    const res = await apiRequest<SaveMetadataView>(
      `/saves/${saveId}/versions/${versionId}/restore`,
      {
        method: 'POST',
      },
    );
    return res.data;
  },

  async uploadReplay(body: {
    title: string;
    missionSessionId?: string | null;
    payloadJson: string;
  }): Promise<ReplayMetadataView> {
    const res = await apiRequest<ReplayMetadataView>('/replays', { method: 'POST', body });
    return res.data;
  },

  async listReplays(page = 0, size = 20): Promise<SpringPage<ReplayMetadataView>> {
    const res = await apiRequest<SpringPage<ReplayMetadataView>>(
      `/replays?page=${page}&size=${size}`,
    );
    return res.data;
  },

  async getReplay(replayId: string): Promise<ReplayDetailView> {
    const res = await apiRequest<ReplayDetailView>(`/replays/${replayId}`);
    return res.data;
  },

  async renameReplay(replayId: string, title: string): Promise<ReplayMetadataView> {
    const res = await apiRequest<ReplayMetadataView>(`/replays/${replayId}/metadata`, {
      method: 'PATCH',
      body: { title },
    });
    return res.data;
  },

  async deleteReplay(replayId: string): Promise<void> {
    await apiRequest<void>(`/replays/${replayId}`, { method: 'DELETE' });
  },

  async listCheckpoints(replayId: string): Promise<CheckpointMetadataView[]> {
    const res = await apiRequest<CheckpointMetadataView[]>(`/replays/${replayId}/checkpoints`);
    return res.data;
  },

  async createTimeline(body: {
    timelineName: string;
    parentReplayId: string;
    parentCheckpointId: string;
    parentTimelineId?: string | null;
    schemaVersion: number;
    engineVersion: string;
    reportedOriginalOutcomeJson: string;
    reportedAlternateOutcomeJson: string;
    comparisonMetricsJson: string;
    payloadJson: string;
  }): Promise<TimelineMetadataView> {
    const res = await apiRequest<TimelineMetadataView>('/timelines', { method: 'POST', body });
    return res.data;
  },

  async listTimelines(page = 0, size = 20): Promise<SpringPage<TimelineMetadataView>> {
    const res = await apiRequest<SpringPage<TimelineMetadataView>>(
      `/timelines?page=${page}&size=${size}`,
    );
    return res.data;
  },

  async getTimeline(timelineId: string): Promise<TimelineDetailView> {
    const res = await apiRequest<TimelineDetailView>(`/timelines/${timelineId}`);
    return res.data;
  },

  async renameTimeline(timelineId: string, timelineName: string): Promise<TimelineMetadataView> {
    const res = await apiRequest<TimelineMetadataView>(`/timelines/${timelineId}/metadata`, {
      method: 'PATCH',
      body: { timelineName },
    });
    return res.data;
  },

  async deleteTimeline(timelineId: string): Promise<void> {
    await apiRequest<void>(`/timelines/${timelineId}`, { method: 'DELETE' });
  },

  async getStorageUsage(): Promise<StorageUsageView> {
    const res = await apiRequest<StorageUsageView>('/storage/usage');
    return res.data;
  },
};
