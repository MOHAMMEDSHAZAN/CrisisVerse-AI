export interface PerformanceBudgetReport {
  sampleCount: number;
  meanFrameMs: number;
  p95FrameMs: number;
  estimatedFps: number;
  withinMobile30FpsBudget: boolean;
}

export function evaluateFrameBudget(frameDurationsMs: number[]): PerformanceBudgetReport {
  if (frameDurationsMs.length === 0) {
    return {
      sampleCount: 0,
      meanFrameMs: 0,
      p95FrameMs: 0,
      estimatedFps: 0,
      withinMobile30FpsBudget: true,
    };
  }
  const sorted = [...frameDurationsMs].sort((a, b) => a - b);
  const mean = sorted.reduce((acc, v) => acc + v, 0) / sorted.length;
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const p95 = sorted[p95Idx];
  return {
    sampleCount: sorted.length,
    meanFrameMs: Number(mean.toFixed(2)),
    p95FrameMs: Number(p95.toFixed(2)),
    estimatedFps: mean > 0 ? Number((1000 / mean).toFixed(1)) : 60,
    withinMobile30FpsBudget: p95 <= 33.4,
  };
}
