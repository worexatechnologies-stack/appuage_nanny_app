import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors, Radii, Shadows, Spacing } from '../../theme';

interface AtelierSurfaceProps {
  children: React.ReactNode;
  tone?: 'ivory' | 'warm' | 'sage' | 'forest' | 'sand';
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const AtelierSurface: React.FC<AtelierSurfaceProps> = ({
  children,
  tone = 'ivory',
  elevated = true,
  style,
}) => {
  return (
    <View
      style={[
        styles.base,
        tone === 'ivory' && styles.ivory,
        tone === 'warm' && styles.warm,
        tone === 'sage' && styles.sage,
        tone === 'forest' && styles.forest,
        tone === 'sand' && styles.sand,
        elevated && tone !== 'forest' && Shadows.soft,
        elevated && tone === 'forest' && Shadows.card,
        style,
      ]}>
      {children}
    </View>
  );
};

export const HairlineDivider: React.FC<{ style?: StyleProp<ViewStyle> }> = ({
  style,
}) => <View style={[styles.divider, style]} />;

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.xl,
    padding: Spacing.base,
  },
  ivory: {
    backgroundColor: Colors.surface,
  },
  warm: {
    backgroundColor: Colors.ivoryWarm,
  },
  sage: {
    backgroundColor: Colors.sagePale,
  },
  sand: {
    backgroundColor: Colors.sandPale,
  },
  forest: {
    backgroundColor: Colors.forestDeep,
  },
  divider: {
    height: StyleSheet.hairlineWidth || 1,
    backgroundColor: Colors.borderSubtle,
    width: '100%',
  },
});
