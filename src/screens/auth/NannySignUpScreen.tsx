import React, { useEffect, useRef, useState } from 'react';
import {
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  ArrowRight,
  ChevronDown,
  Lock,
  ShieldCheck,
} from 'lucide-react-native';
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { Colors } from '../../theme';
import { AtelierButton, GentleEntrance } from '../../components/ui';
import { BrandCrestSvg } from '../../components/illustrations/CareIllustrations';
import { usePartner } from '../../context/PartnerContext';
import { GOOGLE_OAUTH_WEB_CLIENT_ID } from '../../services/api/config';
import {
  OtpChallengeState,
  authStyles,
  buildApiPhone,
  formatDisplayPhone,
  validatePhoneInput,
} from './authStyles';

interface NannySignUpScreenProps {
  countryCode: string;
  onOpenCountryPicker: () => void;
  onOtpSent: (challenge: OtpChallengeState) => void;
  onSwitchToLogin: () => void;
  onInputFocus?: (scrollToEnd?: boolean) => void;
}

export const NannySignUpScreen: React.FC<NannySignUpScreenProps> = ({
  countryCode,
  onOpenCountryPicker,
  onOtpSent,
  onSwitchToLogin,
  onInputFocus,
}) => {
  const { requestOtp, loginWithGoogle } = usePartner();
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360 || height < 700;
  const stackLocationRow = width < 380;

  const [fullName, setFullName] = useState('');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [city, setCity] = useState('');
  const [locality, setLocality] = useState('');
  const [focusedField, setFocusedField] = useState<
    'name' | 'phone' | 'city' | 'locality' | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: GOOGLE_OAUTH_WEB_CLIENT_ID,
      offlineAccess: false,
    });
  }, []);

  const handleGoogleSignUp = async () => {
    if (googleLoading || loading) {
      return;
    }
    setErrorText(null);
    setGoogleLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      const idToken = response.data?.idToken;
      if (!idToken) {
        setErrorText('Google Sign-Up did not return an ID token.');
        return;
      }
      await loginWithGoogle(idToken);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      if (
        code === statusCodes.SIGN_IN_CANCELLED ||
        code === statusCodes.IN_PROGRESS
      ) {
        return;
      }
      if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        setErrorText('Google Play Services is not available on this device.');
        return;
      }
      setErrorText(
        err instanceof Error
          ? err.message
          : 'Unable to sign up with Google right now.',
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const phoneRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const cityRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const localityRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const cleanPhone = phoneDigits.replace(/\D/g, '').slice(0, 10);

  const handleContinueAndSendOtp = async () => {
    if (loading) {
      return;
    }
    setErrorText(null);

    const trimmedName = fullName.trim();
    const trimmedCity = city.trim();
    const trimmedLocality = locality.trim();

    if (trimmedName.length < 2) {
      setErrorText('Please enter your full name.');
      return;
    }
    const phoneErr = validatePhoneInput(countryCode, cleanPhone);
    if (phoneErr) {
      setErrorText(phoneErr);
      return;
    }
    if (trimmedCity.length < 2) {
      setErrorText('Please enter your city (e.g. Bengaluru).');
      return;
    }
    if (trimmedLocality.length < 2) {
      setErrorText('Please enter your area or locality (e.g. Indiranagar).');
      return;
    }

    const apiPhone = buildApiPhone(countryCode, cleanPhone);
    setLoading(true);
    try {
      const res = await requestOtp(apiPhone);
      const demoOtp = res.demoOtp ?? res.demoHint;
      onOtpSent({
        mode: 'signup',
        apiPhone,
        countryCode,
        phoneDigits: cleanPhone,
        formattedPhone: formatDisplayPhone(countryCode, cleanPhone),
        name: trimmedName,
        city: trimmedCity,
        locality: trimmedLocality,
        challengeId: res.challengeId,
        expiresInSeconds: res.expiresInSeconds,
        demoMode: res.demoMode ?? Boolean(demoOtp),
        demoOtp,
      });
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Unable to send OTP right now.',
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
            <Text style={authStyles.kickerPillText}>NEW PARTNER SIGN UP</Text>
          </View>
        </View>

        <Text
          style={[
            authStyles.heroTitle,
            isCompact && authStyles.heroTitleCompact,
          ]}>
          Join Appuge as a Nanny
        </Text>
        <Text style={authStyles.heroSubtitle}>
          Create your partner account with your preferred registration method.
        </Text>
      </GentleEntrance>

      <View
        style={[
          authStyles.authCard,
          isCompact && authStyles.authCardCompact,
        ]}>
        <TouchableOpacity
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: Colors.border,
            borderRadius: 14,
            paddingVertical: 13,
            paddingHorizontal: 16,
            opacity: googleLoading ? 0.6 : 1,
          }}
          onPress={handleGoogleSignUp}
          disabled={googleLoading || loading}
          accessibilityRole="button"
          testID="google-signup-btn">
          <Text
            style={{
              fontSize: 16,
              fontWeight: '700',
              color: '#4285F4',
            }}>
            G
          </Text>
          <Text
            style={{
              fontSize: 15,
              fontWeight: '600',
              color: Colors.midnightNavy,
            }}>
            {googleLoading ? 'Connecting with Google...' : 'Continue with Google'}
          </Text>
        </TouchableOpacity>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            marginVertical: 4,
          }}>
          <View style={{ flex: 1, height: 1, backgroundColor: Colors.border }} />
          <Text style={{ fontSize: 12, fontWeight: '600', color: Colors.inkMuted }}>
            OR
          </Text>
          <View style={{ flex: 1, height: 1, backgroundColor: Colors.border }} />
        </View>
        <View style={authStyles.fieldGroup}>
          <Text style={authStyles.fieldLabel}>FULL NAME *</Text>
          <TextInput
            style={[
              authStyles.textInputBox,
              focusedField === 'name' && authStyles.inputFocused,
            ]}
            value={fullName}
            onFocus={() => {
              setFocusedField('name');
              onInputFocus?.(false);
            }}
            onBlur={() => setFocusedField(null)}
            onChangeText={text => {
              setErrorText(null);
              setFullName(text);
            }}
            placeholder="Full legal name"
            placeholderTextColor={Colors.inkSubtle}
            keyboardAppearance="light"
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => phoneRef.current?.focus()}
            accessibilityLabel="Full Name"
            testID="signup-name-input"
          />
        </View>

        <View style={authStyles.fieldGroup}>
          <Text style={authStyles.fieldLabel}>MOBILE NUMBER *</Text>
          <View
            style={[
              authStyles.phoneInputRow,
              focusedField === 'phone' && authStyles.inputFocused,
            ]}>
            <TouchableOpacity
              style={authStyles.countryPrefix}
              onPress={onOpenCountryPicker}
              accessibilityRole="button"
              accessibilityLabel={`Country code ${countryCode}`}>
              <Text style={authStyles.countryText}>{countryCode}</Text>
              <ChevronDown size={14} color={Colors.forestDeep} />
            </TouchableOpacity>

            <TextInput
              ref={phoneRef}
              style={authStyles.phoneInput}
              value={cleanPhone}
              onFocus={() => {
                setFocusedField('phone');
                onInputFocus?.(false);
              }}
              onBlur={() => setFocusedField(null)}
              onChangeText={text => {
                setErrorText(null);
                setPhoneDigits(text.replace(/\D/g, '').slice(0, 10));
              }}
              placeholder="Mobile number"
              placeholderTextColor={Colors.inkSubtle}
              keyboardType="phone-pad"
              keyboardAppearance="light"
              returnKeyType="next"
              onSubmitEditing={() => cityRef.current?.focus()}
              maxLength={10}
              accessibilityLabel="Mobile number"
              testID="signup-phone-input"
            />
          </View>
        </View>

        <View
          style={
            stackLocationRow ? authStyles.rowStacked : authStyles.rowTwoCol
          }>
          <View
            style={[
              authStyles.fieldGroup,
              !stackLocationRow && authStyles.halfCol,
            ]}>
            <Text style={authStyles.fieldLabel}>CITY *</Text>
            <TextInput
              ref={cityRef}
              style={[
                authStyles.textInputBox,
                focusedField === 'city' && authStyles.inputFocused,
              ]}
              value={city}
              onFocus={() => {
                setFocusedField('city');
                onInputFocus?.(true);
              }}
              onBlur={() => setFocusedField(null)}
              onChangeText={text => {
                setErrorText(null);
                setCity(text);
              }}
              placeholder="Bengaluru"
              placeholderTextColor={Colors.inkSubtle}
              keyboardAppearance="light"
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => localityRef.current?.focus()}
              accessibilityLabel="City"
              testID="signup-city-input"
            />
          </View>

          <View
            style={[
              authStyles.fieldGroup,
              !stackLocationRow && authStyles.halfCol,
            ]}>
            <Text style={authStyles.fieldLabel}>AREA / LOCALITY *</Text>
            <TextInput
              ref={localityRef}
              style={[
                authStyles.textInputBox,
                focusedField === 'locality' && authStyles.inputFocused,
              ]}
              value={locality}
              onFocus={() => {
                setFocusedField('locality');
                onInputFocus?.(true);
              }}
              onBlur={() => setFocusedField(null)}
              onChangeText={text => {
                setErrorText(null);
                setLocality(text);
              }}
              placeholder="Indiranagar"
              placeholderTextColor={Colors.inkSubtle}
              keyboardAppearance="light"
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={handleContinueAndSendOtp}
              accessibilityLabel="Area or Locality"
              testID="signup-locality-input"
            />
          </View>
        </View>

        {errorText ? (
          <View style={authStyles.errorBanner}>
            <Text style={authStyles.errorText} accessibilityRole="alert">
              {errorText}
            </Text>
          </View>
        ) : null}

        <AtelierButton
          label="Continue & Send OTP"
          onPress={handleContinueAndSendOtp}
          loading={loading}
          rightIcon={<ArrowRight size={17} color={Colors.inkInverse} />}
          testID="signup-send-otp-btn"
        />

        <View style={authStyles.assuranceRow}>
          <Lock size={13} color={Colors.inkMuted} />
          <Text style={authStyles.assuranceText}>
            Free to apply · Next step: 7-step profile & KYC screening
          </Text>
        </View>
      </View>

      <View style={authStyles.secondarySection}>
        <View style={authStyles.dividerRow}>
          <View style={authStyles.dividerLine} />
          <Text style={authStyles.dividerLabel}>HAVE AN ACCOUNT?</Text>
          <View style={authStyles.dividerLine} />
        </View>

        <TouchableOpacity
          onPress={onSwitchToLogin}
          style={authStyles.bottomLinkBtn}
          accessibilityRole="button"
          testID="switch-to-login-btn">
          <Text style={authStyles.bottomLinkPrompt}>
            Already registered?{' '}
            <Text style={authStyles.bottomLinkHighlight}>Log In</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );
};
