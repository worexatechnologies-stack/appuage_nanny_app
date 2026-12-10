export const Spacing = {
  xxs: 4,
  xs: 6,
  sm: 10,
  md: 14,
  base: 18,
  lg: 22,
  xl: 28,
  xxl: 36,
  xxxl: 48,
} as const;

export const Radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

/** Minimum accessible touch target dimension in dp (48dp per WCAG/Material/HIG) */
export const MIN_TOUCH_TARGET = 48;

export const HitSlop = {
  top: 8,
  bottom: 8,
  left: 8,
  right: 8,
} as const;
