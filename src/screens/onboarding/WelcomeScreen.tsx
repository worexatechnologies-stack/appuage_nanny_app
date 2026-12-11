import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AtelierButton } from '../../components/ui';
import { Colors, FontFamilies, Radii, Shadows, Spacing } from '../../theme';
import { useReducedMotion } from '../../utils/motion';

interface WelcomeScreenProps {
  onGetStarted: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onGetStarted,
}) => {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const isCompact = width < 360 || height < 700;
  const heroHeight = Math.min(Math.max(height * 0.38, 220), 360);

  const logoOpacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const logoScale = useRef(
    new Animated.Value(reduceMotion ? 1 : 0.92),
  ).current;
  const copyOpacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const heroOpacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const ctaOpacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      return;
    }

    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 8,
          tension: 45,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(copyOpacity, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(heroOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(ctaOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, [copyOpacity, ctaOpacity, heroOpacity, logoOpacity, logoScale, reduceMotion]);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isCompact && styles.scrollContentCompact,
        ]}
        showsVerticalScrollIndicator={false}>
        <Animated.View
          style={[
            styles.brandHeader,
            { opacity: logoOpacity, transform: [{ scale: logoScale }] },
          ]}>
          <Image
            source={require('../../assets/appuge-logo.jpg')}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Appuge Care logo"
          />
          <Text style={styles.brandName}>Appuge Care</Text>
        </Animated.View>

        <Animated.View style={[styles.copyBlock, { opacity: copyOpacity }]}>
          <Text style={[styles.heading, isCompact && styles.headingCompact]}>
            Welcome to Appuge Care
          </Text>
          <Text style={styles.tagline}>
            Care That Builds Trust. Opportunities That Matter.
          </Text>
          <Text style={styles.supporting}>
            Your journey towards making a difference in childcare starts here.
          </Text>
        </Animated.View>

        <Animated.View style={[styles.heroFrame, { opacity: heroOpacity }]}>
          <Image
            source={require('../../assets/welcome-hero.jpg')}
            style={[styles.heroImage, { height: heroHeight }]}
            resizeMode="cover"
            accessibilityLabel="Warm nanny caring for a happy child"
          />
        </Animated.View>
      </ScrollView>

      <Animated.View style={[styles.footer, { opacity: ctaOpacity }]}>
        <AtelierButton
          label="Get Started →"
          onPress={onGetStarted}
          testID="welcome-get-started-btn"
        />
      </Animated.View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.xl,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  scrollContentCompact: {
    gap: Spacing.md,
    paddingTop: Spacing.md,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  logo: {
    width: 48,
    height: 48,
  },
  brandName: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: Colors.midnightNavy,
  },
  copyBlock: {
    gap: Spacing.xs,
  },
  heading: {
    fontFamily: FontFamilies.serif,
    fontSize: 30,
    lineHeight: 36,
    color: Colors.midnightNavy,
  },
  headingCompact: {
    fontSize: 25,
    lineHeight: 31,
  },
  tagline: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.forestDeep,
  },
  supporting: {
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.inkMuted,
  },
  heroFrame: {
    borderRadius: Radii.xl,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceWarm,
    ...Shadows.card,
  },
  heroImage: {
    width: '100%',
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
    backgroundColor: Colors.ivory,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
});
