import type { DifficultyMode, PlayerPerformanceStats } from '@sim/index';

export const PROGRESSION_STORAGE_KEY = 'crisisverse_progression_v1';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  xp: number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first-responder',
    title: 'First Responder',
    description: 'Complete any campaign mission.',
    xp: 150,
  },
  {
    id: 'master-strategist',
    title: 'Master Strategist',
    description: 'Achieve a mission score of 4,500 or higher.',
    xp: 300,
  },
  {
    id: 'against-machine',
    title: 'Against the Machine',
    description: 'Defeat an autonomous agent in Human vs AI Championship.',
    xp: 350,
  },
  {
    id: 'timeline-explorer',
    title: 'Timeline Explorer',
    description: 'Run an Alternate Reality counterfactual timeline.',
    xp: 200,
  },
  {
    id: 'butterfly-analyst',
    title: 'Butterfly Analyst',
    description: 'Inspect causal chains in the Butterfly Effect Engine.',
    xp: 150,
  },
  {
    id: 'algorithm-specialist',
    title: 'Algorithm Specialist',
    description: 'Compare Dijkstra and A* in the Algorithm Visualization Lab.',
    xp: 150,
  },
  {
    id: 'crisis-commander',
    title: 'Crisis Commander',
    description: 'Complete all 5 campaign missions.',
    xp: 500,
  },
];

export interface PlayerProgressionState {
  xp: number;
  level: number;
  unlockedAchievements: string[];
  dedupKeys: string[]; // Prevents replaying same event for repeated XP
  difficultyMode: DifficultyMode;
  stats: PlayerPerformanceStats;
}

const DEFAULT_PROGRESSION: PlayerProgressionState = {
  xp: 0,
  level: 1,
  unlockedAchievements: [],
  dedupKeys: [],
  difficultyMode: 'INTERMEDIATE',
  stats: {
    missionsAttempted: 0,
    missionsCompleted: 0,
    avgScore: 0,
    avgResponseTimeSec: 0,
    totalCasualties: 0,
  },
};

export function loadProgression(): PlayerProgressionState {
  try {
    const raw = window.localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESSION, stats: { ...DEFAULT_PROGRESSION.stats } };
    const parsed = JSON.parse(raw) as Partial<PlayerProgressionState>;
    return {
      ...DEFAULT_PROGRESSION,
      ...parsed,
      stats: { ...DEFAULT_PROGRESSION.stats, ...(parsed.stats ?? {}) },
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      dedupKeys: Array.isArray(parsed.dedupKeys) ? parsed.dedupKeys : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESSION, stats: { ...DEFAULT_PROGRESSION.stats } };
  }
}

export function saveProgression(state: PlayerProgressionState): void {
  try {
    window.localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function unlockAchievement(
  achievementId: string,
  dedupKey?: string,
): { state: PlayerProgressionState; newlyUnlocked: boolean } {
  const curr = loadProgression();
  const key = dedupKey ?? achievementId;
  if (curr.unlockedAchievements.includes(achievementId) || curr.dedupKeys.includes(key)) {
    return { state: curr, newlyUnlocked: false };
  }

  const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!def) return { state: curr, newlyUnlocked: false };

  const nextXp = curr.xp + def.xp;
  const next: PlayerProgressionState = {
    ...curr,
    xp: nextXp,
    level: Math.floor(nextXp / 500) + 1,
    unlockedAchievements: [...curr.unlockedAchievements, achievementId],
    dedupKeys: [...curr.dedupKeys, key].slice(-100),
  };
  saveProgression(next);
  return { state: next, newlyUnlocked: true };
}

export function recordMissionStats(
  completed: boolean,
  score: number,
  elapsedSec: number,
  casualties: number,
  dedupKey: string,
): PlayerProgressionState {
  const curr = loadProgression();
  if (curr.dedupKeys.includes(dedupKey)) return curr;

  const attempted = curr.stats.missionsAttempted + 1;
  const prevTotalScore = curr.stats.avgScore * curr.stats.missionsAttempted;
  const prevTotalTime = curr.stats.avgResponseTimeSec * curr.stats.missionsAttempted;
  const xpGain = completed ? 100 : 25;
  const nextXp = curr.xp + xpGain;

  const next: PlayerProgressionState = {
    ...curr,
    xp: nextXp,
    level: Math.floor(nextXp / 500) + 1,
    dedupKeys: [...curr.dedupKeys, dedupKey].slice(-100),
    stats: {
      missionsAttempted: attempted,
      missionsCompleted: curr.stats.missionsCompleted + (completed ? 1 : 0),
      avgScore: Math.round((prevTotalScore + score) / attempted),
      avgResponseTimeSec: Number(((prevTotalTime + elapsedSec) / attempted).toFixed(1)),
      totalCasualties: curr.stats.totalCasualties + casualties,
    },
  };
  saveProgression(next);
  return next;
}
