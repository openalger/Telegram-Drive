/**
 * Quiet Utility component metrics. Visual colors remain CSS semantic tokens so
 * runtime custom themes can adapt without rebuilding the application.
 */
export const quietMetrics = {
  controlHeight: { inline: 28, compact: 30, standard: 32, prominent: 36, touch: 44 },
  toolbarHeight: { desktop: 52, mobileMinimum: 60 },
  navigationRowHeight: { desktop: 34, touch: 56 },
  listRowHeight: { desktop: 48, touch: 56 },
  sidebarWidth: { collapsed: 56, expanded: 216 },
  inspectorWidth: 288,
  fileGrid: { gap: 14, minimumCardWidth: 132, minimumCardHeight: 112 },
  dialogWidth: { compact: 440, standard: 720, settings: 940 },
  motionMs: { fast: 120, standard: 160, slow: 220 },
} as const;
