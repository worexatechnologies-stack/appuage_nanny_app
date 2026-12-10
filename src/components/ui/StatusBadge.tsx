import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Navigation,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Award,
  WifiOff,
  XCircle,
} from 'lucide-react-native';
import { Colors, FontFamilies, Radii, Spacing } from '../../theme';

export type StatusTone =
  | 'verified'
  | 'pending'
  | 'active'
  | 'warning'
  | 'danger'
  | 'neutral'
  | 'gold';

interface StatusBadgeProps {
  label: string;
  tone: StatusTone;
  icon?:
    | 'check'
    | 'shield'
    | 'clock'
    | 'alert'
    | 'cancel'
    | 'travel'
    | 'arrived'
    | 'sparkle'
    | 'offline';
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

const TONE_PALETTE: Record<
  StatusTone,
  { bg: string; text: string; border: string }
> = {
  verified: {
    bg: Colors.verifiedBg,
    text: Colors.verifiedText,
    border: Colors.verifiedBorder,
  },
  pending: {
    bg: Colors.pendingBg,
    text: Colors.pendingText,
    border: Colors.pendingBorder,
  },
  active: {
    bg: Colors.sagePale,
    text: Colors.forestDeep,
    border: Colors.sageLight,
  },
  warning: {
    bg: Colors.terracottaPale,
    text: Colors.terracottaDeep,
    border: Colors.dangerBorder,
  },
  danger: {
    bg: Colors.dangerBg,
    text: Colors.dangerText,
    border: Colors.dangerBorder,
  },
  neutral: {
    bg: Colors.ivoryWarm,
    text: Colors.inkSecondary,
    border: Colors.border,
  },
  gold: {
    bg: Colors.goldPale,
    text: Colors.goldDeep,
    border: Colors.pendingBorder,
  },
};

/**
 * Accessible status pill that always combines icon + text label + surface border
 * so state is never communicated by color alone.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone,
  icon = 'check',
  compact = false,
  style,
}) => {
  const palette = TONE_PALETTE[tone];
  const iconSize = compact ? 12 : 13;

  const renderIcon = () => {
    switch (icon) {
      case 'shield':
        return <ShieldCheck size={iconSize} color={palette.text} strokeWidth={2.2} />;
      case 'clock':
        return <Clock size={iconSize} color={palette.text} strokeWidth={2.2} />;
      case 'alert':
        return <AlertTriangle size={iconSize} color={palette.text} strokeWidth={2.2} />;
      case 'cancel':
        return <XCircle size={iconSize} color={palette.text} strokeWidth={2.2} />;
      case 'travel':
        return <Navigation size={iconSize} color={palette.text} strokeWidth={2.2} />;
      case 'arrived':
        return <MapPin size={iconSize} color={palette.text} strokeWidth={2.2} />;
      case 'sparkle':
        return <Award size={iconSize} color={palette.text} strokeWidth={2.2} />;
      case 'offline':
        return <WifiOff size={iconSize} color={palette.text} strokeWidth={2.2} />;
      case 'check':
      default:
        return tone === 'danger' ? (
          <ShieldAlert size={iconSize} color={palette.text} strokeWidth={2.2} />
        ) : (
          <CheckCircle2 size={iconSize} color={palette.text} strokeWidth={2.2} />
        );
    }
  };

  return (
    <View
      style={[
        styles.badge,
        compact && styles.badgeCompact,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
      accessibilityRole="text"
      accessibilityLabel={label}>
      {renderIcon()}
      <Text
        style={[
          styles.label,
          compact && styles.labelCompact,
          { color: palette.text },
        ]}
        numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  badgeCompact: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  label: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
  },
  labelCompact: {
    fontSize: 11,
  },
});
