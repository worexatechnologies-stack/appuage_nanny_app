import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Check, ChevronRight } from 'lucide-react-native';
import { Colors, FontFamilies, Radii, Spacing, Typography } from '../../theme';

interface EditorialSectionHeaderProps {
  title: string;
  kicker?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTestID?: string;
}

export const EditorialSectionHeader: React.FC<EditorialSectionHeaderProps> = ({
  title,
  kicker,
  actionLabel,
  onAction,
  actionTestID,
}) => (
  <View style={styles.sectionHeader}>
    <View style={styles.sectionTitleWrap}>
      {kicker ? <Text style={Typography.kicker}>{kicker}</Text> : null}
      <Text style={Typography.sectionTitle}>{title}</Text>
    </View>
    {actionLabel && onAction ? (
      <TouchableOpacity
        style={styles.sectionActionBtn}
        onPress={onAction}
        accessibilityRole="button"
        testID={actionTestID}>
        <Text style={styles.sectionActionText}>{actionLabel}</Text>
        <ChevronRight size={14} color={Colors.midnightNavy} />
      </TouchableOpacity>
    ) : null}
  </View>
);

export interface TimelineStepItem {
  id: string;
  title: string;
  subtitle?: string;
  state: 'done' | 'active' | 'pending' | 'error';
}

export const TimelineStepList: React.FC<{ items: TimelineStepItem[] }> = ({
  items,
}) => (
  <View style={styles.timelineWrap}>
    {items.map((item, idx) => {
      const isLast = idx === items.length - 1;
      const dotBg =
        item.state === 'done'
          ? Colors.success
          : item.state === 'active'
            ? Colors.midnightNavy
            : item.state === 'error'
              ? Colors.error
              : Colors.coolSilver;
      return (
        <View key={item.id} style={styles.timelineRow}>
          <View style={styles.timelineRail}>
            <View style={[styles.timelineDot, { backgroundColor: dotBg }]}>
              {item.state === 'done' ? (
                <Check size={11} color={Colors.white} strokeWidth={2.5} />
              ) : item.state === 'active' ? (
                <View style={styles.timelineInnerDot} />
              ) : null}
            </View>
            {!isLast ? <View style={styles.timelineLine} /> : null}
          </View>
          <View style={styles.timelineBody}>
            <Text
              style={[
                styles.timelineTitle,
                item.state === 'pending' && { color: Colors.inkMuted },
              ]}>
              {item.title}
            </Text>
            {item.subtitle ? (
              <Text style={Typography.caption}>{item.subtitle}</Text>
            ) : null}
          </View>
        </View>
      );
    })}
  </View>
);

export const SkeletonBox: React.FC<{
  height?: number;
  width?: number | `${number}%`;
  radius?: number;
  style?: ViewStyle;
}> = ({ height = 18, width = '100%', radius = Radii.md, style }) => {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.9,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          height,
          width,
          borderRadius: radius,
          backgroundColor: Colors.coolSilver,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sectionTitleWrap: {
    flex: 1,
    gap: 2,
  },
  sectionActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  sectionActionText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.midnightNavy,
  },
  timelineWrap: {
    gap: 2,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.sm + 2,
  },
  timelineRail: {
    width: 22,
    alignItems: 'center',
  },
  timelineDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  timelineInnerDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.white,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    minHeight: 18,
    backgroundColor: Colors.coolSilver,
    marginVertical: 3,
  },
  timelineBody: {
    flex: 1,
    paddingBottom: Spacing.md,
    gap: 2,
  },
  timelineTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.midnightNavy,
  },
});
