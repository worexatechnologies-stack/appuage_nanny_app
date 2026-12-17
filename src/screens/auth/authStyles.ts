import { StyleSheet } from 'react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';

export function formatDisplayPhone(countryCode: string, digits: string): string {
  const clean = digits.replace(/\D/g, '');
  if (clean.length === 10) {
    return `${countryCode} ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return `${countryCode} ${clean}`;
}

export function buildApiPhone(countryCode: string, digits: string): string {
  const clean = digits.replace(/\D/g, '');
  if (!clean) {
    return '';
  }
  const normalizedCode = countryCode.startsWith('+')
    ? countryCode
    : `+${countryCode.replace(/\D/g, '')}`;
  if (normalizedCode === '+91' && clean.length === 12 && clean.startsWith('91')) {
    return `+${clean}`;
  }
  return `${normalizedCode}${clean}`;
}

export function normalizePhoneE164(rawPhone: string, defaultCode = '+91'): string {
  const trimmed = rawPhone.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) {
    return '';
  }
  if (trimmed.startsWith('+')) {
    return `+${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `${defaultCode}${digits}`;
  }
  return `${defaultCode}${digits}`;
}

export function validateEmailFormat(email: string): string | null {
  const clean = email.trim();
  if (!clean) {
    return 'Please enter your email address.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) || clean.length > 254) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validatePhoneInput(
  countryCode: string,
  digits: string,
): string | null {
  const clean = digits.replace(/\D/g, '');
  if (clean.length < 8) {
    return 'Enter a valid mobile number.';
  }
  if (countryCode === '+91' && clean.length !== 10) {
    return 'Enter a valid 10-digit mobile number.';
  }
  return null;
}

export interface OtpChallengeState {
  mode: 'login' | 'signup';
  apiPhone: string;
  countryCode: string;
  phoneDigits: string;
  formattedPhone: string;
  challengeId: string;
  expiresInSeconds?: number;
  demoMode?: boolean;
  demoOtp?: string;
  name?: string;
  email?: string;
  city?: string;
  locality?: string;
  password?: string;
  googleSignupToken?: string;
}

export const authStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  topAura: {
    position: 'absolute',
    top: -120,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: Colors.ivoryWarm,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
    justifyContent: 'flex-start',
    gap: Spacing.lg,
  },
  scrollContentCompact: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
  },
  headerBlock: {
    gap: Spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  crestFrame: {
    width: 56,
    height: 56,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  kickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.goldPale,
    borderWidth: 1,
    borderColor: Colors.pendingBorder,
  },
  kickerPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 10.5,
    letterSpacing: 0.9,
    fontWeight: '700',
    color: Colors.goldDeep,
  },
  backBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.soft,
  },
  heroTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: Colors.inkPrimary,
    fontWeight: '400',
  },
  heroTitleCompact: {
    fontSize: 25,
    lineHeight: 31,
  },
  heroSubtitle: {
    fontFamily: FontFamilies.sans,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.inkSecondary,
  },
  authCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg + 2,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: Spacing.md + 2,
    ...Shadows.elevated,
  },
  authCardCompact: {
    padding: Spacing.base,
    gap: Spacing.md,
  },
  fieldGroup: {
    gap: Spacing.xs + 2,
  },
  fieldLabel: {
    ...Typography.label,
    color: Colors.inkSecondary,
    letterSpacing: 0.9,
  },
  textInputBox: {
    height: 50,
    borderRadius: Radii.md,
    backgroundColor: Colors.inputGrey,
    borderWidth: 1,
    borderColor: Colors.inputGrey,
    paddingHorizontal: Spacing.md + 2,
    fontFamily: FontFamilies.sans,
    fontSize: 15,
    color: Colors.inkPrimary,
  },
  inputFocused: {
    borderColor: Colors.forest,
    backgroundColor: Colors.surface,
  },
  inputError: {
    borderColor: Colors.terracotta,
  },
  rowTwoCol: {
    flexDirection: 'row',
    gap: Spacing.sm + 2,
  },
  rowStacked: {
    flexDirection: 'column',
    gap: Spacing.md,
  },
  halfCol: {
    flex: 1,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderRadius: Radii.md,
    backgroundColor: Colors.inputGrey,
    borderWidth: 1,
    borderColor: Colors.inputGrey,
    overflow: 'hidden',
  },
  countryPrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    alignSelf: 'stretch',
    justifyContent: 'center',
    backgroundColor: Colors.inputGrey,
    borderRightWidth: 1,
    borderRightColor: Colors.border,
  },
  countryText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.inkPrimary,
  },
  phoneInput: {
    flex: 1,
    height: 50,
    paddingHorizontal: Spacing.md,
    fontFamily: FontFamilies.sans,
    fontSize: 15,
    color: Colors.inkPrimary,
  },
  externalIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  externalIconSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingTop: 2,
  },
  termsCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  termsCheckboxChecked: {
    backgroundColor: Colors.forest,
    borderColor: Colors.forest,
  },
  termsText: {
    flex: 1,
    fontFamily: FontFamilies.sans,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.inkSecondary,
  },
  termsLink: {
    color: Colors.forest,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  otpContainer: {
    position: 'relative',
  },
  otpGrid: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  otpGridCompact: {
    gap: 6,
  },
  otpBox: {
    flex: 1,
    height: 56,
    borderRadius: Radii.md,
    backgroundColor: Colors.ivoryWarm,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxCompact: {
    height: 50,
  },
  otpBoxChar: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 21,
    fontWeight: '700',
    color: Colors.forestDeep,
  },
  hiddenOtpInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.01,
    color: 'transparent',
  },
  otpBoxFocused: {
    borderWidth: 1.6,
    borderColor: Colors.forestDeep,
    backgroundColor: Colors.surface,
    ...Shadows.soft,
  },
  otpBoxError: {
    borderWidth: 1.5,
    borderColor: Colors.terracotta,
  },
  errorBanner: {
    backgroundColor: Colors.dangerBg,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.dangerBorder,
  },
  errorText: {
    ...Typography.captionStrong,
    color: Colors.dangerText,
  },
  assuranceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 2,
  },
  assuranceText: {
    ...Typography.caption,
    color: Colors.inkMuted,
  },
  resendBtn: {
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resendText: {
    ...Typography.bodyStrong,
    color: Colors.forestDeep,
  },
  secondarySection: {
    gap: Spacing.sm,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.divider,
  },
  dividerLabel: {
    ...Typography.label,
    fontSize: 10.5,
    letterSpacing: 1,
    color: Colors.inkMuted,
  },
  bottomLinkBtn: {
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomLinkPrompt: {
    ...Typography.body,
    color: Colors.inkSecondary,
  },
  bottomLinkHighlight: {
    ...Typography.bodyStrong,
    color: Colors.forestDeep,
    textDecorationLine: 'underline',
  },
  demoFooter: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  demoLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  demoLabelText: {
    ...Typography.captionStrong,
    color: Colors.goldDeep,
  },
  previewControlRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  previewControlCopy: {
    flex: 1,
    gap: 2,
  },
  demoPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  demoPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoPillText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  moreStatesBtn: {
    minHeight: 36,
    justifyContent: 'center',
  },
  moreStatesText: {
    ...Typography.caption,
    color: Colors.sageDeep,
    textDecorationLine: 'underline',
  },
  sheetList: {
    gap: 8,
    paddingBottom: Spacing.sm,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: Colors.ivoryWarm,
    minHeight: MIN_TOUCH_TARGET,
  },
  sheetRowActive: {
    backgroundColor: Colors.sagePale,
  },
});
