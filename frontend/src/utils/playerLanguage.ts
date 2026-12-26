import type { ExperienceLevel } from '@/styles/designTokens';

const PLAYER_FIRST_TERMS: Record<string, { player: string; technical: string }> = {
  dijkstra: {
    player: 'Find fastest route',
    technical: 'Dijkstra shortest-path routing',
  },
  hungarian: {
    player: 'Assign best rescue team',
    technical: 'Hungarian O(n^3) bipartite assignment',
  },
  dependency: {
    player: 'Infrastructure risks',
    technical: 'Graph topological dependency analysis',
  },
  inference: {
    player: 'AI suggestion',
    technical: 'Model policy inference',
  },
  tick: {
    player: 'Mission time',
    technical: 'Fixed-timestep simulation tick',
  },
  fallback: {
    player: 'Standard rescue assistant',
    technical: 'Heuristic fallback policy (heuristic-urgency-dispatch-v1)',
  },
  checkpoint: {
    player: 'Saved moment',
    technical: 'Deterministic state snapshot checkpoint',
  },
};

export function formatPlayerTerm(
  key: keyof typeof PLAYER_FIRST_TERMS,
  level: ExperienceLevel = 'BEGINNER',
): string {
  const entry = PLAYER_FIRST_TERMS[key];
  if (!entry) return String(key);
  return level === 'EXPERT' ? `${entry.player} (${entry.technical})` : entry.player;
}

export function friendlyBlockedRoadMessage(reason?: string): string {
  if (!reason) return 'This route is currently blocked. Choose another route.';
  const lower = reason.toLowerCase();
  if (lower.includes('flood')) return 'This road is flooded. Choose another route.';
  if (lower.includes('fire'))
    return 'Active fire blocks this road. Dispatch a fire engine or choose another route.';
  if (lower.includes('debris') || lower.includes('quake')) {
    return 'Roadway obstructed by debris. Rerouting around the hazard.';
  }
  return 'This road is unavailable. Choose another route.';
}
