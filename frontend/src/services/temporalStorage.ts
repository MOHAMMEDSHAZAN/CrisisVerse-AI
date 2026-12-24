import type { AgentTournamentResult, MissionRecording, TimelineBranch } from '@sim/index';

const DB_NAME = 'crisisverse_temporal_db';
const DB_VERSION = 1;
const STORE_RECORDINGS = 'recordings';
const STORE_TIMELINES = 'timelines';
const STORE_TOURNAMENTS = 'tournaments';

const FALLBACK_REC_KEY = 'crisisverse_recordings_fallback_v1';
const FALLBACK_BRANCH_KEY = 'crisisverse_branches_fallback_v1';
const MAX_RECORDINGS = 15;
const MAX_BRANCHES = 12;

function hasIndexedDB(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openTemporalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECORDINGS)) {
        db.createObjectStore(STORE_RECORDINGS, { keyPath: 'recordingId' });
      }
      if (!db.objectStoreNames.contains(STORE_TIMELINES)) {
        db.createObjectStore(STORE_TIMELINES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_TOURNAMENTS)) {
        db.createObjectStore(STORE_TOURNAMENTS, { keyPath: 'executedAtIso' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, item: T): Promise<void> {
  const db = await openTemporalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openTemporalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as T[]) ?? []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openTemporalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function saveMissionRecording(recording: MissionRecording): Promise<boolean> {
  try {
    if (hasIndexedDB()) {
      await idbPut(STORE_RECORDINGS, recording);
      const all = await idbGetAll<MissionRecording>(STORE_RECORDINGS);
      if (all.length > MAX_RECORDINGS) {
        all.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
        for (const old of all.slice(0, all.length - MAX_RECORDINGS)) {
          await idbDelete(STORE_RECORDINGS, old.recordingId);
        }
      }
      return true;
    }
    const existing = await listMissionRecordings();
    const next = [
      recording,
      ...existing.filter((r) => r.recordingId !== recording.recordingId),
    ].slice(0, MAX_RECORDINGS);
    window.localStorage.setItem(FALLBACK_REC_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export async function listMissionRecordings(): Promise<MissionRecording[]> {
  try {
    if (hasIndexedDB()) {
      const all = await idbGetAll<MissionRecording>(STORE_RECORDINGS);
      return all.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    }
    const raw = window.localStorage.getItem(FALLBACK_REC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MissionRecording[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function deleteMissionRecording(recordingId: string): Promise<void> {
  try {
    if (hasIndexedDB()) {
      await idbDelete(STORE_RECORDINGS, recordingId);
      return;
    }
    const list = await listMissionRecordings();
    window.localStorage.setItem(
      FALLBACK_REC_KEY,
      JSON.stringify(list.filter((r) => r.recordingId !== recordingId)),
    );
  } catch {
    // Ignore storage errors
  }
}

export async function saveTimelineBranch(branch: TimelineBranch): Promise<boolean> {
  try {
    if (hasIndexedDB()) {
      await idbPut(STORE_TIMELINES, branch);
      const all = await idbGetAll<TimelineBranch>(STORE_TIMELINES);
      if (all.length > MAX_BRANCHES) {
        all.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
        for (const old of all.slice(0, all.length - MAX_BRANCHES)) {
          await idbDelete(STORE_TIMELINES, old.id);
        }
      }
      return true;
    }
    const existing = await listTimelineBranches();
    const next = [branch, ...existing.filter((b) => b.id !== branch.id)].slice(0, MAX_BRANCHES);
    window.localStorage.setItem(FALLBACK_BRANCH_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export async function listTimelineBranches(): Promise<TimelineBranch[]> {
  try {
    if (hasIndexedDB()) {
      const all = await idbGetAll<TimelineBranch>(STORE_TIMELINES);
      return all.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    }
    const raw = window.localStorage.getItem(FALLBACK_BRANCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TimelineBranch[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function deleteTimelineBranch(branchId: string): Promise<void> {
  try {
    if (hasIndexedDB()) {
      await idbDelete(STORE_TIMELINES, branchId);
      return;
    }
    const list = await listTimelineBranches();
    window.localStorage.setItem(
      FALLBACK_BRANCH_KEY,
      JSON.stringify(list.filter((b) => b.id !== branchId)),
    );
  } catch {
    // Ignore storage errors
  }
}

export async function saveTournamentResult(result: AgentTournamentResult): Promise<void> {
  try {
    if (hasIndexedDB()) {
      await idbPut(STORE_TOURNAMENTS, result);
    }
  } catch {
    // Ignore storage errors
  }
}
