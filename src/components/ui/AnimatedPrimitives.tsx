import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  UIManager,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, ChevronUp, Lock, Radio } from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';
import { useReducedMotion } from '../../utils/motion';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const IS_TEST_ENV =
  (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env
    ?.NODE_ENV === 'test';

const AVAILABILITY_COLORS = {
  online: Colors.success,
  onlineDeep: '#205D46',
  onlineSoft: Colors.verifiedBg,
  navy: '#17243A',
  slateBlue: '#526D91',
  softAqua: '#E9F2F7',
  white: '#FFFFFF',
  trackOffline: '#CFD8E4',
};

/**
 * Tactile native Online / Offline toggle tailored for one-handed use.
 */
interface AnimatedOnlineToggleProps {
  isOnline: boolean;
  isLocked: boolean;
  isUpdating?: boolean;
  subtitle: string;
  onToggle: (nextOnline: boolean) => void;
  testID?: string;
}

export const AnimatedOnlineToggle: React.FC<AnimatedOnlineToggleProps> = ({
  isOnline,
  isLocked,
  isUpdating = false,
  subtitle,
  onToggle,
  testID,
}) => {
  const reduceMotion = useReducedMotion();
  const isTest = IS_TEST_ENV;
  const knobAnim = useRef(new Animated.Value(isOnline ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion || isTest) {
      knobAnim.setValue(isOnline ? 1 : 0);
      return;
    }
    Animated.spring(knobAnim, {
      toValue: isOnline ? 1 : 0,
      friction: 8,
      tension: 70,
      useNativeDriver: true,
    }).start();
  }, [isOnline, isTest, knobAnim, reduceMotion]);

  const knobTranslate = knobAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [3, 27],
  });

  return (
    <TouchableOpacity
      style={[
        styles.toggleCard,
        isOnline ? styles.toggleCardOnline : styles.toggleCardOffline,
      ]}
      onPress={() => onToggle(!isOnline)}
      disabled={isLocked || isUpdating}
      activeOpacity={0.86}
      accessibilityRole="switch"
      accessibilityState={{
        checked: isOnline,
        disabled: isLocked || isUpdating,
        busy: isUpdating,
      }}
      accessibilityLabel={
        isUpdating
          ? 'Updating availability'
          : isLocked
          ? 'Availability locked until verification completes'
          : isOnline
            ? 'Online, receiving requests. Tap to go offline.'
            : 'Offline. Tap to go online.'
      }
      testID={testID}>
      <View style={styles.toggleLeft}>
        <View
          style={[
            styles.toggleIconBadge,
            isOnline ? styles.toggleIconOnline : styles.toggleIconOffline,
          ]}>
          {isUpdating ? (
            <ActivityIndicator
              size="small"
              color={isOnline ? AVAILABILITY_COLORS.white : AVAILABILITY_COLORS.navy}
            />
          ) : isLocked ? (
            <Lock size={18} color={Colors.inkMuted} strokeWidth={2.1} />
          ) : (
            <Radio
              size={18}
              color={isOnline ? AVAILABILITY_COLORS.white : AVAILABILITY_COLORS.navy}
              strokeWidth={2.2}
            />
          )}
        </View>

        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.toggleTitle,
              isOnline && styles.toggleTitleOnline,
            ]}>
            {isLocked
              ? 'Availability Locked'
              : isOnline
                ? 'You’re Online'
                : 'You’re Offline'}
          </Text>
          <Text
            style={[
              styles.toggleSub,
              isOnline && styles.toggleSubOnline,
            ]}
            numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.track,
          isOnline ? styles.trackOnline : styles.trackOffline,
          isLocked && styles.trackLocked,
        ]}>
        <Animated.View
          style={[
            styles.thumb,
            { transform: [{ translateX: knobTranslate }] },
          ]}
        />
      </View>
    </TouchableOpacity>
  );
};

/**
 * Lightweight entrance animation for cards and modals.
 */
export const GentleEntrance: React.FC<{
  children: React.ReactNode;
  delayMs?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ children, delayMs = 0, style }) => {
  const reduceMotion = useReducedMotion();
  const isTest = IS_TEST_ENV;
  const opacity = useRef(
    new Animated.Value(reduceMotion || isTest ? 1 : 0.94),
  ).current;
  const translateY = useRef(
    new Animated.Value(reduceMotion || isTest ? 0 : 4),
  ).current;

  useEffect(() => {
    if (reduceMotion || isTest) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 210,
        delay: delayMs,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 230,
        delay: delayMs,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delayMs, isTest, opacity, reduceMotion, translateY]);

  return (
    <Animated.View
      style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
};

/**
 * Clean mobile bottom sheet modal with rounded handle & safe area padding.
 */
interface BottomSheetModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const BottomSheetModal: React.FC<BottomSheetModalProps> = ({
  visible,
  onClose,
  title,
  children,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.sheetRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.sheetBackdrop} />
        </TouchableWithoutFeedback>

        <View
          style={[
            styles.sheetContainer,
            {
              maxHeight: '84%',
              marginTop: Math.max(insets.top + 12, 28),
              paddingBottom: Math.max(insets.bottom + 12, 24),
            },
          ]}>
          <View style={styles.sheetHandle} />
          {title ? <Text style={styles.sheetTitle}>{title}</Text> : null}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/**
 * Collapsible secondary information drawer for details screens.
 */
interface ExpandableSectionProps {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export const ExpandableSection: React.FC<ExpandableSectionProps> = ({
  title,
  subtitle,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const reduceMotion = useReducedMotion();

  const toggle = () => {
    if (!reduceMotion) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setOpen(prev => !prev);
  };

  return (
    <View style={styles.accordionWrap}>
      <TouchableOpacity
        style={styles.accordionHeader}
        onPress={toggle}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}>
        <View style={{ flex: 1 }}>
          <Text style={Typography.bodyStrong}>{title}</Text>
          {subtitle && !open ? (
            <Text style={Typography.caption} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {open ? (
          <ChevronUp size={18} color={Colors.inkMuted} />
        ) : (
          <ChevronDown size={18} color={Colors.inkMuted} />
        )}
      </TouchableOpacity>
      {open ? <View style={styles.accordionBody}>{children}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  toggleCard: {
    minHeight: 74,
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  toggleCardOnline: {
    backgroundColor: AVAILABILITY_COLORS.online,
    ...Shadows.card,
  },
  toggleCardOffline: {
    backgroundColor: AVAILABILITY_COLORS.softAqua,
    ...Shadows.soft,
  },
  toggleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  toggleIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleIconOnline: {
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  toggleIconOffline: {
    backgroundColor: AVAILABILITY_COLORS.white,
  },
  toggleTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 19,
    color: AVAILABILITY_COLORS.navy,
  },
  toggleTitleOnline: {
    color: AVAILABILITY_COLORS.white,
  },
  toggleSub: {
    ...Typography.caption,
    color: AVAILABILITY_COLORS.slateBlue,
    marginTop: 1,
  },
  toggleSubOnline: {
    color: AVAILABILITY_COLORS.onlineSoft,
  },
  track: {
    width: 58,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
  },
  trackOnline: {
    backgroundColor: AVAILABILITY_COLORS.onlineDeep,
  },
  trackOffline: {
    backgroundColor: AVAILABILITY_COLORS.trackOffline,
  },
  trackLocked: {
    opacity: 0.45,
  },
  thumb: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: AVAILABILITY_COLORS.white,
    ...Shadows.soft,
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(22, 40, 30, 0.42)',
  },
  sheetContainer: {
    backgroundColor: Colors.ivory,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
    ...Shadows.elevated,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.divider,
    alignSelf: 'center',
    marginBottom: 4,
  },
  sheetTitle: {
    ...Typography.sectionTitle,
  },
  accordionWrap: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.base,
  },
  accordionHeader: {
    minHeight: MIN_TOUCH_TARGET + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  accordionBody: {
    paddingBottom: Spacing.base,
    gap: Spacing.xs,
  },
});
