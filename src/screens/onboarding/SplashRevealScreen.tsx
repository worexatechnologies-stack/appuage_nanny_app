import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, FontFamilies, Spacing, Typography } from '../../theme';
import { BrandHeartbeatLine } from '../../components/illustrations/CareIllustrations';
import { useReducedMotion } from '../../utils/motion';

const IS_TEST =
  (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env
    ?.NODE_ENV === 'test';

interface SplashRevealScreenProps {
  onFinish?: () => void;
  durationMs?: number;
}

export const SplashRevealScreen: React.FC<SplashRevealScreenProps> = ({
  onFinish,
  durationMs = 1900,
}) => {
  const reduceMotion = useReducedMotion();
  const fade = useRef(
    new Animated.Value(IS_TEST || reduceMotion ? 1 : 0),
  ).current;
  const scale = useRef(
    new Animated.Value(IS_TEST || reduceMotion ? 1 : 0.94),
  ).current;

  useEffect(() => {
    if (IS_TEST) {
      return;
    }

    if (!reduceMotion) {
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 1,
          duration: 550,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 7,
          tension: 50,
          useNativeDriver: true,
        }),
      ]).start();
    }

    if (!onFinish) {
      return;
    }

    const timer = setTimeout(() => {
      onFinish();
    }, reduceMotion ? 800 : durationMs);

    return () => clearTimeout(timer);
  }, [durationMs, fade, onFinish, reduceMotion, scale]);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View />

      <Animated.View
        style={[
          styles.centerBlock,
          { opacity: fade, transform: [{ scale }] },
        ]}>
        <Image
          source={require('../../assets/appuge-logo.jpg')}
          style={styles.logoImage}
          resizeMode="contain"
          accessibilityLabel="Appuge Nanny Partner logo"
        />

        <Text style={styles.partnerKicker}>NANNY PARTNER</Text>

        <BrandHeartbeatLine
          width={220}
          height={60}
          reduceMotion={IS_TEST || reduceMotion}
        />
      </Animated.View>

      <View style={styles.footer}>
        <ActivityIndicator size="small" color={Colors.midnightNavy} />
        <Text style={Typography.caption}>Preparing your care workspace</Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.white,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xxxl,
  },
  centerBlock: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  logoImage: {
    width: 190,
    height: 190,
  },
  partnerKicker: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    letterSpacing: 3.4,
    fontWeight: '700',
    color: Colors.midnightNavy,
  },
  footer: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
});
