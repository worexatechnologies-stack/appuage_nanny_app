import React, { useState } from 'react';
import {
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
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
import {
  OtpChallengeState,
  authStyles,
  buildApiPhone,
  formatDisplayPhone,
  validatePhoneInput,
} from './authStyles';

interface NannyLoginScreenProps {
  countryCode: string;
  onOpenCountryPicker: () => void;
  onOtpSent: (challenge: OtpChallengeState) => void;
  onSwitchToSignUp: () => void;
  onGoogleNeedsRegistration?: (info: {
    name?: string;
    email?: string;
    googleSignupToken?: string;
  }) => void;
  onInputFocus?: () => void;
  demoSection?: React.ReactNode;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const NannyLoginScreen: React.FC<NannyLoginScreenProps> = ({
  countryCode,
  onOpenCountryPicker,
  onOtpSent,
  onSwitchToSignUp,
  onGoogleNeedsRegistration,
  onInputFocus,
  demoSection,
}) => {
  const { requestOtp, loginWithPassword, loginWithGoogle } = usePartner();
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360 || height < 700;

  const [loginMethod, setLoginMethod] = useState<'mobile' | 'email'>('mobile');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [infoText, setInfoText] = useState<string | null>(null);

  const cleanPhone = phoneDigits.replace(/\D/g, '').slice(0, 10);

  const handleMobileLogin = async () => {
    if (loading || googleLoading) {
      return;
    }
    setErrorText(null);
    setInfoText(null);
    const phoneErr = validatePhoneInput(countryCode, cleanPhone);
    if (phoneErr) {
      setErrorText(phoneErr);
      return;
    }

    const apiPhone = buildApiPhone(countryCode, cleanPhone);
    setLoading(true);
    try {
      const res = await requestOtp(apiPhone, 'login');
      const demoOtp = res.demoOtp ?? res.demoHint;
      onOtpSent({
        mode: 'login',
        apiPhone,
        countryCode,
        phoneDigits: cleanPhone,
        formattedPhone: formatDisplayPhone(countryCode, cleanPhone),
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

  const handleEmailLogin = async () => {
    if (loading || googleLoading) {
      return;
    }
    setErrorText(null);
    setInfoText(null);
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      setErrorText('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorText('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      await loginWithPassword(email.trim(), password);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Invalid email or password.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (loading || googleLoading) {
      return;
    }
    setErrorText(null);
    setInfoText(null);
    setGoogleLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      await GoogleSignin.signOut().catch(() => {});
      const response = await GoogleSignin.signIn();
      const idToken = response.data?.idToken;
      if (!idToken) {
        setErrorText('Google Sign-In did not return an ID token.');
        return;
      }
      const result = await loginWithGoogle(idToken, 'login');
      if (result?.needsRegistration) {
        if (onGoogleNeedsRegistration) {
          onGoogleNeedsRegistration({
            name: result.name,
            email: result.email,
            googleSignupToken: result.googleSignupToken,
          });
        } else {
          setInfoText(
            'No partner account found for this Google account. Please tap Sign Up to register.',
          );
        }
      }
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
          : 'Unable to sign in with Google right now.',
      );
    } finally {
      setGoogleLoading(false);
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
          Welcome Back
        </Text>
        <Text style={authStyles.heroSubtitle}>
          Sign in with your mobile number, email address, or Google account.
        </Text>
      </GentleEntrance>

      <View
        style={[
          authStyles.authCard,
          isCompact && authStyles.authCardCompact,
        ]}>
        {/* Method Switcher: Mobile vs Email */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: Colors.surfaceWarm,
            borderRadius: 12,
            padding: 4,
            borderWidth: 1,
            borderColor: Colors.border,
          }}>
          <TouchableOpacity
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 9,
              borderRadius: 9,
              backgroundColor:
                loginMethod === 'mobile' ? Colors.forestDeep : 'transparent',
            }}
            onPress={() => {
              setErrorText(null);
              setInfoText(null);
              setLoginMethod('mobile');
            }}
            accessibilityRole="button">
            <Phone
              size={14}
              color={loginMethod === 'mobile' ? Colors.ivory : Colors.midnightNavy}
            />
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: loginMethod === 'mobile' ? Colors.ivory : Colors.midnightNavy,
              }}>
              Mobile Number
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 9,
              borderRadius: 9,
              backgroundColor:
                loginMethod === 'email' ? Colors.forestDeep : 'transparent',
            }}
            onPress={() => {
              setErrorText(null);
              setInfoText(null);
              setLoginMethod('email');
            }}
            accessibilityRole="button">
            <Mail
              size={14}
              color={loginMethod === 'email' ? Colors.ivory : Colors.midnightNavy}
            />
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: loginMethod === 'email' ? Colors.ivory : Colors.midnightNavy,
              }}>
              Email Address
            </Text>
          </TouchableOpacity>
        </View>

        {loginMethod === 'mobile' ? (
          <>
            <View style={authStyles.fieldGroup}>
              <Text style={authStyles.fieldLabel}>MOBILE NUMBER</Text>
              <View style={authStyles.phoneInputRow}>
                <TouchableOpacity
                  style={authStyles.countryPrefix}
                  onPress={onOpenCountryPicker}
                  accessibilityRole="button">
                  <Text style={authStyles.countryText}>{countryCode}</Text>
                  <ChevronDown size={14} color={Colors.forestDeep} />
                </TouchableOpacity>
                <TextInput
                  style={authStyles.phoneInput}
                  value={cleanPhone}
                  onFocus={() => onInputFocus?.()}
                  onChangeText={t => {
                    setErrorText(null);
                    setPhoneDigits(t);
                  }}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={Colors.inkSubtle}
                  keyboardType="phone-pad"
                  returnKeyType="done"
                  onSubmitEditing={handleMobileLogin}
                  maxLength={10}
                />
              </View>
            </View>

            <AtelierButton
              label={loading ? 'Sending OTP...' : 'Send OTP'}
              onPress={handleMobileLogin}
              loading={loading}
              disabled={loading || googleLoading}
              testID="mobile-login-btn"
            />
          </>
        ) : (
          <>
            <View style={authStyles.fieldGroup}>
              <Text style={authStyles.fieldLabel}>EMAIL ADDRESS</Text>
              <View style={authStyles.phoneInputRow}>
                <View style={{ paddingLeft: 12 }}>
                  <Mail size={16} color={Colors.inkMuted} />
                </View>
                <TextInput
                  style={authStyles.phoneInput}
                  value={email}
                  onFocus={() => onInputFocus?.()}
                  onChangeText={t => {
                    setErrorText(null);
                    setEmail(t);
                  }}
                  placeholder="you@example.com"
                  placeholderTextColor={Colors.inkSubtle}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            <View style={authStyles.fieldGroup}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}>
                <Text style={authStyles.fieldLabel}>PASSWORD</Text>
                <TouchableOpacity
                  onPress={() => {
                    setErrorText(null);
                    setInfoText(
                      'Please contact Appuge Support or sign in using Mobile OTP / Google.',
                    );
                  }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: Colors.forestDeep,
                    }}>
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={authStyles.phoneInputRow}>
                <View style={{ paddingLeft: 12 }}>
                  <Lock size={16} color={Colors.inkMuted} />
                </View>
                <TextInput
                  style={authStyles.phoneInput}
                  value={password}
                  onFocus={() => onInputFocus?.()}
                  onChangeText={t => {
                    setErrorText(null);
                    setPassword(t);
                  }}
                  placeholder="Enter password"
                  placeholderTextColor={Colors.inkSubtle}
                  secureTextEntry={!showPassword}
                  returnKeyType="done"
                  onSubmitEditing={handleEmailLogin}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(v => !v)}
                  style={{ paddingHorizontal: 12, justifyContent: 'center' }}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? 'Hide password' : 'Show password'
                  }>
                  {showPassword ? (
                    <EyeOff size={17} color={Colors.inkMuted} />
                  ) : (
                    <Eye size={17} color={Colors.inkMuted} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <AtelierButton
              label={loading ? 'Signing in...' : 'Sign In with Email'}
              onPress={handleEmailLogin}
              loading={loading}
              disabled={loading || googleLoading}
              testID="email-login-btn"
            />
          </>
        )}

        {errorText ? (
          <View style={authStyles.errorBanner}>
            <Text style={authStyles.errorText}>{errorText}</Text>
          </View>
        ) : null}

        {infoText ? (
          <Text style={{ fontSize: 12, color: Colors.forestDeep }}>{infoText}</Text>
        ) : null}

        {/* OR Divider */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            marginVertical: 2,
          }}>
          <View style={{ flex: 1, height: 1, backgroundColor: Colors.border }} />
          <Text style={{ fontSize: 12, fontWeight: '600', color: Colors.inkMuted }}>
            OR
          </Text>
          <View style={{ flex: 1, height: 1, backgroundColor: Colors.border }} />
        </View>

        {/* Option 3: Continue with Google */}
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
          onPress={handleGoogleLogin}
          disabled={loading || googleLoading}
          accessibilityRole="button"
          testID="google-login-btn">
          <Text style={{ fontSize: 16, fontWeight: '700', color: '#4285F4' }}>
            G
          </Text>
          <Text
            style={{
              fontSize: 15,
              fontWeight: '600',
              color: Colors.midnightNavy,
            }}>
            {googleLoading ? 'Signing in...' : 'Continue with Google'}
          </Text>
        </TouchableOpacity>

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            marginTop: 4,
          }}>
          <Text style={{ fontSize: 13, color: Colors.inkMuted }}>
            Don't have an account?
          </Text>
          <TouchableOpacity
            onPress={onSwitchToSignUp}
            accessibilityRole="button"
            testID="switch-to-signup-btn">
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: Colors.forestDeep,
              }}>
              Sign Up
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {demoSection}
    </>
  );
};
