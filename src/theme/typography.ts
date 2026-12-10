import { Platform, TextStyle } from 'react-native';
import { Colors } from './colors';

export const FontFamilies = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
  sans: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: 'System',
  }),
  sansMedium: Platform.select({
    ios: 'System',
    android: 'sans-serif-medium',
    default: 'System',
  }),
} as const;

export const Typography: Record<string, TextStyle> = {
  heroTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: Colors.inkPrimary,
    fontWeight: '400',
  },
  screenTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 23,
    lineHeight: 28,
    letterSpacing: -0.25,
    color: Colors.inkPrimary,
    fontWeight: '400',
  },
  sectionTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.15,
    color: Colors.inkPrimary,
    fontWeight: '400',
  },
  cardTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 16,
    lineHeight: 22,
    color: Colors.inkPrimary,
    fontWeight: '600',
  },
  kicker: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: Colors.sage,
    fontWeight: '700',
  },
  bodyLarge: {
    fontFamily: FontFamilies.sans,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.inkPrimary,
  },
  body: {
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.inkSecondary,
  },
  bodyStrong: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: Colors.inkPrimary,
  },
  caption: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.inkMuted,
  },
  captionStrong: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: Colors.inkSecondary,
  },
  label: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.5,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  statEditorial: {
    fontFamily: FontFamilies.serif,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.6,
    color: Colors.inkPrimary,
  },
};
