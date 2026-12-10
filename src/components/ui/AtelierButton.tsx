import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Colors, FontFamilies, MIN_TOUCH_TARGET, Radii, Shadows, Spacing } from '../../theme';

export type AtelierButtonVariant = 'primary' | 'secondary' | 'terracotta' | 'ghost' | 'danger';

interface AtelierButtonProps {
  label: string;
  onPress: () => void;
  variant?: AtelierButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityHint?: string;
  testID?: string;
}

export const AtelierButton: React.FC<AtelierButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  style,
  textStyle: customTextStyle,
  accessibilityHint,
  testID,
}) => {
  const isDisabled = disabled || loading;

  const containerStyle = [
    styles.base,
    variant === 'primary' && styles.primary,
    variant === 'secondary' && styles.secondary,
    variant === 'terracotta' && styles.terracotta,
    variant === 'ghost' && styles.ghost,
    variant === 'danger' && styles.danger,
    isDisabled && styles.disabled,
    style,
  ];

  const textStyle = [
    styles.label,
    variant === 'primary' && styles.labelInverse,
    variant === 'terracotta' && styles.labelInverse,
    variant === 'secondary' && styles.labelForest,
    variant === 'ghost' && styles.labelForest,
    variant === 'danger' && styles.labelDanger,
    customTextStyle,
  ];

  const spinnerColor =
    variant === 'primary' || variant === 'terracotta'
      ? Colors.inkInverse
      : variant === 'danger'
        ? Colors.dangerText
        : Colors.forestDeep;

  return (
    <TouchableOpacity
      style={containerStyle}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      testID={testID}>
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor} />
      ) : (
        <View style={styles.innerRow}>
          {leftIcon ? <View style={styles.iconSlot}>{leftIcon}</View> : null}
          <Text style={textStyle} numberOfLines={1}>
            {label}
          </Text>
          {rightIcon ? <View style={styles.iconSlot}>{rightIcon}</View> : null}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: Colors.forestDeep,
    ...Shadows.soft,
  },
  terracotta: {
    backgroundColor: Colors.terracotta,
    ...Shadows.soft,
  },
  secondary: {
    backgroundColor: Colors.ivory,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  ghost: {
    backgroundColor: 'transparent',
    paddingHorizontal: Spacing.sm,
  },
  danger: {
    backgroundColor: Colors.dangerBg,
    borderWidth: 1,
    borderColor: Colors.dangerBorder,
  },
  disabled: {
    opacity: 0.52,
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSlot: {
    marginHorizontal: 5,
  },
  label: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  labelInverse: {
    color: Colors.inkInverse,
  },
  labelForest: {
    color: Colors.forestDeep,
  },
  labelDanger: {
    color: Colors.dangerText,
  },
});
