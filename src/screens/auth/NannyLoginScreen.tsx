import React, { useEffect, useState } from 'react';
import {
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { Colors } from '../../theme';
import { AtelierButton, GentleEntrance } from '../../components/ui';
import { BrandCrestSvg } from '../../components/illustrations/CareIllustrations';
import { usePartner } from '../../context/PartnerContext';
import { GOOGLE_OAUTH_WEB_CLIENT_ID } from '../../services/api/config';
import { OtpChallengeState, authStyles } from './authStyles';

interface NannyLoginScreenProps {
  countryCode: string;
  onOpenCountryPicker: () => void;
  onOtpSent: (challenge: OtpChallengeState) => void;
  onSwitchToSignUp: () => void;
  onInputFocus?: () => void;
  demoSection?: React.ReactNode;
}

export const NannyLoginScreen: React.FC<NannyLoginScreenProps> = ({
  onSwitchToSignUp,
  demoSection,
}) => {
  const { loginWithGoogle } = usePartner();
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360 || height < 700;

  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: GOOGLE_OAUTH_WEB_CLIENT_ID,
      offlineAccess: false,
    });
  }, []);

  const handleGoogleLogin = async () => {
    if (loading) {
      return;
    }
    setErrorText(null);
    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      const idToken = response.data?.idToken;
      if (!idToken) {
        setErrorText('Google Sign-In did not return an ID token.');
        return;
      }
      await loginWithGoogle(idToken);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === statusCodes.SIGN_IN_CANCELLED) {
        return;
      }
      if (code === statusCodes.IN_PROGRESS) {
        return;
      }
      if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        setErrorText('Google Play Services is not available on this device.');
        return;
      }
      setErrorText(
        err instanceof Error
          ? err.message
          : 'Unable to sign in with Google right now.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <GentleEntrance style={authStyles.headerBlock}>
        <View style={authStyles.brandRow}>
          <View style={authStyles.crestFrame}>
            <BrandCrestSvg size={44} />
          </View>
          <View style={authStyles.kickerPill}>
            <ShieldCheck size={13} color={Colors.goldDeep} />
            <Text style={authStyles.kickerPillText}>VERIFIED CARE NETWORK</Text>
          </View>
        </View>

        <Text
          style={[
            authStyles.heroTitle,
            isCompact && authStyles.heroTitleCompact,
          ]}>
          Nanny Partner Login
        </Text>
        <Text style={authStyles.heroSubtitle}>
          Sign in with your Google account to continue.
        </Text>
      </GentleEntrance>

      <View
        style={[
          authStyles.authCard,
          isCompact && authStyles.authCardCompact,
        ]}>
        {errorText ? (
          <View style={authStyles.errorBanner}>
            <Text style={authStyles.errorText}>{errorText}</Text>
          </View>
        ) : null}

        <AtelierButton
          label={loading ? 'Signing in...' : 'Continue with Google'}
          onPress={handleGoogleLogin}
          loading={loading}
          disabled={loading}
          testID="google-login-btn"
        />

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            marginTop: 4,
          }}>
          <Text style={{ fontSize: 13, color: '#6E6862' }}>
            New to Appuge Care?
          </Text>
          <TouchableOpacity
            onPress={onSwitchToSignUp}
            accessibilityRole="button"
            testID="switch-to-signup-btn">
            <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.forestDeep }}>
              Create a Nanny Account
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {demoSection}
    </>
  );
};
