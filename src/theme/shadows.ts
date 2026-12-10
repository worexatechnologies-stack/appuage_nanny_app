import { Platform, ViewStyle } from 'react-native';
import { Colors } from './colors';

export const Shadows: Record<'none' | 'soft' | 'card' | 'elevated', ViewStyle> = {
  none: {},
  soft: Platform.select({
    ios: {
      shadowColor: Colors.forestDeep,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 8,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }) as ViewStyle,
  card: Platform.select({
    ios: {
      shadowColor: Colors.forestDeep,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
    },
    android: {
      elevation: 2,
    },
    default: {},
  }) as ViewStyle,
  elevated: Platform.select({
    ios: {
      shadowColor: Colors.forestDeep,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.1,
      shadowRadius: 24,
    },
    android: {
      elevation: 4,
    },
    default: {},
  }) as ViewStyle,
};
