/**
 * Appuge Nanny Partner — Official Brand Color System
 *
 * Derived from the official Appuge Mother & Child Crimson Logo:
 * - Brand Crimson #C62E3E
 * - Coral Rose #DF4C5D
 * - Soft Rose Blush #FCE8EB / #FDF2F4
 * - Warm Porcelain Background #FFFBFB
 * - White Surface #FFFFFF
 * - Deep Espresso-Plum Ink #231418
 * - Muted Rose-Slate Ink #7B646B
 * - Rose-Silver Borders #EADCDF
 * - Champagne Gold #C5A46D
 */

export const Colors = {
  // Background & Layered Surfaces
  ivory: '#FFFBFB',
  ivoryWarm: '#FDF2F4',
  ivoryDeep: '#F7DFE3',
  surface: '#FFFFFF',
  surfaceWarm: '#FFF6F7',
  surfaceMuted: '#FCE8EB',

  // Core Brand Palette (Appuge Crimson & Rose)
  midnightNavy: '#C62E3E',
  slateBlue: '#9E3E4B',
  softAqua: '#FDF2F4',
  champagneGold: '#C5A46D',
  coolSilver: '#EADCDF',
  background: '#FFFBFB',

  forestDeep: '#C62E3E',
  forest: '#A82231',
  forestSoft: '#DF4C5D',

  // Rose & Blush Accents
  sage: '#9E3E4B',
  sageDeep: '#7D2935',
  sageLight: '#F4B6BE',
  sagePale: '#FDF2F4',
  sageTint: '#FFF6F7',

  // Champagne Gold & Coral Accents
  sand: '#C5A46D',
  sandPale: '#FAF3E6',
  terracotta: '#C62E3E',
  terracottaDeep: '#9B1D2B',
  terracottaPale: '#FCECEE',

  // Gold Accents
  gold: '#C5A46D',
  goldDeep: '#8B6B35',
  goldPale: '#FAF3E6',

  // Accessible Ink Hierarchy
  inkPrimary: '#231418',
  inkSecondary: '#543F45',
  inkMuted: '#7B646B',
  inkSubtle: '#7B646B',
  inkInverse: '#FFFFFF',

  // Hairlines & Borders
  border: '#EADCDF',
  borderSubtle: '#F3E8EA',
  divider: '#EADCDF',

  // Semantic Status Tokens
  success: '#2B7A5E',
  warning: '#D4882A',
  error: '#C62E3E',
  info: '#9E3E4B',

  verifiedBg: '#EAF5F0',
  verifiedText: '#2B7A5E',
  verifiedBorder: '#B9DFD0',

  pendingBg: '#FDF4E6',
  pendingText: '#9E6B1E',
  pendingBorder: '#ECD3A1',

  dangerBg: '#FCECEE',
  dangerText: '#C62E3E',
  dangerBorder: '#F2BFC5',

  offlineBg: '#F6ECEE',
  offlineText: '#7B646B',
  offlineBorder: '#EADCDF',

  // Compatibility aliases
  cream: '#FDF2F4',
  creamLight: '#FFFBFB',
  forestDark: '#C62E3E',
  blush: '#EF7B88',
  goldWarm: '#C5A46D',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export type AppColors = typeof Colors;
export default Colors;
