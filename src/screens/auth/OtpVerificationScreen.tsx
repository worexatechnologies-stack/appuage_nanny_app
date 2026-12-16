import React, { useEffect, useRef, useState } from 'react';
import {
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { ArrowLeft, ArrowRight, Lock, ShieldCheck } from 'lucide-react-native';
import { Colors } from '../../theme';
import {
  AtelierButton,
  GentleEntrance,
  StatusBadge,
} from '../../components/ui';
import { usePartner } from '../../context/PartnerContext';
import { PartnerApiError, getSafeErrorMessage } from '../../services/api/errors';
import { OtpChallengeState, authStyles } from './authStyles';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;

interface OtpVerificationScreenProps {
  challenge: OtpChallengeState;
  onChallengeUpdated: (next: OtpChallengeState) => void;
  onBack: () => void;
  onSwitchToLogin?: () => void;
}

function formatVerifyError(err: unknown): string {
  const safeMsg = getSafeErrorMessage(err, 'Invalid verification code.');
  if (err instanceof PartnerApiError) {
    if (err.status === 401 || err.code === 'UNAUTHORIZED') {
      return !safeMsg.toLowerCase().includes('session')
        ? `${safeMsg} Check your 6-digit code or tap Resend OTP.`
        : 'Incorrect or expired OTP. Please check your code or tap Resend OTP.';
    }
    if (err.status === 403 || err.code === 'FORBIDDEN_ROLE') {
      return (
        safeMsg ||
        'This account is suspended or deactivated. Please contact Appuge Partner Support.'
      );
    }
    if (err.status === 409 || err.code === 'CONFLICT') {
      return (
        safeMsg ||
        'An account with this phone number or email already exists. Please sign in instead.'
      );
    }
    if (err.status === 429 || err.code === 'RATE_LIMITED') {
      return (
        safeMsg ||
        (err.retryAfterSeconds
          ? `Too many attempts. Please wait ${err.retryAfterSeconds} seconds and try again.`
          : 'Too many verification attempts. Please wait a minute and try again.')
      );
    }
    if (err.status === 400 || err.code === 'VALIDATION_ERROR') {
      return (
        safeMsg ||
        'Please enter a valid 6-digit verification code and phone number.'
      );
    }
    return safeMsg;
  }
  return safeMsg;
}

export const OtpVerificationScreen: React.FC<OtpVerificationScreenProps> = ({
  challenge,
  onChallengeUpdated,
  onBack,
  onSwitchToLogin,
}) => {
  const { requestOtp, verifyOtp } = usePartner();
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360 || height < 700;

  const [otpDigits, setOtpDigits] = useState('');
  const [otpFocused, setOtpFocused] = useState(true);
  const [resendSeconds, setResendSeconds] = useState(RESEND_COOLDOWN_SECONDS);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [conflictAccountExists, setConflictAccountExists] = useState(false);
  const otpInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const mountedRef = useRef(true);
  const actionLockRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const focusTimer = setTimeout(() => otpInputRef.current?.focus(), 140);
    return () => clearTimeout(focusTimer);
  }, [challenge.challengeId]);

  useEffect(() => {
    if (resendSeconds <= 0) {
      return;
    }
    const timer = setTimeout(() => setResendSeconds(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const fullOtp = otpDigits.replace(/\D/g, '').slice(0, OTP_LENGTH);

  const handleVerify = async () => {
    if (actionLockRef.current || loading || resending) {
      return;
    }
    setErrorText(null);
    setConflictAccountExists(false);
    if (fullOtp.length !== OTP_LENGTH) {
      setErrorText('Enter the complete 6-digit code.');
      return;
    }

    actionLockRef.current = true;
    setLoading(true);
    try {
      await verifyOtp(challenge.apiPhone, fullOtp, challenge.challengeId, {
        mode: challenge.mode,
        purpose: challenge.mode === 'signup' ? 'register' : 'login',
        name: challenge.name,
        email: challenge.email,
        city: challenge.city,
        locality: challenge.locality,
        password: challenge.password,
        googleSignupToken: challenge.googleSignupToken,
      });
    } catch (err) {
      if (!mountedRef.current) {
        return;
      }
      if (err instanceof PartnerApiError) {
        if (err.code === 'RATE_LIMITED' && err.retryAfterSeconds) {
          setResendSeconds(prev => Math.max(prev, err.retryAfterSeconds!));
        }
        if (err.code === 'CONFLICT') {
          setConflictAccountExists(true);
        }
      }
      setErrorText(formatVerifyError(err));
    } finally {
      actionLockRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  const handleResend = async () => {
    if (actionLockRef.current || resendSeconds > 0 || loading || resending) {
      return;
    }
    setErrorText(null);
    setConflictAccountExists(false);
    actionLockRef.current = true;
    setResending(true);
    try {
      const res = await requestOtp(
        challenge.apiPhone,
        challenge.mode === 'signup' ? 'register' : 'login',
      );
      if (!mountedRef.current) {
        return;
      }
      const demoOtp = res.demoOtp ?? res.demoHint;
      setOtpDigits('');
      setResendSeconds(RESEND_COOLDOWN_SECONDS);
      onChallengeUpdated({
        ...challenge,
        challengeId: res.challengeId,
        expiresInSeconds: res.expiresInSeconds,
        demoMode: res.demoMode ?? Boolean(demoOtp),
        demoOtp,
      });
    } catch (err) {
      if (!mountedRef.current) {
        return;
      }
      if (
        err instanceof PartnerApiError &&
        err.code === 'RATE_LIMITED' &&
        err.retryAfterSeconds
      ) {
        setResendSeconds(Math.max(RESEND_COOLDOWN_SECONDS, err.retryAfterSeconds));
      }
      setErrorText(formatVerifyError(err));
    } finally {
      actionLockRef.current = false;
      if (mountedRef.current) {
        setResending(false);
      }
    }
  };

  return (
    <>
      <GentleEntrance style={authStyles.headerBlock}>
        <View style={authStyles.brandRow}>
          <TouchableOpacity
            onPress={onBack}
            style={authStyles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Back to mobile number"
            testID="otp-back-btn">
            <ArrowLeft size={19} color={Colors.forestDeep} />
          </TouchableOpacity>
          <View style={authStyles.kickerPill}>
            <ShieldCheck size={13} color={Colors.goldDeep} />
            <Text style={authStyles.kickerPillText}>
              {challenge.mode === 'signup'
                ? 'SIGN UP VERIFICATION'
                : 'SMS VERIFICATION'}
            </Text>
          </View>
        </View>

        <Text
          style={[
            authStyles.heroTitle,
            isCompact && authStyles.heroTitleCompact,
          ]}>
          Enter OTP
        </Text>
        <Text style={authStyles.heroSubtitle}>
          Enter the 6-digit code sent to {challenge.formattedPhone}
        </Text>
      </GentleEntrance>

      <View
        style={[
          authStyles.authCard,
          isCompact && authStyles.authCardCompact,
        ]}>
        <View style={authStyles.fieldGroup}>
          <Text style={authStyles.fieldLabel}>6-DIGIT VERIFICATION CODE</Text>
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => otpInputRef.current?.focus()}
            style={authStyles.otpContainer}>
            <View
              style={[
                authStyles.otpGrid,
                isCompact && authStyles.otpGridCompact,
              ]}
              pointerEvents="none">
              {Array.from({ length: OTP_LENGTH }).map((_, idx) => {
                const char = fullOtp[idx] || '';
                const isActiveSlot =
                  otpFocused &&
                  idx === Math.min(fullOtp.length, OTP_LENGTH - 1);
                return (
                  <View
                    key={idx}
                    style={[
                      authStyles.otpBox,
                      isCompact && authStyles.otpBoxCompact,
                      isActiveSlot && authStyles.otpBoxFocused,
                      Boolean(errorText) && authStyles.otpBoxError,
                    ]}>
                    <Text style={authStyles.otpBoxChar}>{char}</Text>
                  </View>
                );
              })}
            </View>
            <TextInput
              ref={otpInputRef}
              style={authStyles.hiddenOtpInput}
              value={fullOtp}
              onFocus={() => setOtpFocused(true)}
              onBlur={() => setOtpFocused(false)}
              onChangeText={raw => {
                setErrorText(null);
                setOtpDigits(raw.replace(/\D/g, '').slice(0, OTP_LENGTH));
              }}
              keyboardType="number-pad"
              keyboardAppearance="light"
              returnKeyType="done"
              onSubmitEditing={handleVerify}
              textContentType="oneTimeCode"
              autoComplete="sms-otp"
              maxLength={OTP_LENGTH}
              caretHidden
              accessibilityLabel="6-digit OTP code"
              testID="auth-otp-input"
            />
          </TouchableOpacity>
        </View>

        {challenge.demoMode && challenge.demoOtp ? (
          <StatusBadge
            tone="gold"
            icon="sparkle"
            label={`Demo OTP: ${challenge.demoOtp}`}
          />
        ) : null}

        {errorText ? (
          <View style={authStyles.errorBanner}>
            <Text style={authStyles.errorText} accessibilityRole="alert">
              {errorText}
            </Text>
            {conflictAccountExists && onSwitchToLogin ? (
              <TouchableOpacity
                onPress={onSwitchToLogin}
                style={{ marginTop: 8 }}
                accessibilityRole="button"
                testID="otp-conflict-login-btn">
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
          label="Verify & Continue"
          onPress={handleVerify}
          loading={loading}
          rightIcon={<ArrowRight size={17} color={Colors.inkInverse} />}
          testID="verify-otp-btn"
        />

        <TouchableOpacity
          onPress={handleResend}
          disabled={resendSeconds > 0 || loading || resending}
          style={authStyles.resendBtn}
          accessibilityRole="button"
          testID="resend-otp-btn">
          <Text
            style={[
              authStyles.resendText,
              resendSeconds > 0 && { color: Colors.inkSubtle },
            ]}>
            {resending
              ? 'Sending new OTP...'
              : resendSeconds > 0
                ? `Resend OTP in ${resendSeconds}s`
                : 'Resend OTP'}
          </Text>
        </TouchableOpacity>

        <View style={authStyles.assuranceRow}>
          <Lock size={13} color={Colors.inkMuted} />
          <Text style={authStyles.assuranceText}>
            Never share your verification code with anyone
          </Text>
        </View>
      </View>
    </>
  );
};
