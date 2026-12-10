import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Radii, Spacing, Typography } from '../../theme';
import { useReducedMotion } from '../../utils/motion';
import { AtelierButton } from './AtelierButton';

interface StepProgressBarProps {
  currentStep: number;
  totalSteps: number;
  stepTitle: string;
}

export const StepProgressBar: React.FC<StepProgressBarProps> = ({
  currentStep,
  totalSteps,
  stepTitle,
}) => {
  return (
    <View style={styles.stepWrap} accessibilityRole="progressbar">
      <View style={styles.stepHeader}>
        <Text style={Typography.kicker}>
          STEP {currentStep} OF {totalSteps}
        </Text>
        <Text style={Typography.captionStrong}>{stepTitle}</Text>
      </View>
      <View style={styles.trackRow}>
        {Array.from({ length: totalSteps }).map((_, idx) => {
          const stepNum = idx + 1;
          const isCompleted = stepNum < currentStep;
          const isCurrent = stepNum === currentStep;
          return (
            <View
              key={stepNum}
              style={[
                styles.segment,
                isCompleted && styles.segmentDone,
                isCurrent && styles.segmentCurrent,
              ]}
            />
          );
        })}
      </View>
    </View>
  );
};

interface SkeletonBlockProps {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export const SkeletonBlock: React.FC<SkeletonBlockProps> = ({
  width = '100%',
  height = 16,
  borderRadius = Radii.sm,
  style,
}) => {
  const reduceMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(0.75);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 850,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: Colors.ivoryDeep,
          opacity,
        },
        style,
      ]}
    />
  );
};

export const CareSkeletonList: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <View style={styles.skeletonList}>
    {Array.from({ length: count }).map((_, i) => (
      <View key={i} style={styles.skeletonCard}>
        <SkeletonBlock width="42%" height={12} />
        <SkeletonBlock width="78%" height={20} style={{ marginTop: 10 }} />
        <SkeletonBlock width="60%" height={13} style={{ marginTop: 8 }} />
        <View style={styles.skeletonRow}>
          <SkeletonBlock width="44%" height={38} borderRadius={Radii.md} />
          <SkeletonBlock width="44%" height={38} borderRadius={Radii.md} />
        </View>
      </View>
    ))}
  </View>
);

interface EmptyStateViewProps {
  illustration?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export const EmptyStateView: React.FC<EmptyStateViewProps> = ({
  illustration,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}) => (
  <View style={styles.emptyWrap}>
    {illustration ? <View style={styles.illustrationBox}>{illustration}</View> : null}
    <Text style={[Typography.sectionTitle, styles.emptyTitle]}>{title}</Text>
    <Text style={[Typography.body, styles.emptyDesc]}>{description}</Text>
    {actionLabel && onAction ? (
      <AtelierButton
        label={actionLabel}
        onPress={onAction}
        style={styles.emptyPrimaryBtn}
      />
    ) : null}
    {secondaryActionLabel && onSecondaryAction ? (
      <AtelierButton
        label={secondaryActionLabel}
        onPress={onSecondaryAction}
        variant="ghost"
        style={{ marginTop: Spacing.xs }}
      />
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  stepWrap: {
    gap: 8,
  },
  stepHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  trackRow: {
    flexDirection: 'row',
    gap: 6,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.ivoryDeep,
  },
  segmentDone: {
    backgroundColor: Colors.sage,
  },
  segmentCurrent: {
    backgroundColor: Colors.forestDeep,
  },
  skeletonList: {
    gap: Spacing.md,
  },
  skeletonCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  skeletonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
  },
  illustrationBox: {
    marginBottom: Spacing.base,
  },
  emptyTitle: {
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  emptyDesc: {
    textAlign: 'center',
    maxWidth: 310,
    marginBottom: Spacing.lg,
  },
  emptyPrimaryBtn: {
    minWidth: 200,
  },
});
