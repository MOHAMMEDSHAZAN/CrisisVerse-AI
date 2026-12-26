export type ExperienceLevel = 'BEGINNER' | 'STRATEGIC' | 'EXPERT';

export const DESIGN_TOKENS = {
  colors: {
    midnightNavy: '#0B1120',
    steelBlue: '#182638',
    emergencyAmber: '#FFB020',
    tacticalCyan: '#22C5E5',
    primaryText: '#F2F5F9',
    success: '#22C55E',
    danger: '#EF4444',
  },
  typography: {
    headingFont: "'Rajdhani', 'Barlow Condensed', system-ui, sans-serif",
    bodyFont: "'Inter', system-ui, -apple-system, sans-serif",
  },
  spacing: {
    panelPadding: '1rem',
    touchTargetMinPx: 48,
  },
  borders: {
    panel: '1px solid rgba(34, 197, 229, 0.22)',
    amber: '1px solid rgba(255, 176, 32, 0.45)',
  },
} as const;
