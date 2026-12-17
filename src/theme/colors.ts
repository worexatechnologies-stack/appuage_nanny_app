/**
 * Appuge Nanny Partner — Green & Cream Brand Color System
 *
 * Tuned to the permanent Doctor Partner visual reference:
 * - Deep Forest Green #263D37
 * - Primary Sage Green #557F73
 * - Muted Sage #78998C
 * - Soft Sage #E7EFEB
 * - Light Sage #F0F4F0
 * - Warm Cream #F8F6EF
 * - White Surface #FFFFFF
 * - Input Grey #F0F0F0
 * - Primary Text #26312F
 * - Secondary Text #58615E
 * - Muted Text #89918E
 * - Border #E2E5E1
 */

export const Colors = {
  // Background & Layered Surfaces
  ivory: '#F8F6EF',
  ivoryWarm: '#F0F4F0',
  ivoryDeep: '#E7EFEB',
  surface: '#FFFFFF',
  surfaceWarm: '#F8F6EF',
  surfaceMuted: '#E7EFEB',
  inputGrey: '#F0F0F0',

  // Core Brand Palette (Deep Forest & Sage Green)
  midnightNavy: '#263D37',
  slateBlue: '#557F73',
  softAqua: '#E7EFEB',
  champagneGold: '#C5A46D',
  coolSilver: '#E2E5E1',
  background: '#F8F6EF',

  forestDeep: '#263D37',
  forest: '#557F73',
  forestSoft: '#78998C',

  // Sage Accents
  sage: '#557F73',
  sageDeep: '#263D37',
  sageLight: '#78998C',
  sagePale: '#E7EFEB',
  sageTint: '#F0F4F0',

  // Gold & Accent Tokens
  sand: '#C5A46D',
  sandPale: '#FAF3E6',
  terracotta: '#557F73',
  terracottaDeep: '#263D37',
  terracottaPale: '#E7EFEB',

  gold: '#C5A46D',
  goldDeep: '#8B6B35',
  goldPale: '#FAF3E6',

  // Accessible Ink Hierarchy
  inkPrimary: '#26312F',
  inkSecondary: '#58615E',
  inkMuted: '#89918E',
  inkSubtle: '#89918E',
  inkInverse: '#FFFFFF',

  // Hairlines & Borders
  border: '#E2E5E1',
  borderSubtle: '#ECEEEB',
  divider: '#E2E5E1',

  // Semantic Status Tokens
  success: '#2B7A5E',
  warning: '#D4882A',
  error: '#8B6B35',
  info: '#557F73',

  verifiedBg: '#E7EFEB',
  verifiedText: '#263D37',
  verifiedBorder: '#B9D6C9',

  pendingBg: '#FAF3E6',
  pendingText: '#8B6B35',
  pendingBorder: '#ECD3A1',

  dangerBg: '#FAF3E6',
  dangerText: '#8B6B35',
  dangerBorder: '#ECD3A1',

  offlineBg: '#F0F0F0',
  offlineText: '#58615E',
  offlineBorder: '#E2E5E1',

  // Compatibility aliases
  cream: '#F8F6EF',
  creamLight: '#FFFFFF',
  forestDark: '#263D37',
  goldWarm: '#C5A46D',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export type AppColors = typeof Colors;
export default Colors;
