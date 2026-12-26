import { describe, expect, it } from 'vitest';
import { DESIGN_TOKENS } from '@/styles/designTokens';
import { formatPlayerTerm, friendlyBlockedRoadMessage } from '@/utils/playerLanguage';
import { DEFAULT_SETTINGS, loadUserSettings, saveUserSettings } from '@/services/saveManager';

describe('Phase 15 Tactical Rescue UI/UX, Progressive Disclosure & Player Language', () => {
  it('exposes consistent tactical color tokens and touch target minimums', () => {
    expect(DESIGN_TOKENS.colors.midnightNavy).toBe('#0B1120');
    expect(DESIGN_TOKENS.colors.tacticalCyan).toBe('#22C5E5');
    expect(DESIGN_TOKENS.colors.emergencyAmber).toBe('#FFB020');
    expect(DESIGN_TOKENS.spacing.touchTargetMinPx).toBeGreaterThanOrEqual(48);
  });

  it('translates technical jargon into player-first language for beginners', () => {
    expect(formatPlayerTerm('dijkstra', 'BEGINNER')).toBe('Find fastest route');
    expect(formatPlayerTerm('hungarian', 'BEGINNER')).toBe('Assign best rescue team');
    expect(formatPlayerTerm('dijkstra', 'EXPERT')).toContain('Dijkstra');
    expect(friendlyBlockedRoadMessage('Flood depth exceeded')).toContain('flooded');
  });

  it('persists experienceLevel and targetFps settings', () => {
    saveUserSettings({
      ...DEFAULT_SETTINGS,
      experienceLevel: 'STRATEGIC',
      targetFps: 30,
    });
    const loaded = loadUserSettings();
    expect(loaded.experienceLevel).toBe('STRATEGIC');
    expect(loaded.targetFps).toBe(30);
  });
});
