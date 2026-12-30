/**
 * Appuge Nanny Partner — Clean Calm Blue & Crisp White Brand Color System
 *
 * Simple, trustworthy, single-accent palette:
 * - Deep Navy #1E3A5F
 * - Primary Calm Blue #2563EB
 * - Soft Blue #60A5FA
 * - Ice Blue Tint #EFF6FF
 * - Pale Sky #F1F5F9
 * - Clean Off-White #F8FAFC
 * - White Surface #FFFFFF
 * - Input Surface #F1F5F9
 * - Primary Text #0F172A
 * - Secondary Text #475569
 * - Muted Text #64748B
 * - Border #E2E8F0
 */

export const Colors = {
  // Background & Layered Surfaces
  ivory: '#F8FAFC',
  ivoryWarm: '#F1F5F9',
  ivoryDeep: '#EFF6FF',
  surface: '#FFFFFF',
  surfaceWarm: '#F8FAFC',
  surfaceMuted: '#EFF6FF',
  inputGrey: '#F1F5F9',

  // Core Brand Palette (Single Calm Blue)
  midnightNavy: '#1E3A5F',
  slateBlue: '#2563EB',
  softAqua: '#EFF6FF',
  champagneGold: '#2563EB',
  coolSilver: '#E2E8F0',
  background: '#F8FAFC',

  forestDeep: '#1E3A5F',
  forest: '#2563EB',
  forestSoft: '#60A5FA',

  // Primary Blue Accents (compat token names preserved)
  sage: '#2563EB',
  sageDeep: '#1E3A5F',
  sageLight: '#60A5FA',
  sagePale: '#EFF6FF',
  sageTint: '#F1F5F9',

  // Accent Tokens (kept unified with Calm Blue)
  sand: '#2563EB',
  sandPale: '#EFF6FF',
  terracotta: '#2563EB',
  terracottaDeep: '#1E3A5F',
  terracottaPale: '#EFF6FF',

  gold: '#2563EB',
  goldDeep: '#1E40AF',
  goldPale: '#EFF6FF',

  // Accessible Ink Hierarchy
  inkPrimary: '#0F172A',
  inkSecondary: '#475569',
  inkMuted: '#64748B',
  inkSubtle: '#64748B',
  inkInverse: '#FFFFFF',

  // Hairlines & Borders
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',
  divider: '#E2E8F0',

  // Semantic Status Tokens
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
  info: '#2563EB',

  verifiedBg: '#EFF6FF',
  verifiedText: '#1E3A5F',
  verifiedBorder: '#BFDBFE',

  pendingBg: '#FEF3C7',
  pendingText: '#92400E',
  pendingBorder: '#FDE68A',

  dangerBg: '#FEF2F2',
  dangerText: '#B91C1C',
  dangerBorder: '#FECACA',

  offlineBg: '#F1F5F9',
  offlineText: '#475569',
  offlineBorder: '#E2E8F0',

  // Compatibility aliases
  cream: '#F8FAFC',
  creamLight: '#FFFFFF',
  forestDark: '#1E3A5F',
  goldWarm: '#2563EB',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export type AppColors = typeof Colors;
export default Colors;
