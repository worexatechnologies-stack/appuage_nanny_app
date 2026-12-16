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
  User,
} from 'lucide-react-native';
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
  validateEmailFormat,
  validatePhoneInput,
} from './authStyles';

interface NannySignUpScreenProps {
  countryCode: string;
  onOpenCountryPicker: () => void;
  onOtpSent: (challenge: OtpChallengeState) => void;
  onSwitchToLogin: () => void;
  onInputFocus?: (scrollToEnd?: boolean) => void;
  demoSection?: React.ReactNode;
  initialPrefill?: {
    name?: string;
    email?: string;
    notice?: string;
    googleSignupToken?: string;
  };
}

export const NannySignUpScreen: React.FC<NannySignUpScreenProps> = ({
  countryCode,
  onOpenCountryPicker,
  onOtpSent,
  onSwitchToLogin,
  onInputFocus,
  demoSection,
  initialPrefill,
}) => {
  const { requestOtp } = usePartner();
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360 || height < 700;

  const [fullName, setFullName] = useState(initialPrefill?.name || '');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [email, setEmail] = useState(initialPrefill?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [conflictAccountExists, setConflictAccountExists] = useState(false);
  const hasGoogleSignupToken = Boolean(initialPrefill?.googleSignupToken);
  const mountedRef = useRef(true);
  const submitLockRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const cleanPhone = phoneDigits.replace(/\D/g, '').slice(0, 10);

  const handleContinue = async () => {
    if (submitLockRef.current || loading) {
      return;
    }
    setErrorText(null);
    setConflictAccountExists(false);

    if (!fullName.trim()) {
      setErrorText('Please enter your full name.');
      return;
    }

    const phoneErr = validatePhoneInput(countryCode, cleanPhone);
    if (phoneErr) {
      setErrorText(phoneErr);
      return;
    }

    const emailErr = validateEmailFormat(email);
    if (emailErr) {
      setErrorText(emailErr);
      return;
    }

    if (!hasGoogleSignupToken && password.length < 6) {
      setErrorText('Please create a password (minimum 6 characters).');
      return;
    }

    const apiPhone = buildApiPhone(countryCode, cleanPhone);
    submitLockRef.current = true;
    setLoading(true);
    try {
      const res = await requestOtp(apiPhone, 'register');
      if (!mountedRef.current) {
        return;
      }
      const demoOtp = res.demoOtp ?? res.demoHint;
      onOtpSent({
        mode: 'signup',
        apiPhone,
        countryCode,
        phoneDigits: cleanPhone,
        formattedPhone: formatDisplayPhone(countryCode, cleanPhone),
        challengeId: res.challengeId,
        expiresInSeconds: res.expiresInSeconds,
        demoMode: res.demoMode ?? Boolean(demoOtp),
        demoOtp,
        name: fullName.trim(),
        email: email.trim(),
        password: hasGoogleSignupToken ? undefined : password,
        googleSignupToken: initialPrefill?.googleSignupToken,
      });
    } catch (err) {
      if (!mountedRef.current) {
        return;
      }
      if (err instanceof PartnerApiError && err.code === 'CONFLICT') {
        setConflictAccountExists(true);
      }
      setErrorText(getSafeErrorMessage(err, 'Unable to send OTP right now.'));
    } finally {
      submitLockRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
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
            <Text style={authStyles.kickerPillText}>NEW PARTNER SIGN UP</Text>
          </View>
        </View>

        <Text
          style={[
            authStyles.heroTitle,
            isCompact && authStyles.heroTitleCompact,
          ]}>
          Create Your Account
        </Text>
        <Text style={authStyles.heroSubtitle}>
          Register using your mobile number and email address.
        </Text>
      </GentleEntrance>

      <View
        style={[
          authStyles.authCard,
          isCompact && authStyles.authCardCompact,
        ]}>
        {initialPrefill?.notice ? (
          <View
            style={{
              backgroundColor: '#FDF6E7',
              borderRadius: 10,
              padding: 10,
              borderWidth: 1,
              borderColor: '#EBD39D',
            }}>
            <Text style={{ fontSize: 12.5, color: '#7D5411' }}>
              {initialPrefill.notice}
            </Text>
          </View>
        ) : null}
        <View style={authStyles.fieldGroup}>
          <Text style={authStyles.fieldLabel}>FULL NAME *</Text>
          <View style={authStyles.phoneInputRow}>
            <View style={{ paddingLeft: 12 }}>
              <User size={16} color={Colors.inkMuted} />
            </View>
            <TextInput
              style={authStyles.phoneInput}
              value={fullName}
              onFocus={() => onInputFocus?.(false)}
              onChangeText={t => {
                setErrorText(null);
                setFullName(t);
              }}
              placeholder="Full legal name"
              placeholderTextColor={Colors.inkSubtle}
              autoCapitalize="words"
            />
          </View>
        </View>

        <View style={authStyles.fieldGroup}>
          <Text style={authStyles.fieldLabel}>MOBILE NUMBER *</Text>
          <View style={authStyles.phoneInputRow}>
            <TouchableOpacity
              style={authStyles.countryPrefix}
              onPress={onOpenCountryPicker}
              accessibilityRole="button">
              <Text style={authStyles.countryText}>{countryCode}</Text>
              <ChevronDown size={14} color={Colors.forestDeep} />
            </TouchableOpacity>
            <View style={{ paddingLeft: 8 }}>
              <Phone size={15} color={Colors.inkMuted} />
            </View>
            <TextInput
              style={authStyles.phoneInput}
              value={cleanPhone}
              onFocus={() => onInputFocus?.(false)}
              onChangeText={t => {
                setErrorText(null);
                setPhoneDigits(t);
              }}
              placeholder="10-digit mobile number"
              placeholderTextColor={Colors.inkSubtle}
              keyboardType="phone-pad"
              maxLength={10}
            />
          </View>
        </View>

        <View style={authStyles.fieldGroup}>
          <Text style={authStyles.fieldLabel}>EMAIL ADDRESS *</Text>
          <View style={authStyles.phoneInputRow}>
            <View style={{ paddingLeft: 12 }}>
              <Mail size={16} color={Colors.inkMuted} />
            </View>
            <TextInput
              style={authStyles.phoneInput}
              value={email}
              onFocus={() => onInputFocus?.(!hasGoogleSignupToken ? false : true)}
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

        {!hasGoogleSignupToken ? (
          <View style={authStyles.fieldGroup}>
            <Text style={authStyles.fieldLabel}>CREATE PASSWORD *</Text>
            <View style={authStyles.phoneInputRow}>
              <View style={{ paddingLeft: 12 }}>
                <Lock size={16} color={Colors.inkMuted} />
              </View>
              <TextInput
                style={authStyles.phoneInput}
                value={password}
                onFocus={() => onInputFocus?.(true)}
                onChangeText={t => {
                  setErrorText(null);
                  setPassword(t);
                }}
                placeholder="Minimum 6 characters"
                placeholderTextColor={Colors.inkSubtle}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                testID="signup-password-input"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(p => !p)}
                style={{ paddingHorizontal: 12, justifyContent: 'center' }}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? (
                  <EyeOff size={17} color={Colors.inkMuted} />
                ) : (
                  <Eye size={17} color={Colors.inkMuted} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {errorText ? (
          <View style={authStyles.errorBanner}>
            <Text style={authStyles.errorText}>{errorText}</Text>
            {conflictAccountExists ? (
              <TouchableOpacity
                onPress={onSwitchToLogin}
                style={{ marginTop: 8 }}
                accessibilityRole="button"
                testID="signup-conflict-login-btn">
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: Colors.forestDeep,
                  }}>
                  Sign In to Existing Account
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <AtelierButton
          label={loading ? 'Sending OTP...' : 'Continue'}
          onPress={handleContinue}
          loading={loading}
          disabled={loading}
          testID="signup-continue-btn"
        />

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            marginTop: 4,
          }}>
          <Text style={{ fontSize: 13, color: Colors.inkMuted }}>
            Already registered?
          </Text>
          <TouchableOpacity
            onPress={onSwitchToLogin}
            accessibilityRole="button"
            testID="switch-to-login-btn">
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: Colors.forestDeep,
              }}>
              Log In
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {demoSection}
    </>
  );
};
