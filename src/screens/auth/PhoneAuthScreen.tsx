import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Switch,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Check, FlaskConical } from 'lucide-react-native';
import { Colors, Spacing, Typography } from '../../theme';
import {
  BottomSheetModal,
  NumericKeyboardAccessory,
} from '../../components/ui';
import { COUNTRY_CODES } from '../../data/constants';
import { DemoSandboxPreset } from '../../data/demoFixtures';
import { usePartner } from '../../context/PartnerContext';
import {
  PARTNER_ENV_CONFIG,
  isRemoteBackendConfigured,
} from '../../services/api/config';
import { NannyLoginScreen } from './NannyLoginScreen';
import { NannySignUpScreen } from './NannySignUpScreen';
import { OtpVerificationScreen } from './OtpVerificationScreen';
import { OtpChallengeState, authStyles } from './authStyles';

export const PhoneAuthScreen: React.FC = () => {
  const {
    authMode,
    setAuthMode,
    enterDemoSandbox,
    developmentPreviewAvailable,
    developmentPreviewEnabled,
    setDevelopmentPreviewEnabled,
  } = usePartner();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360 || height < 700;

  const [countryCode, setCountryCode] = useState('+91');
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [moreDemoOpen, setMoreDemoOpen] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<OtpChallengeState | null>(
    null,
  );
  const [demoLoading, setDemoLoading] = useState(false);
  const [googleSignupPrefill, setGoogleSignupPrefill] = useState<{
    name?: string;
    email?: string;
    notice?: string;
    googleSignupToken?: string;
  } | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const remoteConfigured = isRemoteBackendConfigured();

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(hideEvent, () =>
      setKeyboardVisible(false),
    );
      return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleInputFocus = (scrollToEnd = false) => {
    if (!scrollToEnd) {
      return;
    }
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 120);
  };

  const handleEnterDemo = async (preset: DemoSandboxPreset) => {
    if (demoLoading) {
      return;
    }
    setMoreDemoOpen(false);
    setDemoLoading(true);
    try {
      await enterDemoSandbox(preset);
    } finally {
      setDemoLoading(false);
    }
  };

  const demoSection =
    !remoteConfigured && PARTNER_ENV_CONFIG.allowDemoSandbox ? (
      <View style={authStyles.demoFooter}>
        <View style={authStyles.demoLabelRow}>
          <FlaskConical size={13} color={Colors.goldDeep} />
          <Text style={authStyles.demoLabelText}>
            Device Demo Mode · Sample Data
          </Text>
        </View>
        {developmentPreviewAvailable ? (
          <View style={authStyles.previewControlRow}>
            <View style={authStyles.previewControlCopy}>
              <Text style={Typography.bodyStrong}>Development Home Preview</Text>
              <Text style={Typography.caption}>
                Opens approved-preview UI only in this development build
              </Text>
            </View>
            <Switch
              value={developmentPreviewEnabled}
              onValueChange={setDevelopmentPreviewEnabled}
              trackColor={{ false: Colors.border, true: Colors.sage }}
              thumbColor={Colors.ivory}
              accessibilityLabel="Development Home Preview"
            />
          </View>
        ) : null}
        <View style={authStyles.demoPillRow}>
          <TouchableOpacity
            style={authStyles.demoPill}
            onPress={() => handleEnterDemo('verified')}
            disabled={demoLoading}
            accessibilityRole="button"
            testID="demo-verified-btn">
            <Text style={authStyles.demoPillText}>Approved & Active</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={authStyles.demoPill}
            onPress={() => handleEnterDemo('pending')}
            disabled={demoLoading}
            accessibilityRole="button"
            testID="demo-pending-btn">
            <Text style={authStyles.demoPillText}>Under Review</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={() => setMoreDemoOpen(true)}
          style={authStyles.moreStatesBtn}
          accessibilityRole="button">
          <Text style={authStyles.moreStatesText}>
            Preview other backend states
          </Text>
        </TouchableOpacity>
      </View>
    ) : null;

  return (
    <SafeAreaView style={authStyles.root} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={authStyles.topAura} pointerEvents="none" />

      <KeyboardAvoidingView
        style={authStyles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            authStyles.scrollContent,
            isCompact && authStyles.scrollContentCompact,
            {
              paddingBottom: keyboardVisible
                ? Spacing.base
                : Math.max(insets.bottom + Spacing.md, Spacing.xl),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}>
          {otpChallenge ? (
            <OtpVerificationScreen
              challenge={otpChallenge}
              onChallengeUpdated={setOtpChallenge}
              onBack={() => setOtpChallenge(null)}
              onSwitchToLogin={() => {
                setGoogleSignupPrefill(null);
                setOtpChallenge(null);
                setAuthMode('LOGIN');
              }}
            />
          ) : authMode === 'SIGNUP' ? (
            <NannySignUpScreen
              countryCode={countryCode}
              onOpenCountryPicker={() => setCountryPickerOpen(true)}
              onOtpSent={setOtpChallenge}
              onSwitchToLogin={() => {
                setGoogleSignupPrefill(null);
                setOtpChallenge(null);
                setAuthMode('LOGIN');
              }}
              onInputFocus={handleInputFocus}
              initialPrefill={googleSignupPrefill ?? undefined}
            />
          ) : (
            <NannyLoginScreen
              countryCode={countryCode}
              onOpenCountryPicker={() => setCountryPickerOpen(true)}
              onSwitchToSignUp={() => {
                setGoogleSignupPrefill(null);
                setOtpChallenge(null);
                setAuthMode('SIGNUP');
              }}
              onOtpRequired={challenge => {
                setOtpChallenge(challenge);
              }}
              onGoogleNeedsRegistration={info => {
                setGoogleSignupPrefill({
                  name: info.name,
                  email: info.email,
                  googleSignupToken: info.googleSignupToken,
                  notice:
                    'No existing account found for this Google email. Please verify your mobile number to sign up.',
                });
                setOtpChallenge(null);
                setAuthMode('SIGNUP');
              }}
              onInputFocus={() => handleInputFocus(false)}
              demoSection={demoSection}
            />
          )}
        </ScrollView>
        <NumericKeyboardAccessory />
      </KeyboardAvoidingView>

      {/* Country Code Bottom Sheet */}
      <BottomSheetModal
        visible={countryPickerOpen}
        onClose={() => setCountryPickerOpen(false)}
        title="Country Code">
        <View style={authStyles.sheetList}>
          {COUNTRY_CODES.map(item => {
            const active = item.code === countryCode;
            return (
              <TouchableOpacity
                key={item.code}
                style={[
                  authStyles.sheetRow,
                  active && authStyles.sheetRowActive,
                ]}
                onPress={() => {
                  setCountryCode(item.code);
                  setCountryPickerOpen(false);
                }}
                accessibilityRole="button">
                <Text style={Typography.bodyStrong}>{item.label}</Text>
                {active ? <Check size={17} color={Colors.forestDeep} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheetModal>

      {/* Extra Demo States Sheet (__DEV__ only) */}
      <BottomSheetModal
        visible={moreDemoOpen}
        onClose={() => setMoreDemoOpen(false)}
        title="Preview Partner States">
        <View style={authStyles.sheetList}>
          {[
            {
              preset: 'incomplete' as DemoSandboxPreset,
              title: 'State A · Profile Incomplete',
              sub: 'Draft paused mid-onboarding',
              testId: 'demo-incomplete-btn',
            },
            {
              preset: 'pending' as DemoSandboxPreset,
              title: 'State B · Verification Under Review',
              sub: 'Checklist awaiting Operations approval',
              testId: 'demo-pending-sheet-btn',
            },
            {
              preset: 'info_required' as DemoSandboxPreset,
              title: 'State C · Info Required',
              sub: 'Address proof flagged for re-upload',
              testId: 'demo-inforeq-btn',
            },
            {
              preset: 'unsubscribed' as DemoSandboxPreset,
              title: 'State D · Verified, ₹29 Sub Inactive',
              sub: 'Approved partner ready for membership checkout',
              testId: 'demo-unsub-btn',
            },
            {
              preset: 'verified' as DemoSandboxPreset,
              title: 'State F · Verified, Active & Online',
              sub: 'Full customer enquiries & availability access',
              testId: 'demo-active-sheet-btn',
            },
          ].map(opt => (
            <TouchableOpacity
              key={opt.preset}
              style={authStyles.sheetRow}
              onPress={() => handleEnterDemo(opt.preset)}
              testID={opt.testId}
              accessibilityRole="button">
              <View style={authStyles.flex}>
                <Text style={Typography.bodyStrong}>{opt.title}</Text>
                <Text style={Typography.caption}>{opt.sub}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
};
