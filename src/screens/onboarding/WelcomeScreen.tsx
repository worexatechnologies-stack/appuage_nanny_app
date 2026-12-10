import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Video from 'react-native-video';
import { AtelierButton } from '../../components/ui';
import { Colors, Spacing } from '../../theme';

interface WelcomeScreenProps {
  onGetStarted: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onGetStarted,
}) => {
  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <Video
        source={require('../../assets/appuge-logo-animation.mp4')}
        style={StyleSheet.absoluteFill}
        resizeMode="contain"
        repeat
        muted
        playInBackground={false}
        playWhenInactive={false}
      />
      <SafeAreaView style={styles.overlay} edges={['bottom']}>
        <View style={styles.footer}>
          <AtelierButton
            label="Get Started"
            onPress={onGetStarted}
            testID="welcome-get-started-btn"
          />
        </View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
  },
});
