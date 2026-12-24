export type DifficultyMode =
  "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXPERT" | "ADAPTIVE";

export interface PlayerPerformanceStats {
  missionsAttempted: number;
  missionsCompleted: number;
  avgScore: number;
  avgResponseTimeSec: number;
  totalCasualties: number;
}

export interface AdaptiveAdjustment {
  mode: DifficultyMode;
  severityMultiplier: number; // clamped [0.75, 1.35]
  timeLimitMultiplier: number; // clamped [0.85, 1.25]
  explanation: string;
}

const FIXED_PRESETS: Record<
  Exclude<DifficultyMode, "ADAPTIVE">,
  AdaptiveAdjustment
> = {
  BEGINNER: {
    mode: "BEGINNER",
    severityMultiplier: 0.75,
    timeLimitMultiplier: 1.25,
    explanation:
      "Beginner preset: slower disaster progression (0.75x) and +25% mission time.",
  },
  INTERMEDIATE: {
    mode: "INTERMEDIATE",
    severityMultiplier: 1.0,
    timeLimitMultiplier: 1.0,
    explanation:
      "Intermediate preset: standard baseline disaster progression and time limits.",
  },
  ADVANCED: {
    mode: "ADVANCED",
    severityMultiplier: 1.2,
    timeLimitMultiplier: 0.9,
    explanation:
      "Advanced preset: faster hazard spread (1.2x) and -10% mission time.",
  },
  EXPERT: {
    mode: "EXPERT",
    severityMultiplier: 1.35,
    timeLimitMultiplier: 0.85,
    explanation:
      "Expert preset: maximum hazard intensity (1.35x) and tightest deadline (0.85x).",
  },
};

/**
 * Deterministic rule-based adaptive difficulty calculator (not ML).
 * Adjusts future scenario parameters within documented bounds; never mutates active competitive matches.
 */
export function computeAdaptiveDifficulty(
  mode: DifficultyMode,
  stats: PlayerPerformanceStats,
): AdaptiveAdjustment {
  if (mode !== "ADAPTIVE") {
    return FIXED_PRESETS[mode];
  }

  if (stats.missionsAttempted < 2) {
    return {
      mode: "ADAPTIVE",
      severityMultiplier: 1.0,
      timeLimitMultiplier: 1.0,
      explanation:
        "Adaptive mode: gathering baseline performance (1.0x standard parameters).",
    };
  }

  const winRate =
    stats.missionsCompleted / Math.max(1, stats.missionsAttempted);
  let severity = 1.0;
  let timeMult = 1.0;
  let reason = "Balanced performance detected; maintaining 1.0x parameters.";

  if (winRate >= 0.8 && stats.avgScore >= 4000) {
    severity = 1.2;
    timeMult = 0.92;
    reason = `High success rate (${Math.round(winRate * 100)}%) and avg score (${stats.avgScore}): increasing hazard intensity to 1.2x.`;
  } else if (
    winRate < 0.5 ||
    stats.totalCasualties > stats.missionsAttempted * 2
  ) {
    severity = 0.82;
    timeMult = 1.15;
    reason = `Elevated difficulty detected (win rate ${Math.round(winRate * 100)}%): easing hazard intensity to 0.82x and extending time (+15%).`;
  }

  return {
    mode: "ADAPTIVE",
    severityMultiplier: Math.min(1.35, Math.max(0.75, severity)),
    timeLimitMultiplier: Math.min(1.25, Math.max(0.85, timeMult)),
    explanation: `Adaptive rule-based adjustment: ${reason}`,
  };
}
