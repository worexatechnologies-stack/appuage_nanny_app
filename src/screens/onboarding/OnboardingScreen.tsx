import React from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowRight } from 'lucide-react-native';
import { Colors, Spacing, Typography } from '../../theme';
import {
  BrandCrestSvg,
  CareHandsIllustration,
} from '../../components/illustrations/CareIllustrations';
import { AtelierButton, GentleEntrance } from '../../components/ui';

interface OnboardingScreenProps {
  onComplete: (intent?: 'GET_STARTED' | 'LOGIN') => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  onComplete,
}) => {
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <BrandCrestSvg size={38} />
        <Text style={Typography.kicker}>APPUGE PARTNER</Text>
      </View>

      <GentleEntrance style={styles.center}>
        <CareHandsIllustration size={236} />
        <View style={styles.copyBlock}>
          <Text style={[Typography.heroTitle, styles.title]}>
            Welcome to Appuge
          </Text>
          <Text style={[Typography.bodyLarge, styles.subtitle]}>
            Your care journey starts here.
          </Text>
        </View>
      </GentleEntrance>

      <View style={styles.footer}>
        <AtelierButton
          label="Get Started"
          onPress={() => onComplete('GET_STARTED')}
          rightIcon={<ArrowRight size={17} color={Colors.ivory} />}
          testID="welcome-get-started-btn"
        />
        <AtelierButton
          label="Already a Partner? Login"
          variant="ghost"
          onPress={() => onComplete('LOGIN')}
          testID="welcome-login-btn"
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xl,
    paddingVertical: Spacing.xl,
  },
  copyBlock: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    textAlign: 'center',
    fontSize: 30,
    lineHeight: 36,
  },
  subtitle: {
    textAlign: 'center',
    color: Colors.inkSecondary,
  },
  footer: {
    gap: Spacing.xs,
  },
});
