import React, { useEffect, useRef, useState } from 'react';
import {
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  User,
} from 'lucide-react-native';
import { Colors } from '../../theme';
import { AtelierButton, GentleEntrance, PremiumBanner } from '../../components/ui';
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
  const { checkRegistrationAvailability, requestOtp } = usePartner();
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360 || height < 700;

  const [fullName, setFullName] = useState(initialPrefill?.name || '');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [email, setEmail] = useState(initialPrefill?.email || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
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

    if (!hasGoogleSignupToken && password.length < 8) {
      setErrorText('Please create a password (minimum 8 characters).');
      return;
    }

    if (!hasGoogleSignupToken && password !== confirmPassword) {
      setErrorText('Passwords do not match. Please re-enter your password.');
      return;
    }

    if (!termsAccepted) {
      setErrorText('Please agree to the Terms & Conditions and Privacy Policy.');
      return;
    }

    const apiPhone = buildApiPhone(countryCode, cleanPhone);
    submitLockRef.current = true;
    setLoading(true);
    try {
      await checkRegistrationAvailability({
        fullName: fullName.trim(),
        phone: apiPhone,
        email: email.trim(),
        password: hasGoogleSignupToken ? undefined : password,
      });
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
      <GentleEntrance>
        <PremiumBanner
          title="Create your nanny account"
          subtitle="Join Appuge as a Nanny Partner."
          progressPct={50}
        />
      </GentleEntrance>

      <View
        style={[
          authStyles.authCard,
          isCompact && authStyles.authCardCompact,
        ]}>
        {initialPrefill?.notice ? (
          <View
            style={{
              backgroundColor: Colors.pendingBg,
              borderRadius: 10,
              padding: 10,
              borderWidth: 1,
              borderColor: Colors.pendingBorder,
            }}>
            <Text style={{ fontSize: 12.5, color: Colors.pendingText }}>
              {initialPrefill.notice}
            </Text>
          </View>
        ) : null}

        <View style={authStyles.fieldGroup}>
          <Text style={authStyles.fieldLabel}>Full Name *</Text>
          <View style={authStyles.externalIconRow}>
            <View style={authStyles.externalIconSlot}>
              <User size={18} color={Colors.forest} />
            </View>
            <View style={[authStyles.phoneInputRow, { flex: 1 }]}>
              <TextInput
                style={authStyles.phoneInput}
                value={fullName}
                onFocus={() => onInputFocus?.(false)}
                onChangeText={t => {
                  setErrorText(null);
                  setFullName(t);
                }}
                placeholder="Enter your full name"
                placeholderTextColor={Colors.inkSubtle}
                autoCapitalize="words"
              />
            </View>
          </View>
        </View>

        <View style={authStyles.fieldGroup}>
          <Text style={authStyles.fieldLabel}>Mobile Number *</Text>
          <View style={authStyles.externalIconRow}>
            <View style={authStyles.externalIconSlot}>
              <Phone size={18} color={Colors.forest} />
            </View>
            <TouchableOpacity
              style={[authStyles.countryPrefix, { height: 50, borderRadius: 14, borderRightWidth: 0 }]}
              onPress={onOpenCountryPicker}
              accessibilityRole="button">
              <Text style={authStyles.countryText}>{countryCode}</Text>
              <ChevronDown size={14} color={Colors.forestDeep} />
            </TouchableOpacity>
            <View style={[authStyles.phoneInputRow, { flex: 1 }]}>
              <TextInput
                style={authStyles.phoneInput}
                value={cleanPhone}
                onFocus={() => onInputFocus?.(false)}
                onChangeText={t => {
                  setErrorText(null);
                  setPhoneDigits(t);
                }}
                placeholder="Enter mobile number"
                placeholderTextColor={Colors.inkSubtle}
                keyboardType="phone-pad"
                maxLength={10}
              />
            </View>
          </View>
        </View>

        <View style={authStyles.fieldGroup}>
          <Text style={authStyles.fieldLabel}>Email Address *</Text>
          <View style={authStyles.externalIconRow}>
            <View style={authStyles.externalIconSlot}>
              <Mail size={18} color={Colors.forest} />
            </View>
            <View style={[authStyles.phoneInputRow, { flex: 1 }]}>
              <TextInput
                style={authStyles.phoneInput}
                value={email}
                onFocus={() => onInputFocus?.(!hasGoogleSignupToken ? false : true)}
                onChangeText={t => {
                  setErrorText(null);
                  setEmail(t);
                }}
                placeholder="Enter your email address"
                placeholderTextColor={Colors.inkSubtle}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>
        </View>

        {!hasGoogleSignupToken ? (
          <>
            <View style={authStyles.fieldGroup}>
              <Text style={authStyles.fieldLabel}>Create Password *</Text>
              <View style={authStyles.externalIconRow}>
                <View style={authStyles.externalIconSlot}>
                  <Lock size={18} color={Colors.forest} />
                </View>
                <View style={[authStyles.phoneInputRow, { flex: 1 }]}>
                  <TextInput
                    style={authStyles.phoneInput}
                    value={password}
                    onFocus={() => onInputFocus?.(true)}
                    onChangeText={t => {
                      setErrorText(null);
                      setPassword(t);
                    }}
                    placeholder="Create a password"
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
            </View>

            <View style={authStyles.fieldGroup}>
              <Text style={authStyles.fieldLabel}>Confirm Password *</Text>
              <View style={authStyles.externalIconRow}>
                <View style={authStyles.externalIconSlot}>
                  <Lock size={18} color={Colors.forest} />
                </View>
                <View style={[authStyles.phoneInputRow, { flex: 1 }]}>
                  <TextInput
                    style={authStyles.phoneInput}
                    value={confirmPassword}
                    onFocus={() => onInputFocus?.(true)}
                    onChangeText={t => {
                      setErrorText(null);
                      setConfirmPassword(t);
                    }}
                    placeholder="Confirm your password"
                    placeholderTextColor={Colors.inkSubtle}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    testID="signup-confirm-password-input"
                  />
                  <TouchableOpacity
                    onPress={() => setShowConfirmPassword(p => !p)}
                    style={{ paddingHorizontal: 12, justifyContent: 'center' }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }>
                    {showConfirmPassword ? (
                      <EyeOff size={17} color={Colors.inkMuted} />
                    ) : (
                      <Eye size={17} color={Colors.inkMuted} />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </>
        ) : null}

        <TouchableOpacity
          style={authStyles.termsRow}
          activeOpacity={0.8}
          onPress={() => {
            setErrorText(null);
            setTermsAccepted(v => !v);
          }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: termsAccepted }}>
          <View
            style={[
              authStyles.termsCheckbox,
              termsAccepted && authStyles.termsCheckboxChecked,
            ]}>
            {termsAccepted ? (
              <Check size={14} color={Colors.inkInverse} strokeWidth={2.8} />
            ) : null}
          </View>
          <Text style={authStyles.termsText}>
            I agree to the{' '}
            <Text style={authStyles.termsLink}>Terms & Conditions</Text> and{' '}
            <Text style={authStyles.termsLink}>Privacy Policy</Text>
          </Text>
        </TouchableOpacity>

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
          label={loading ? 'Sending OTP...' : 'Register'}
          rightIcon={
            !loading ? (
              <ChevronRight size={17} color={Colors.inkInverse} />
            ) : undefined
          }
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
            Already have an account?
          </Text>
          <TouchableOpacity
            onPress={onSwitchToLogin}
            accessibilityRole="button"
            testID="switch-to-login-btn">
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: Colors.forest,
              }}>
              Login
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {demoSection}
    </>
  );
};
