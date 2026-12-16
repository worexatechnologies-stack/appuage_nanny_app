import React, { useEffect, useRef, useState } from 'react';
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
import { PartnerApiError, getSafeErrorMessage } from '../../services/api/errors';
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
  onSwitchToSignUp: () => void;
  onOtpRequired?: (challenge: OtpChallengeState) => void;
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
  onSwitchToSignUp,
  onOtpRequired,
  onGoogleNeedsRegistration,
  onInputFocus,
  demoSection,
}) => {
  const { loginWithPassword, loginWithGoogle } = usePartner();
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
  const [errorRetryable, setErrorRetryable] = useState(false);
  const [lastAuthAttempt, setLastAuthAttempt] = useState<'password' | 'google' | null>(null);
  const [infoText, setInfoText] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const submitLockRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const cleanPhone = phoneDigits.replace(/\D/g, '').slice(0, 10);

  const submitPasswordLogin = async () => {
    if (submitLockRef.current || loading || googleLoading) {
      return;
    }
    setErrorText(null);
    setErrorRetryable(false);
    setInfoText(null);

    let phoneOrEmail = '';
    if (loginMethod === 'mobile') {
      const phoneErr = validatePhoneInput(countryCode, cleanPhone);
      if (phoneErr) {
        setErrorText(phoneErr);
        return;
      }
      phoneOrEmail = buildApiPhone(countryCode, cleanPhone);
    } else {
      if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
        setErrorText('Please enter a valid email address.');
        return;
      }
      phoneOrEmail = email.trim();
    }

    if (!password) {
      setErrorText('Please enter your password.');
      return;
    }

    submitLockRef.current = true;
    setLastAuthAttempt('password');
    setLoading(true);
    try {
      const res = await loginWithPassword(phoneOrEmail, password);
      if (!mountedRef.current) {
        return;
      }
      if (res?.requiresOtp && res.challengeId) {
        if (onOtpRequired) {
          const fallbackPhone = res.phone || phoneOrEmail;
          onOtpRequired({
            mode: 'login',
            apiPhone: fallbackPhone,
            countryCode,
            phoneDigits: cleanPhone,
            formattedPhone:
              loginMethod === 'mobile'
                ? formatDisplayPhone(countryCode, cleanPhone)
                : fallbackPhone,
            challengeId: res.challengeId,
          });
        } else {
          setInfoText(
            res.message ||
              'Additional OTP verification is required to complete sign-in.',
          );
        }
      }
    } catch (err) {
      if (!mountedRef.current) {
        return;
      }
      setErrorRetryable(err instanceof PartnerApiError && err.retryable);
      setErrorText(getSafeErrorMessage(err, 'Invalid credentials.'));
    } finally {
      submitLockRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  const handleGoogleLogin = async () => {
    if (submitLockRef.current || loading || googleLoading) {
      return;
    }
    setErrorText(null);
    setErrorRetryable(false);
    setInfoText(null);
    submitLockRef.current = true;
    setLastAuthAttempt('google');
    setGoogleLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      await GoogleSignin.signOut().catch(() => {});
      const response = await GoogleSignin.signIn();
      if (!mountedRef.current) {
        return;
      }
      const idToken = response.data?.idToken;
      if (!idToken) {
        setErrorText('Google Sign-In did not return an ID token.');
        return;
      }
      const result = await loginWithGoogle(idToken, 'login');
      if (!mountedRef.current) {
        return;
      }
      if (result?.requiresOtp && result.challengeId) {
        if (onOtpRequired) {
          onOtpRequired({
            mode: 'login',
            apiPhone: result.phone || '',
            countryCode,
            phoneDigits: '',
            formattedPhone: result.phone || 'your registered number',
            challengeId: result.challengeId,
          });
        } else {
          setInfoText(
            result.message ||
              'Additional OTP verification is required to complete sign-in.',
          );
        }
        return;
      }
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
      if (!mountedRef.current) {
        return;
      }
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
      setErrorRetryable(err instanceof PartnerApiError && err.retryable);
      setErrorText(
        getSafeErrorMessage(err, 'Unable to sign in with Google right now.'),
      );
    } finally {
      submitLockRef.current = false;
      if (mountedRef.current) {
        setGoogleLoading(false);
      }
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
            accessibilityRole="button"
            testID="method-mobile-tab">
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
            testID="method-email-tab"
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
                returnKeyType="next"
                maxLength={10}
                testID="mobile-login-input"
              />
            </View>
          </View>
        ) : (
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
                testID="email-login-input"
              />
            </View>
          </View>
        )}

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
                  'Please contact Appuge Support or sign in using Google.',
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
              onSubmitEditing={submitPasswordLogin}
              testID="login-password-input"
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
          label={loading ? 'Signing in...' : 'Sign In'}
          onPress={submitPasswordLogin}
          loading={loading}
          disabled={loading || googleLoading}
          testID={loginMethod === 'mobile' ? 'mobile-login-btn' : 'email-login-btn'}
        />

        {errorText ? (
          <View style={authStyles.errorBanner} accessibilityRole="alert">
            <Text style={authStyles.errorText}>{errorText}</Text>
            {errorRetryable ? (
              <TouchableOpacity
                onPress={() => {
                  if (lastAuthAttempt === 'google') {
                    void handleGoogleLogin();
                  } else {
                    void submitPasswordLogin();
                  }
                }}
                style={{ marginTop: 8, alignSelf: 'flex-start' }}
                accessibilityRole="button"
                testID="login-retry-btn">
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: Colors.forestDeep,
                  }}>
                  Try Again
                </Text>
              </TouchableOpacity>
            ) : null}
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
