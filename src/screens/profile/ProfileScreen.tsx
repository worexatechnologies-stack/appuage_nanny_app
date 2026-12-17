import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  LayoutAnimation,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  UIManager,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BadgeCheck,
  Bell,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  FileCheck2,
  FileText,
  Globe,
  HeartHandshake,
  HelpCircle,
  IndianRupee,
  Lock,
  LogOut,
  MapPin,
  MessageSquareText,
  Pencil,
  PhoneCall,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  User,
  Wallet,
} from 'lucide-react-native';
import { Colors, FontFamilies, MIN_TOUCH_TARGET, Radii, Shadows, Spacing } from '../../theme';
import {
  AtelierButton,
  AtelierTextInput,
  BottomSheetModal,
  ConfirmationSheet,
  DemoMicroBadge,
  ExpandableSection,
  FileSourcePickerSheet,
  GentleEntrance,
  HairlineDivider,
  useFileSourcePicker,
} from '../../components/ui';
import { APPUGE_ECOSYSTEM } from '../../data/constants';
import { MainTabRoute, usePartner } from '../../context/PartnerContext';
import { resolveAuthorizedImageSource } from '../../services/api/kycUploadService';
import { EditNannyProfileModal } from '../../components/profile/EditNannyProfileModal';
import { PreviewNannySwitcherModal } from '../../components/profile/PreviewNannySwitcherModal';
import { ProtectedDocumentPreview } from '../../components/verification/ProtectedDocumentPreview';
import { LearningAcademyModal } from '../academy/LearningAcademyModal';
import { SafetyCentreModal } from '../safety/SafetyCentreModal';
import {
  KycDocumentRecord,
  ScreeningChecklistStatus,
} from '../../types/domain';
import {
  calculateAgeFromDob,
  computeDetailedProfileCompletion,
  countVerificationItemsReady,
  formatDateDDMMYYYY,
  formatPaiseToINR,
  formatRateINR,
  getInitials,
} from '../../utils/formatting';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// Official Appuge Nanny Partner Brand Palette
const PALETTE = {
  cream: Colors.ivory,
  warmCream: Colors.ivoryWarm,
  forest: Colors.forestDeep,
  secondaryForest: Colors.inkSecondary,
  sage: Colors.sage,
  lightSage: Colors.surfaceMuted,
  terracotta: Colors.forestDeep,
  gold: Colors.champagneGold,
  white: Colors.surface,
  border: Colors.border,
  borderSubtle: Colors.borderSubtle,
  mutedText: Colors.inkMuted,
  dangerBg: Colors.dangerBg,
  goldBg: Colors.goldPale,
} as const;

// Local-only presentation values. These are never used as verification or backend status.
const PROFILE_PREVIEW = {
  completedBookings: 28,
  averageRating: 4.9,
  experienceYears: 4,
};

interface ProfileScreenProps {
  onNavigateTab: (tab: MainTabRoute) => void;
}

type UtilitySheet =
  | null
  | 'privacy'
  | 'notifications'
  | 'help'
  | 'support'
  | 'issue';

type DocUiStatus = 'Not Uploaded' | 'Pending Review' | 'Approved' | 'Rejected';

function normalizeDocStatus(
  doc?: KycDocumentRecord | null,
  fallbackStatus?: ScreeningChecklistStatus,
): DocUiStatus {
  const raw = (doc?.reviewStatus || '').trim().toUpperCase();
  if (raw === 'APPROVED' || raw === 'VERIFIED') return 'Approved';
  if (raw === 'REJECTED' || raw === 'DECLINED') return 'Rejected';
  if (
    raw === 'PENDING' ||
    raw === 'UNDER_REVIEW' ||
    raw === 'IN_REVIEW' ||
    raw === 'SUBMITTED'
  ) {
    return 'Pending Review';
  }
  if (fallbackStatus === 'VERIFIED') return 'Approved';
  if (fallbackStatus === 'ACTION_REQUIRED') return 'Rejected';
  if (fallbackStatus === 'SUBMITTED' || fallbackStatus === 'UNDER_REVIEW') {
    return 'Pending Review';
  }
  return doc ? 'Pending Review' : 'Not Uploaded';
}

function docStatusTone(status: DocUiStatus) {
  switch (status) {
    case 'Approved':
      return { bg: PALETTE.lightSage, text: PALETTE.forest };
    case 'Rejected':
      return { bg: PALETTE.dangerBg, text: PALETTE.terracotta };
    case 'Pending Review':
      return { bg: PALETTE.goldBg, text: '#8C5B08' };
    default:
      return { bg: PALETTE.warmCream, text: PALETTE.mutedText };
  }
}

function formatReadableTimestamp(raw?: string | null): string {
  if (!raw) return 'Not available';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const SectionCard: React.FC<{
  title: string;
  icon: React.ReactNode;
  subtitle?: string;
  defaultOpen?: boolean;
  actionLabel?: string;
  onActionPress?: () => void;
  children: React.ReactNode;
}> = ({
  title,
  icon,
  subtitle,
  defaultOpen = true,
  actionLabel,
  onActionPress,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  const handleToggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(prev => !prev);
  };

  return (
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.cardHeaderRow}
        onPress={handleToggle}
        activeOpacity={0.78}
        accessibilityRole="button">
        <View style={styles.cardIconCircle}>{icon}</View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={styles.cardTitle}>{title}</Text>
          {subtitle ? <Text style={styles.cardSubtitle}>{subtitle}</Text> : null}
        </View>
        {actionLabel && onActionPress ? (
          <TouchableOpacity
            style={styles.cardInlineAction}
            onPress={onActionPress}>
            <Text style={styles.cardInlineActionText}>{actionLabel}</Text>
          </TouchableOpacity>
        ) : null}
        {open ? (
          <ChevronUp size={18} color={PALETTE.sage} />
        ) : (
          <ChevronDown size={18} color={PALETTE.sage} />
        )}
      </TouchableOpacity>

      {open ? <View style={styles.cardBody}>{children}</View> : null}
    </View>
  );
};

const DetailGridCell: React.FC<{
  label: string;
  value?: string | null;
  twoColumn: boolean;
  highlight?: boolean;
}> = ({ label, value, twoColumn, highlight }) => {
  const clean = value?.trim();
  return (
    <View style={[styles.detailCell, twoColumn && styles.detailCellHalf]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text
        style={[
          styles.detailValue,
          !clean && styles.detailValueMuted,
          highlight && { color: PALETTE.forest },
        ]}>
        {clean || 'Not added'}
      </Text>
    </View>
  );
};

const ChipList: React.FC<{
  label: string;
  items?: string[];
  tone?: 'sage' | 'cream';
}> = ({ label, items, tone = 'cream' }) => {
  const clean = (items || []).filter(Boolean);
  return (
    <View style={styles.chipBlock}>
      <Text style={styles.detailLabel}>{label}</Text>
      {clean.length > 0 ? (
        <View style={styles.chipsWrap}>
          {clean.map((item, idx) => (
            <View
              key={`${item}-${idx}`}
              style={[
                styles.chipPill,
                tone === 'sage' && styles.chipPillSage,
              ]}>
              <Text style={styles.chipPillText}>{item}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.detailValueMuted}>Not added</Text>
      )}
    </View>
  );
};

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  onNavigateTab,
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const twoColumn = width >= 360;

  const {
    session,
    profile,
    isLoadingWorkspace,
    workspaceError,
    refreshWorkspace,
    incidents,
    notificationPrefs,
    updateNotificationPrefs,
    submitIncident,
    openVerificationCentre,
    payments,
    performanceMetrics,
    openSubscriptionModal,
    openAvailabilityModal,
    openReviewsModal,
    uploadProfilePhoto,
    needsPostApprovalRelogin,
    sessionUpgradeState,
    sessionUpgradeError,
    signOut,
    developmentPreviewAvailable,
    developmentPreviewEnabled,
    previewNannies,
    selectedPreviewNannyId,
    selectPreviewNanny,
    resetPreviewNanny,
  } = usePartner();

  const { sheetProps, pickWithChooser } = useFileSourcePicker();
  const [replacingDocKey, setReplacingDocKey] = useState<string | null>(null);
  const [docReplaceError, setDocReplaceError] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  const [utilitySheet, setUtilitySheet] = useState<UtilitySheet>(null);
  const [logoutSheetOpen, setLogoutSheetOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editModalTab, setEditModalTab] = useState<'profile' | 'pricing'>(
    'profile',
  );
  const [academyOpen, setAcademyOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [nannySwitcherOpen, setNannySwitcherOpen] = useState(false);
  const [expandedDocKey, setExpandedDocKey] = useState<string | null>(null);
  const [avatarFade] = useState(() => new Animated.Value(0));

  const [issueTitle, setIssueTitle] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [issueError, setIssueError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Animated progress bar width
  const completionAnim = useRef(new Animated.Value(0)).current;
  const completion = useMemo(
    () =>
      profile
        ? computeDetailedProfileCompletion(profile)
        : { percentage: 0, missingFields: [] },
    [profile],
  );

  useEffect(() => {
    Animated.timing(completionAnim, {
      toValue: completion.percentage,
      duration: 450,
      useNativeDriver: false,
    }).start();
  }, [completion.percentage, completionAnim]);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [profile?.photoUri, profile?.updatedAt]);

  const openEditorModal = (tab: 'profile' | 'pricing') => {
    setEditModalTab(tab);
    setEditModalOpen(true);
  };

  if (!profile) {
    return (
      <View
        style={[
          styles.loadingRoot,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}>
        {isLoadingWorkspace ? (
          <View style={styles.skeletonWrap}>
            <View style={styles.skeletonHero} />
            <View style={styles.skeletonBar} />
            <View style={styles.skeletonCard} />
            <View style={styles.skeletonCard} />
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>Profile unavailable</Text>
            <Text style={styles.emptyDesc}>
              {workspaceError || 'Unable to load your profile right now.'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                void refreshWorkspace();
              }}
              style={styles.retryBtn}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                void signOut();
              }}
              style={styles.signOutLink}>
              <Text style={styles.signOutLinkText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  const verifReady = countVerificationItemsReady(profile.verification);
  const verifApproved = profile.verification.overallState === 'APPROVED';
  const resolvedAge =
    typeof profile.age === 'number'
      ? profile.age
      : calculateAgeFromDob(profile.dateOfBirth);
  const formattedDob = formatDateDDMMYYYY(profile.dateOfBirth);

  const photoSource = resolveAuthorizedImageSource(
    profile.photoUri,
    session?.accessToken,
    profile.updatedAt || profile.submittedAt,
  );

  const careTypesDisplay =
    profile.careTypes && profile.careTypes.length > 0
      ? profile.careTypes
      : profile.preferredCare;
  const ageGroupsDisplay =
    profile.ageGroups && profile.ageGroups.length > 0
      ? profile.ageGroups
      : profile.supportedAgeGroups;
  const qualificationsDisplay =
    profile.qualifications && profile.qualifications.length > 0
      ? profile.qualifications
      : profile.skills;
  const arrangementLabelsMap: Record<string, string> = {
    part_time_hourly: 'Part-Time / Hourly',
    full_time_day: 'Full-Time Day Shift',
    night_overnight: 'Night / Overnight',
    live_in: 'Live-In Nanny',
  };
  const arrangementsDisplay = (profile.workArrangements || []).map(
    k => arrangementLabelsMap[k] || k,
  );

  const availDaysText =
    profile.availabilitySchedule?.days && profile.availabilitySchedule.days.length > 0
      ? profile.availabilitySchedule.days.join(', ')
      : profile.workingHours.activeDays.join(', ');
  const rawTimings = profile.availabilitySchedule?.timings;
  const availTimingsText =
    (Array.isArray(rawTimings) ? rawTimings.filter(Boolean).join(', ') : rawTimings) ||
    `${profile.workingHours.startTime} – ${profile.workingHours.endTime}`;
  const bookingAvailable =
    typeof profile.isAvailableForBooking === 'boolean'
      ? profile.isAvailableForBooking
      : profile.isOnline;

  const rateItems: Array<{ label: string; value: string }> = [
    { label: 'Hourly Rate', value: formatRateINR(profile.hourlyRate, '/hr') },
    {
      label: '8-Hour Shift Rate',
      value: formatRateINR(profile.eightHourRate, '/shift'),
    },
    { label: 'Daily Rate', value: formatRateINR(profile.dailyRate, '/day') },
    {
      label: '12-Hour Shift Rate',
      value: formatRateINR(profile.twelveHourRate, '/shift'),
    },
    { label: 'Weekly Rate', value: formatRateINR(profile.weeklyRate, '/wk') },
    {
      label: 'Expected Monthly Salary',
      value: formatRateINR(profile.expectedMonthlySalary, '/mo'),
    },
    {
      label: 'Day Shift Monthly Salary',
      value: formatRateINR(profile.dayShiftMonthlySalary, '/mo'),
    },
    {
      label: 'Night Shift Rate',
      value: formatRateINR(profile.nightShiftRate, '/night'),
    },
    {
      label: 'Night Shift Monthly Salary',
      value: formatRateINR(profile.nightShiftMonthlySalary, '/mo'),
    },
    {
      label: 'Live-In Monthly Salary',
      value: formatRateINR(profile.liveInMonthlySalary, '/mo'),
    },
  ];

  const kycDocRows: Array<{
    key: string;
    label: string;
    record: KycDocumentRecord | null | undefined;
    fallbackStatus?: ScreeningChecklistStatus;
  }> = [
    {
      key: 'profilePhoto',
      label: 'Profile Photo',
      record: profile.kycDocuments?.profilePhoto ||
        (profile.profilePhotoMeta
          ? {
              documentId: profile.profilePhotoMeta.documentId,
              docType: 'profile_photo',
              name: profile.profilePhotoMeta.name,
              dataUrl: profile.profilePhotoMeta.dataUrl,
              fileUrl: profile.profilePhotoMeta.dataUrl,
              mimeType: profile.profilePhotoMeta.mimeType,
              uploadedAt: profile.profilePhotoMeta.uploadedAt,
              reviewStatus: profile.profilePhotoMeta.reviewStatus,
              reviewNote: profile.profilePhotoMeta.reviewNote,
              reviewedByName: profile.profilePhotoMeta.reviewedByName,
              reviewedAt: profile.profilePhotoMeta.reviewedAt,
            }
          : null),
      fallbackStatus: profile.verification.verificationPhoto?.status,
    },
    {
      key: 'policeVerification',
      label: 'Police Verification',
      record: profile.kycDocuments?.policeVerification,
    },
    {
      key: 'medicalFitness',
      label: 'Medical Fitness',
      record: profile.kycDocuments?.medicalFitness,
      fallbackStatus: profile.verification.fitnessVerification.status,
    },
    {
      key: 'identityProof',
      label: 'Identity Proof',
      record: profile.kycDocuments?.identityProof,
      fallbackStatus: profile.verification.identityProof.status,
    },
    {
      key: 'addressProof',
      label: 'Address Proof',
      record: profile.kycDocuments?.addressProof,
      fallbackStatus: profile.verification.addressProof.status,
    },
    {
      key: 'experienceCertificate',
      label: 'Experience Certificate',
      record: profile.kycDocuments?.experienceCertificate,
    },
  ];

  const changeRequests = profile.profileChangeRequests || [];
  const hasPendingBioChange = changeRequests.some(
    r => r.status === 'PENDING' && r.fieldKey.toLowerCase().includes('bio'),
  );

  const emergencyDisplay = profile.emergencyContact
    ? [
        profile.emergencyContact.name,
        profile.emergencyContact.phone,
        profile.emergencyContact.relationship,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const completionWidth = completionAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  const renderMenuRow = (
    icon: React.ReactNode,
    title: string,
    trailing: string,
    onPress: () => void,
    danger = false,
  ) => (
    <TouchableOpacity
      style={styles.menuRow}
      onPress={onPress}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={title}>
      <View
        style={[
          styles.menuIconWrap,
          danger && { backgroundColor: PALETTE.dangerBg },
        ]}>
        {icon}
      </View>
      <Text
        style={[
          styles.menuTitle,
          danger && { color: PALETTE.terracotta },
        ]}>
        {title}
      </Text>
      {trailing ? (
        <Text style={styles.menuTrailing} numberOfLines={1}>
          {trailing}
        </Text>
      ) : null}
      {!danger ? <ChevronRight size={16} color={PALETTE.sage} /> : null}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingWorkspace}
            onRefresh={() => {
              void refreshWorkspace();
            }}
            tintColor={PALETTE.forest}
          />
        }>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.pageTitle}>My Profile</Text>
            <Text style={styles.pageSub}>
              Verified Nanny Partner Identity
            </Text>
          </View>
          <View style={styles.profileHeaderActions}>
            <DemoMicroBadge visible={session?.mode === 'DEMO'} />
            {developmentPreviewAvailable && developmentPreviewEnabled ? (
              <TouchableOpacity
                style={styles.previewSwitcherBtn}
                onPress={() => setNannySwitcherOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Switch preview nanny"
                testID="preview-nanny-switcher">
                <User size={15} color={PALETTE.forest} />
                <Text style={styles.previewSwitcherText}>Switch</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <GentleEntrance style={styles.stack}>
          {verifApproved &&
          session?.isOnboardingToken &&
          sessionUpgradeState !== 'relogin_required' &&
          sessionUpgradeState !== 'not_approved' ? (
            <View
              style={{
                backgroundColor: Colors.ivoryWarm,
                borderRadius: Radii.lg,
                padding: Spacing.md,
                borderWidth: 1,
                borderColor: Colors.border,
                gap: 4,
              }}
              testID="profile-activating-approved-banner">
              <Text style={{ fontFamily: FontFamilies.sansMedium, fontSize: 13.5, color: Colors.inkPrimary }}>
                Activating approved account…
              </Text>
              <Text style={{ fontFamily: FontFamilies.sans, fontSize: 12.5, color: Colors.inkSecondary }}>
                Syncing your verified partner session so pricing and booking features unlock automatically.
              </Text>
            </View>
          ) : needsPostApprovalRelogin ? (
            <TouchableOpacity
              style={{
                backgroundColor: Colors.verifiedBg,
                borderRadius: Radii.lg,
                padding: Spacing.md,
                borderWidth: 1,
                borderColor: Colors.verifiedBorder,
                gap: 4,
              }}
              onPress={() => {
                void signOut();
              }}
              accessibilityRole="button"
              testID="profile-relogin-approved-banner">
              <Text style={{ fontFamily: FontFamilies.sansMedium, fontSize: 13.5, color: Colors.verifiedText }}>
                Profile Approved — Sign In to Complete Activation
              </Text>
              <Text style={{ fontFamily: FontFamilies.sans, fontSize: 12.5, color: Colors.inkSecondary }}>
                {sessionUpgradeError ||
                  'Tap here to sign in again to activate full booking & pricing features.'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* 3.1 PROFILE HERO SECTION */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.avatarRing}>
                {photoSource && !avatarLoadError ? (
                  <Animated.View
                    style={[
                      styles.avatarInner,
                      { opacity: avatarFade },
                    ]}>
                    <Image
                      source={photoSource}
                      style={styles.avatarImage}
                      onError={() => {
                        setAvatarLoadError(true);
                      }}
                      onLoadEnd={() => {
                        Animated.timing(avatarFade, {
                          toValue: 1,
                          duration: 240,
                          useNativeDriver: true,
                        }).start();
                      }}
                    />
                  </Animated.View>
                ) : (
                  <View style={styles.avatarFallback}>
                    <Text style={styles.avatarInitials}>
                      {getInitials(profile.fullName)}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.heroInfoCol}>
                <Text style={styles.heroName}>{profile.fullName}</Text>
                <Text style={styles.heroHeadline}>
                  {profile.headline || 'Appuge Childcare Specialist'}
                </Text>
                <View style={styles.heroBadgeRow}>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: verifApproved
                          ? PALETTE.lightSage
                          : PALETTE.goldBg,
                      },
                    ]}>
                    {verifApproved ? (
                      <ShieldCheck size={12} color={PALETTE.forest} />
                    ) : (
                      <Clock size={12} color="#8C5B08" />
                    )}
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: verifApproved ? PALETTE.forest : '#8C5B08' },
                      ]}>
                      {verifApproved
                        ? 'Verified'
                        : profile.verification.statusHeadline}
                    </Text>
                  </View>
                </View>
                <Text style={styles.heroMeta}>
                  {[profile.locality || profile.serviceAreas?.[0], profile.city]
                    .filter(Boolean)
                    .join(', ') || 'Bengaluru'}{' '}
                  · {profile.experienceYears} yrs exp · {completion.percentage}%
                  complete
                </Text>
              </View>
            </View>

            {/* Compact 3-Stat Bar */}
            <View style={styles.statsBar}>
              <View style={styles.statCell}>
                <Text style={styles.statValue}>
                  {performanceMetrics?.completedBookingsCount &&
                  performanceMetrics.completedBookingsCount > 0
                    ? performanceMetrics.completedBookingsCount
                    : PROFILE_PREVIEW.completedBookings}
                </Text>
                <Text style={styles.statLabel}>Bookings</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statValue}>
                  {performanceMetrics?.averageRating
                    ? performanceMetrics.averageRating.toFixed(1)
                    : PROFILE_PREVIEW.averageRating.toFixed(1)}
                </Text>
                <Text style={styles.statLabel}>Rating</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statValue}>
                  {profile.experienceYears || PROFILE_PREVIEW.experienceYears} yrs
                </Text>
                <Text style={styles.statLabel}>Experience</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statValue}>{completion.percentage}%</Text>
                <Text style={styles.statLabel}>Complete</Text>
              </View>
            </View>

            {(!performanceMetrics?.completedBookingsCount ||
              !performanceMetrics?.averageRating) ? (
              <Text style={styles.previewStatsNote}>
                * Preview statistics until live performance data is available
              </Text>
            ) : null}

            {/* Primary Actions */}
            <View style={styles.heroActionRow}>
              <TouchableOpacity
                style={styles.heroPrimaryBtn}
                onPress={() => openEditorModal('profile')}
                activeOpacity={0.85}
                accessibilityRole="button">
                <Pencil size={15} color={PALETTE.cream} />
                <Text style={styles.heroPrimaryBtnText}>Edit Profile</Text>
              </TouchableOpacity>

              {verifApproved ? (
                <TouchableOpacity
                  style={styles.heroSecondaryBtn}
                  onPress={() => openEditorModal('pricing')}
                  activeOpacity={0.85}
                  accessibilityRole="button">
                  <IndianRupee size={15} color={PALETTE.forest} />
                  <Text style={styles.heroSecondaryBtnText}>Rates & Salary</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={styles.heroIconBtn}
                onPress={() =>
                  Share.share({
                    message: `${profile.fullName} — Appuge Nanny Partner (${profile.experienceYears} yrs exp, ${profile.city}).`,
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Share Profile">
                <Share2 size={16} color={PALETTE.forest} />
              </TouchableOpacity>
            </View>
          </View>

          {/* 3.2 PROFILE COMPLETION */}
          <View style={styles.completionCard}>
            <View style={styles.completionTop}>
              <View style={styles.completionTitleRow}>
                <Sparkles size={15} color={PALETTE.sage} />
                <Text style={styles.completionHeading}>
                  Profile Completion – {completion.percentage}%
                </Text>
              </View>
              {completion.percentage < 100 ? (
                <TouchableOpacity onPress={() => openEditorModal('profile')}>
                  <Text style={styles.completeLink}>Complete</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={styles.progressTrack}>
              <Animated.View
                style={[styles.progressFill, { width: completionWidth }]}
              />
            </View>
            <Text style={styles.completionHint}>
              {completion.missingFields.length > 0
                ? `Missing: ${completion.missingFields.slice(0, 4).join(', ')}${completion.missingFields.length > 4 ? ` +${completion.missingFields.length - 4} more` : ''}`
                : 'Your partner profile is 100% complete and up to date.'}
            </Text>
          </View>

          {/* 3.4 ACCOUNT & PERSONAL DETAILS */}
          <SectionCard
            title="Account & Personal Details"
            subtitle="Identity, contact & demographic record"
            icon={<User size={17} color={PALETTE.forest} />}
            actionLabel="Edit"
            onActionPress={() => openEditorModal('profile')}>
            <View style={styles.detailGrid}>
              <DetailGridCell
                label="USERNAME"
                value={profile.username || profile.account?.username}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="FULL NAME"
                value={profile.fullName}
                twoColumn={twoColumn}
                highlight
              />
              <DetailGridCell
                label="EMAIL"
                value={profile.email || profile.account?.email}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="MOBILE NUMBER"
                value={profile.phone}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="PHONE VERIFIED"
                value={profile.phoneVerified ? 'Yes (OTP Verified)' : 'No'}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="DATE OF BIRTH"
                value={formattedDob}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="AGE"
                value={resolvedAge !== null ? `${resolvedAge} years` : ''}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="GENDER"
                value={profile.gender}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="PREFERRED LANGUAGE"
                value={profile.preferredLanguage}
                twoColumn={twoColumn}
              />
            </View>
          </SectionCard>

          {/* 3.3 ADDRESS & EMERGENCY CONTACT */}
          <SectionCard
            title="Address & Emergency Contact"
            subtitle="Residential details & safety contact"
            icon={<MapPin size={17} color={PALETTE.forest} />}
            actionLabel="Edit"
            onActionPress={() => openEditorModal('profile')}>
            <View style={styles.detailGrid}>
              <DetailGridCell
                label="ADDRESS"
                value={profile.address}
                twoColumn={false}
              />
              <DetailGridCell
                label="LOCALITY"
                value={profile.locality || profile.serviceAreas?.[0]}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="CITY"
                value={profile.city}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="STATE"
                value={profile.state}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="PIN CODE"
                value={profile.pincode}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="EMERGENCY CONTACT"
                value={emergencyDisplay}
                twoColumn={false}
              />
            </View>
          </SectionCard>

          {/* 3.5 PROFESSIONAL INFORMATION */}
          <SectionCard
            title="Professional Profile"
            subtitle="Experience, care expertise & service zones"
            icon={<Briefcase size={17} color={PALETTE.forest} />}
            actionLabel="Edit"
            onActionPress={() => openEditorModal('profile')}>
            <View style={styles.detailGrid}>
              <DetailGridCell
                label="YEARS OF EXPERIENCE"
                value={
                  typeof profile.experienceYears === 'number'
                    ? `${profile.experienceYears} years (${profile.experienceDuration})`
                    : profile.experienceDuration
                }
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="SERVICE RADIUS"
                value={
                  typeof profile.serviceRadiusKm === 'number' &&
                  profile.serviceRadiusKm > 0
                    ? `${profile.serviceRadiusKm} km`
                    : ''
                }
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="PREVIOUS EXPERIENCE"
                value={profile.previousExperience}
                twoColumn={false}
              />
            </View>

            <ChipList
              label="PREFERRED WORK TYPE"
              items={
                profile.preferredWorkType
                  ? profile.preferredWorkType
                      .split(',')
                      .map(s => s.trim())
                      .filter(Boolean)
                  : []
              }
            />
            <ChipList label="CARE TYPES" items={careTypesDisplay} tone="sage" />
            <ChipList label="AGE GROUPS" items={ageGroupsDisplay} />
            <ChipList label="QUALIFICATIONS & SKILLS" items={qualificationsDisplay} />
            <ChipList label="LANGUAGES" items={profile.languages} tone="sage" />
            <ChipList label="SERVICE AREAS" items={profile.serviceAreas} />
            <ChipList label="WORK ARRANGEMENTS" items={arrangementsDisplay} tone="sage" />
          </SectionCard>

          {/* 3.8 INTRODUCTION / CARE BIO */}
          <SectionCard
            title="Introduction & Care Bio"
            subtitle={hasPendingBioChange ? 'Pending review' : 'Visible to families'}
            icon={<MessageSquareText size={17} color={PALETTE.forest} />}
            actionLabel="Edit Bio"
            onActionPress={() => openEditorModal('profile')}>
            <View style={styles.bioQuoteBox}>
              <Text
                style={[
                  styles.bioQuoteText,
                  !profile.bio?.trim() && { color: PALETTE.mutedText },
                ]}>
                {profile.bio?.trim() || 'Not added yet. Share your caregiving experience with families.'}
              </Text>
            </View>
            {hasPendingBioChange ? (
              <View style={styles.pendingBanner}>
                <Clock size={14} color="#8C5B08" />
                <Text style={styles.pendingBannerText}>
                  Your updated care bio request is pending Super Admin review.
                </Text>
              </View>
            ) : null}
          </SectionCard>

          {/* 3.6 AVAILABILITY & SCHEDULE */}
          <SectionCard
            title="Availability & Schedule"
            subtitle={bookingAvailable ? 'Available for Bookings' : 'Offline'}
            icon={<CalendarClock size={17} color={PALETTE.forest} />}
            actionLabel="Update"
            onActionPress={openAvailabilityModal}>
            <View style={styles.weekRow}>
              {[
                ['Mon', 'monday'],
                ['Tue', 'tuesday'],
                ['Wed', 'wednesday'],
                ['Thu', 'thursday'],
                ['Fri', 'friday'],
                ['Sat', 'saturday'],
                ['Sun', 'sunday'],
              ].map(([label, day]) => {
                const active =
                  profile.availabilitySchedule?.days?.includes(day) ||
                  profile.workingHours.activeDays.some(
                    activeDay =>
                      activeDay.toLowerCase().startsWith(label.toLowerCase()),
                  );
                return (
                  <View
                    key={day}
                    style={[styles.weekDay, active && styles.weekDayActive]}>
                    <Text
                      style={[
                        styles.weekDayText,
                        active && styles.weekDayTextActive,
                      ]}>
                      {label}
                    </Text>
                    {active ? (
                      <View style={styles.weekDayDot} />
                    ) : null}
                  </View>
                );
              })}
            </View>
            <View style={styles.detailGrid}>
              <DetailGridCell
                label="BOOKING AVAILABILITY"
                value={
                  bookingAvailable
                    ? 'Available for Bookings'
                    : verifApproved
                      ? 'Currently Offline'
                      : 'Locked Until Verification Approval'
                }
                twoColumn={twoColumn}
                highlight={bookingAvailable}
              />
              <DetailGridCell
                label="WORKING TIMINGS"
                value={availTimingsText}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="AVAILABLE DAYS"
                value={availDaysText}
                twoColumn={false}
              />
              <DetailGridCell
                label="SERVICE RADIUS"
                value={
                  profile.serviceRadiusKm
                    ? `${profile.serviceRadiusKm} km`
                    : ''
                }
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="SERVICE LOCATIONS"
                value={profile.serviceAreas.join(', ')}
                twoColumn={twoColumn}
              />
            </View>
          </SectionCard>

          {/* 3.7 PROFESSIONAL RATES (ALL 10 INR RATES — LOCKED UNTIL APPROVED & FULL SESSION) */}
          <SectionCard
            title="Professional Rates"
            subtitle={
              verifApproved && !session?.isOnboardingToken
                ? 'All configured work arrangement rates'
                : verifApproved && session?.isOnboardingToken
                  ? 'Activating approved account…'
                  : 'Rates and work arrangements unlock after Super Admin approval'
            }
            icon={<IndianRupee size={17} color={PALETTE.forest} />}
            actionLabel={
              verifApproved && !session?.isOnboardingToken
                ? 'Edit Rates'
                : undefined
            }
            onActionPress={
              verifApproved && !session?.isOnboardingToken
                ? () => openEditorModal('pricing')
                : undefined
            }>
            {verifApproved && !session?.isOnboardingToken ? (
              <View style={styles.detailGrid}>
                {rateItems.map(item => (
                  <View
                    key={item.label}
                    style={[styles.rateCell, twoColumn && styles.detailCellHalf]}>
                    <Text style={styles.detailLabel}>
                      {item.label.toUpperCase()}
                    </Text>
                    <Text
                      style={[
                        styles.rateValue,
                        item.value === 'Not set' && styles.detailValueMuted,
                      ]}>
                      {item.value}
                    </Text>
                  </View>
                ))}
              </View>
            ) : verifApproved && session?.isOnboardingToken ? (
              <View style={styles.pendingBanner}>
                <Clock size={14} color="#8C5B08" />
                <Text style={styles.pendingBannerText}>
                  {sessionUpgradeState === 'relogin_required'
                    ? sessionUpgradeError ||
                      'Please sign in again to activate rate editing.'
                    : 'Activating approved account… Rate editing will unlock once session activation completes.'}
                </Text>
              </View>
            ) : (
              <View style={styles.pendingBanner}>
                <Lock size={14} color="#8C5B08" />
                <Text style={styles.pendingBannerText}>
                  Pricing and work-arrangement rates can be configured after your application is verified and approved.
                </Text>
              </View>
            )}
          </SectionCard>

          {/* 3.9 KYC & DOCUMENTS */}
          <SectionCard
            title="KYC & Documents"
            subtitle={`${verifReady.readyCount}/${verifReady.total} screening items ready`}
            icon={<FileCheck2 size={17} color={PALETTE.forest} />}
            actionLabel="Manage"
            onActionPress={openVerificationCentre}>
            <View style={styles.docList}>
              {kycDocRows.map(doc => {
                const status = normalizeDocStatus(doc.record, doc.fallbackStatus);
                const tone = docStatusTone(status);
                const isExpanded = expandedDocKey === doc.key;
                return (
                  <View key={doc.key} style={styles.docCard}>
                    <TouchableOpacity
                      style={styles.docRowTop}
                      onPress={() => {
                        LayoutAnimation.configureNext(
                          LayoutAnimation.Presets.easeInEaseOut,
                        );
                        setExpandedDocKey(isExpanded ? null : doc.key);
                      }}
                      activeOpacity={0.75}>
                      <FileText size={16} color={PALETTE.secondaryForest} />
                      <Text style={styles.docTitle}>{doc.label}</Text>
                      <View
                        style={[
                          styles.docStatusBadge,
                          { backgroundColor: tone.bg },
                        ]}>
                        <Text
                          style={[
                            styles.docStatusText,
                            { color: tone.text },
                          ]}>
                          {status}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {isExpanded ? (
                      <View style={styles.docExpandedBody}>
                        <Text style={styles.docMetaLine}>
                          File: {doc.record?.name || doc.record?.fileName || 'Not uploaded'}
                        </Text>
                        <Text style={styles.docMetaLine}>
                          Uploaded: {formatReadableTimestamp(doc.record?.uploadedAt)}
                        </Text>
                        {doc.record?.mimeType ? (
                          <Text style={styles.docMetaLine}>
                            Format: {doc.record.mimeType}
                          </Text>
                        ) : null}
                        {doc.record?.reviewedByName ? (
                          <Text style={styles.docMetaLine}>
                            Reviewed by: {doc.record.reviewedByName} (
                            {formatReadableTimestamp(doc.record.reviewedAt)})
                          </Text>
                        ) : null}
                        {doc.record?.reviewNote ? (
                          <Text
                            style={[
                              styles.docMetaLine,
                              status === 'Rejected' && {
                                color: PALETTE.terracotta,
                              },
                            ]}>
                            Review note: {doc.record.reviewNote}
                          </Text>
                        ) : null}
                        {docReplaceError && expandedDocKey === doc.key ? (
                          <Text style={[styles.docMetaLine, { color: PALETTE.terracotta }]}>
                            {docReplaceError}
                          </Text>
                        ) : null}
                        <ProtectedDocumentPreview
                          label={doc.label}
                          record={doc.record}
                          accessToken={session?.accessToken}
                          cacheVersion={profile.updatedAt || profile.submittedAt}
                          replacing={replacingDocKey === doc.key}
                          onReplace={
                            uploadProfilePhoto
                              ? async () => {
                                  setDocReplaceError(null);
                                  const picked = await pickWithChooser({
                                    title: `Replace ${doc.label}`,
                                    imagesOnly: doc.key === 'profilePhoto',
                                  });
                                  if (picked.cancelled) {
                                    return;
                                  }
                                  if (picked.error || !picked.asset) {
                                    setDocReplaceError(
                                      picked.error || 'Unable to select document.',
                                    );
                                    return;
                                  }
                                  const docTypeMap: Record<
                                    string,
                                    | 'PROFILE_PHOTO'
                                    | 'POLICE_VERIFICATION'
                                    | 'FITNESS_DOCUMENT'
                                    | 'IDENTITY_PROOF'
                                    | 'ADDRESS_PROOF'
                                    | 'EXPERIENCE_CERTIFICATE'
                                  > = {
                                    profilePhoto: 'PROFILE_PHOTO',
                                    policeVerification: 'POLICE_VERIFICATION',
                                    medicalFitness: 'FITNESS_DOCUMENT',
                                    identityProof: 'IDENTITY_PROOF',
                                    addressProof: 'ADDRESS_PROOF',
                                    experienceCertificate: 'EXPERIENCE_CERTIFICATE',
                                  };
                                  setReplacingDocKey(doc.key);
                                  try {
                                    await uploadProfilePhoto({
                                      uri: picked.asset.uri,
                                      type: picked.asset.mimeType,
                                      fileName: picked.asset.fileName,
                                      documentType: docTypeMap[doc.key] || 'IDENTITY_PROOF',
                                    });
                                  } catch (err) {
                                    setDocReplaceError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Unable to replace document.',
                                    );
                                  } finally {
                                    setReplacingDocKey(null);
                                  }
                                }
                              : undefined
                          }
                        />
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </SectionCard>

          {/* 3.10 VERIFICATION STATUS & PROFILE CHANGE REQUESTS */}
          <SectionCard
            title="Verification & Account Status"
            subtitle={profile.verification.statusHeadline}
            icon={<ShieldCheck size={17} color={PALETTE.forest} />}
            defaultOpen={false}>
            <View style={styles.detailGrid}>
              <DetailGridCell
                label="APPLICATION STATUS"
                value={
                  profile.applicationStatus || profile.verification.overallState
                }
                twoColumn={twoColumn}
                highlight
              />
              <DetailGridCell
                label="ACCOUNT STATUS"
                value={
                  profile.accountActive === false ? 'Inactive' : 'Active'
                }
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="VERIFICATION STATUS"
                value={profile.verification.statusHeadline}
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="SUBMISSION DATE"
                value={
                  profile.submittedAt
                    ? formatReadableTimestamp(profile.submittedAt)
                    : profile.verification.submittedAtLabel
                }
                twoColumn={twoColumn}
              />
              <DetailGridCell
                label="VERIFICATION DATE"
                value={
                  profile.verifiedAt
                    ? formatReadableTimestamp(profile.verifiedAt)
                    : profile.verification.reviewedAtLabel
                }
                twoColumn={twoColumn}
              />
              {profile.adminNote ? (
                <DetailGridCell
                  label="ADMIN NOTE"
                  value={profile.adminNote}
                  twoColumn={false}
                />
              ) : null}
            </View>

            {changeRequests.length > 0 ? (
              <View style={styles.crListWrap}>
                <Text style={styles.detailLabel}>PROFILE CHANGE REQUESTS</Text>
                {changeRequests.map(req => (
                  <View key={req.id} style={styles.crCard}>
                    <View style={styles.crHeader}>
                      <Text style={styles.crTitle}>{req.fieldLabel}</Text>
                      <View
                        style={[
                          styles.docStatusBadge,
                          {
                            backgroundColor:
                              req.status === 'APPROVED'
                                ? PALETTE.lightSage
                                : req.status === 'REJECTED'
                                  ? PALETTE.dangerBg
                                  : PALETTE.goldBg,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.docStatusText,
                            {
                              color:
                                req.status === 'APPROVED'
                                  ? PALETTE.forest
                                  : req.status === 'REJECTED'
                                    ? PALETTE.terracotta
                                    : '#8C5B08',
                            },
                          ]}>
                          {req.status === 'PENDING'
                            ? 'Pending Approval'
                            : req.status === 'APPROVED'
                              ? 'Approved'
                              : 'Rejected'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.crMeta}>Previous: {req.previousValue}</Text>
                    <Text style={styles.crMeta}>Requested: {req.requestedValue}</Text>
                    <Text style={styles.crMeta}>Reason: {req.reason}</Text>
                    {req.rejectionReason ? (
                      <Text style={[styles.crMeta, { color: PALETTE.terracotta }]}>
                        Rejection reason: {req.rejectionReason}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </SectionCard>

          {/* WORKSPACE, LEARNING, WALLET & SUPPORT */}
          <View style={styles.accountSectionHeader}>
            <Text style={styles.accountSectionEyebrow}>YOUR ACCOUNT</Text>
            <Text style={styles.accountSectionTitle}>Workspace & preferences</Text>
          </View>

          <View style={styles.menuCard}>
            {renderMenuRow(
              <Award size={18} color={PALETTE.forest} />,
              'Appuge Learning Academy',
              '6 courses',
              () => setAcademyOpen(true),
            )}
            <HairlineDivider />
            {renderMenuRow(
              <ShieldCheck size={18} color={PALETTE.terracotta} />,
              'Safety & Emergency Centre',
              'SOS & Support',
              () => setSafetyOpen(true),
            )}
            <HairlineDivider />
            {renderMenuRow(
              <Star
                size={18}
                color={PALETTE.gold}
                fill={PALETTE.gold}
              />,
              'My Reviews & Reputation',
              performanceMetrics.averageRating
                ? `${performanceMetrics.averageRating.toFixed(1)} / 5 (${performanceMetrics.reviewsCount})`
                : 'No reviews yet',
              openReviewsModal,
            )}
            <HairlineDivider />
            {renderMenuRow(
              <BadgeCheck size={18} color={PALETTE.forest} />,
              'Subscription History',
              profile.subscription.status === 'ACTIVE' ? 'Active' : '₹29/mo',
              openSubscriptionModal,
            )}
            <HairlineDivider />
            {renderMenuRow(
              <Wallet size={18} color={PALETTE.forest} />,
              'Payments & Wallet',
              formatPaiseToINR(payments?.wallet.availableBalancePaise ?? 0),
              () => onNavigateTab('Payments'),
            )}
            <HairlineDivider />
            {renderMenuRow(
              <Bell size={18} color={PALETTE.forest} />,
              'Notifications',
              notificationPrefs.pushNotificationsEnabled ? 'On' : 'Paused',
              () => setUtilitySheet('notifications'),
            )}
            <HairlineDivider />
            {renderMenuRow(
              <Lock size={18} color={PALETTE.forest} />,
              'Privacy & Safety',
              'Protected',
              () => setUtilitySheet('privacy'),
            )}
            <HairlineDivider />
            {renderMenuRow(
              <HelpCircle size={18} color={PALETTE.forest} />,
              'Help Centre',
              '',
              () => setUtilitySheet('help'),
            )}
            <HairlineDivider />
            {renderMenuRow(
              <PhoneCall size={18} color={PALETTE.forest} />,
              'Contact Support',
              'Care Concierge',
              () => setUtilitySheet('support'),
            )}
            <HairlineDivider />
            {renderMenuRow(
              <AlertTriangle size={18} color={PALETTE.forest} />,
              'Report an Issue',
              incidents.length > 0 ? `${incidents.length} logged` : '',
              () => setUtilitySheet('issue'),
            )}
            <HairlineDivider />
            {renderMenuRow(
              <FileText size={18} color={PALETTE.forest} />,
              'Terms & Conditions',
              '',
              () => {
                Linking.openURL(`${APPUGE_ECOSYSTEM.website}/terms`).catch(() => {});
              },
            )}
            <HairlineDivider />
            {renderMenuRow(
              <LogOut size={18} color={PALETTE.terracotta} />,
              'Logout',
              '',
              () => setLogoutSheetOpen(true),
              true,
            )}
          </View>
        </GentleEntrance>
      </ScrollView>

      {/* Utility Bottom Sheets */}
      <BottomSheetModal
        visible={utilitySheet === 'privacy'}
        onClose={() => setUtilitySheet(null)}
        title="Privacy & Safety">
        <Text style={styles.sheetBodyText}>
          Verification documents are encrypted and reviewed solely by Appuge
          Trust & Safety Operations. Exact home addresses are hidden until
          family confirmation.
        </Text>
      </BottomSheetModal>

      <BottomSheetModal
        visible={utilitySheet === 'notifications'}
        onClose={() => setUtilitySheet(null)}
        title="Notification Preferences">
        <View style={{ gap: Spacing.sm }}>
          {[
            {
              key: 'pushNotificationsEnabled' as const,
              label: 'Push notifications',
            },
            { key: 'enquiryAlerts' as const, label: 'New matching enquiries' },
            { key: 'verificationAlerts' as const, label: 'Verification updates' },
            { key: 'subscriptionAlerts' as const, label: 'Membership renewals' },
          ].map(item => (
            <View key={item.key} style={styles.switchRow}>
              <Text style={styles.switchRowLabel}>{item.label}</Text>
              <Switch
                value={Boolean(notificationPrefs[item.key])}
                onValueChange={v =>
                  updateNotificationPrefs({ [item.key]: v })
                }
                trackColor={{ false: '#D8CFC1', true: PALETTE.sage }}
                thumbColor={PALETTE.cream}
              />
            </View>
          ))}
        </View>
      </BottomSheetModal>

      <BottomSheetModal
        visible={utilitySheet === 'help'}
        onClose={() => setUtilitySheet(null)}
        title="Help Centre">
        <View style={{ gap: Spacing.sm }}>
          <ExpandableSection title="How do I receive customer enquiries?">
            <Text style={styles.sheetBodyText}>
              Complete your profile, pass Appuge Safety verification, keep your
              ₹29/month membership active, and stay Online.
            </Text>
          </ExpandableSection>
          <ExpandableSection title="When does verification approve?">
            <Text style={styles.sheetBodyText}>
              Our Safety Operations team reviews Identity, Address, References,
              Consent, Fitness, and Police documents within 24–48 hours.
            </Text>
          </ExpandableSection>
        </View>
      </BottomSheetModal>

      <BottomSheetModal
        visible={utilitySheet === 'support'}
        onClose={() => setUtilitySheet(null)}
        title="Contact Support">
        <Text style={styles.sheetBodyText}>
          Reach the Appuge Caregiver Desk between 7:00 AM and 10:00 PM daily.
        </Text>
        <AtelierButton
          label={`Call ${APPUGE_ECOSYSTEM.conciergePhoneDisplay}`}
          onPress={() => {
            Linking.openURL(
              `tel:${APPUGE_ECOSYSTEM.conciergePhoneDial}`,
            ).catch(() => {});
          }}
        />
        <AtelierButton
          label="Email Support"
          variant="secondary"
          onPress={() => {
            Linking.openURL(`mailto:${APPUGE_ECOSYSTEM.supportEmail}`).catch(
              () => {},
            );
          }}
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={utilitySheet === 'issue'}
        onClose={() => {
          setIssueError(null);
          setUtilitySheet(null);
        }}
        title="Report an Issue">
        <AtelierTextInput
          label="SUBJECT"
          value={issueTitle}
          onChangeText={t => {
            setIssueError(null);
            setIssueTitle(t);
          }}
          placeholder="Brief issue title"
        />
        <AtelierTextInput
          label="DETAILS"
          value={issueDesc}
          onChangeText={t => {
            setIssueError(null);
            setIssueDesc(t);
          }}
          placeholder="Explain what happened..."
          multiline
        />
        {issueError ? (
          <Text style={styles.issueErrorText} accessibilityRole="alert">
            {issueError}
          </Text>
        ) : null}
        <AtelierButton
          label="Submit Report"
          loading={busy}
          onPress={async () => {
            if (issueTitle.trim().length < 3 || issueDesc.trim().length < 5) {
              setIssueError(
                'Please enter a subject (3+ chars) and details (5+ chars).',
              );
              return;
            }
            setIssueError(null);
            setBusy(true);
            try {
              const ok = await submitIncident({
                category: 'Safety',
                title: issueTitle.trim(),
                description: issueDesc.trim(),
              });
              if (ok) {
                setIssueTitle('');
                setIssueDesc('');
                setUtilitySheet(null);
              }
            } finally {
              setBusy(false);
            }
          }}
        />
      </BottomSheetModal>

      <ConfirmationSheet
        visible={logoutSheetOpen}
        onClose={() => setLogoutSheetOpen(false)}
        title="Logout"
        message="You can sign back in anytime with your registered mobile number."
        confirmLabel="Logout"
        confirmVariant="danger"
        onConfirm={async () => {
          setLogoutSheetOpen(false);
          await signOut();
        }}
      />

      <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
      {previewNannies && previewNannies.length > 0 ? (
        <PreviewNannySwitcherModal
          visible={nannySwitcherOpen}
          nannies={previewNannies}
          selectedId={selectedPreviewNannyId}
          onSelect={nannyId => {
            selectPreviewNanny(nannyId);
            setNannySwitcherOpen(false);
          }}
          onReset={() => {
            resetPreviewNanny();
            setNannySwitcherOpen(false);
          }}
          onClose={() => setNannySwitcherOpen(false)}
        />
      ) : null}
      <EditNannyProfileModal
        visible={editModalOpen}
        initialTab={editModalTab}
        onClose={() => setEditModalOpen(false)}
      />
      <FileSourcePickerSheet {...sheetProps} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PALETTE.cream,
  },
  loadingRoot: {
    flex: 1,
    backgroundColor: PALETTE.cream,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  skeletonWrap: {
    gap: 14,
  },
  skeletonHero: {
    height: 180,
    borderRadius: Radii.xl,
    backgroundColor: PALETTE.warmCream,
  },
  skeletonBar: {
    height: 76,
    borderRadius: Radii.lg,
    backgroundColor: PALETTE.warmCream,
  },
  skeletonCard: {
    height: 120,
    borderRadius: Radii.lg,
    backgroundColor: PALETTE.warmCream,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: PALETTE.forest,
  },
  emptyDesc: {
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: PALETTE.mutedText,
    textAlign: 'center',
    marginTop: 6,
  },
  retryBtn: {
    marginTop: 18,
    backgroundColor: PALETTE.forest,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: Radii.lg,
  },
  retryBtnText: {
    fontFamily: FontFamilies.sansMedium,
    color: PALETTE.cream,
    fontSize: 15,
  },
  signOutLink: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  signOutLinkText: {
    fontFamily: FontFamilies.sansMedium,
    color: PALETTE.terracotta,
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 0,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    gap: 0,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingTop: 4,
    paddingBottom: Spacing.md,
  },
  profileHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewSwitcherBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: PALETTE.border,
    backgroundColor: Colors.surface,
    paddingHorizontal: 10,
  },
  previewSwitcherText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: PALETTE.forest,
  },
  pageTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 28,
    color: PALETTE.forest,
    letterSpacing: -0.5,
  },
  pageSub: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: PALETTE.sage,
  },
  stack: {
    gap: 0,
  },
  heroCard: {
    marginHorizontal: Spacing.base,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.lg,
    ...Shadows.card,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3,
    borderColor: Colors.sagePale,
    padding: 3,
    backgroundColor: Colors.surface,
    ...Shadows.soft,
  },
  avatarInner: {
    flex: 1,
    borderRadius: 40,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    flex: 1,
    borderRadius: 40,
    backgroundColor: PALETTE.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: FontFamilies.serif,
    fontSize: 28,
    color: PALETTE.cream,
  },
  heroInfoCol: {
    flex: 1,
    gap: 3,
  },
  heroName: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    color: PALETTE.forest,
  },
  heroHeadline: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: PALETTE.secondaryForest,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  statusPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
  },
  heroMeta: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: PALETTE.mutedText,
    marginTop: 2,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.ivoryWarm,
    borderRadius: 18,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: PALETTE.borderSubtle,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  statValue: {
    fontFamily: FontFamilies.serif,
    fontSize: 16,
    color: PALETTE.forest,
    textAlign: 'center',
  },
  statLabel: {
    fontFamily: FontFamilies.sans,
    fontSize: 10,
    color: PALETTE.sage,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: PALETTE.border,
  },
  previewStatsNote: {
    marginTop: -6,
    fontFamily: FontFamilies.sans,
    fontSize: 10,
    color: PALETTE.mutedText,
  },
  heroActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroPrimaryBtn: {
    flex: 1.15,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: PALETTE.forest,
    borderRadius: Radii.pill,
    ...Shadows.soft,
  },
  heroPrimaryBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13.5,
    color: PALETTE.cream,
  },
  heroSecondaryBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: PALETTE.warmCream,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  heroSecondaryBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: PALETTE.forest,
  },
  heroIconBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: PALETTE.warmCream,
    borderWidth: 1,
    borderColor: PALETTE.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionCard: {
    marginHorizontal: Spacing.base,
    marginTop: Spacing.md,
    borderRadius: 18,
    backgroundColor: Colors.surfaceWarm,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    gap: 8,
    borderColor: Colors.border,
    borderWidth: 1,
  },
  completionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  completionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  completionHeading: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13.5,
    color: PALETTE.forest,
  },
  completeLink: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12.5,
    color: PALETTE.secondaryForest,
    textDecorationLine: 'underline',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: PALETTE.white,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: PALETTE.sage,
    borderRadius: 4,
  },
  completionHint: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: PALETTE.secondaryForest,
  },
  card: {
    marginHorizontal: Spacing.base,
    marginTop: Spacing.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 20,
    paddingHorizontal: 2,
    overflow: 'hidden',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 15,
  },
  cardIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: PALETTE.warmCream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 17,
    color: PALETTE.forest,
  },
  cardSubtitle: {
    fontFamily: FontFamilies.sans,
    fontSize: 11.5,
    color: PALETTE.mutedText,
  },
  cardInlineAction: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: PALETTE.warmCream,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  cardInlineActionText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11.5,
    color: PALETTE.forest,
  },
  cardBody: {
    paddingHorizontal: 14,
    paddingBottom: 15,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: PALETTE.borderSubtle,
    gap: 12,
  },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  detailCell: {
    width: '100%',
    gap: 2,
    paddingVertical: 4,
  },
  detailCellHalf: {
    width: '48%',
  },
  detailLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 10,
    letterSpacing: 0.7,
    color: PALETTE.sage,
  },
  detailValue: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13.5,
    color: PALETTE.secondaryForest,
  },
  detailValueMuted: {
    fontFamily: FontFamilies.sans,
    fontSize: 13,
    color: '#938C84',
  },
  chipBlock: {
    gap: 6,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chipPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: PALETTE.warmCream,
    borderWidth: 1,
    borderColor: PALETTE.borderSubtle,
  },
  chipPillSage: {
    backgroundColor: PALETTE.lightSage,
    borderColor: '#D2E2D6',
  },
  chipPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: PALETTE.forest,
  },
  bioQuoteBox: {
    backgroundColor: PALETTE.warmCream,
    borderRadius: Radii.md,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: PALETTE.sage,
  },
  bioQuoteText: {
    fontFamily: FontFamilies.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: PALETTE.forest,
  },
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PALETTE.goldBg,
    padding: 10,
    borderRadius: Radii.md,
  },
  pendingBannerText: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: '#8C5B08',
  },
  rateCell: {
    width: '100%',
    backgroundColor: PALETTE.warmCream,
    borderRadius: Radii.md,
    padding: 10,
    gap: 2,
    borderWidth: 1,
    borderColor: PALETTE.borderSubtle,
  },
  rateValue: {
    fontFamily: FontFamilies.serif,
    fontSize: 16,
    color: PALETTE.forest,
  },
  docList: {
    gap: 8,
  },
  docCard: {
    borderRadius: Radii.md,
    backgroundColor: PALETTE.cream,
    borderWidth: 1,
    borderColor: PALETTE.borderSubtle,
    overflow: 'hidden',
  },
  docRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  docTitle: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13.5,
    color: PALETTE.forest,
  },
  docStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  docStatusText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
  },
  docExpandedBody: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: PALETTE.borderSubtle,
    backgroundColor: PALETTE.warmCream,
    gap: 3,
  },
  docMetaLine: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: PALETTE.secondaryForest,
  },
  crListWrap: {
    gap: 8,
    marginTop: 4,
  },
  crCard: {
    backgroundColor: PALETTE.warmCream,
    borderRadius: Radii.md,
    padding: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: PALETTE.borderSubtle,
  },
  crHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  crTitle: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: PALETTE.forest,
  },
  crMeta: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: PALETTE.secondaryForest,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  weekDay: {
    flex: 1,
    minHeight: 58,
    borderRadius: 14,
    backgroundColor: PALETTE.warmCream,
    borderWidth: 1,
    borderColor: PALETTE.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  weekDayActive: {
    backgroundColor: PALETTE.forest,
    borderColor: PALETTE.forest,
  },
  weekDayText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    color: PALETTE.mutedText,
  },
  weekDayTextActive: {
    color: PALETTE.cream,
  },
  weekDayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: PALETTE.cream,
  },
  accountSectionHeader: {
    marginHorizontal: Spacing.base,
    marginTop: Spacing.lg,
    marginBottom: 2,
  },
  accountSectionEyebrow: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 10,
    letterSpacing: 1,
    color: PALETTE.sage,
  },
  accountSectionTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: PALETTE.forest,
    marginTop: 2,
  },
  menuCard: {
    marginHorizontal: Spacing.base,
    marginTop: Spacing.sm,
    backgroundColor: PALETTE.white,
    borderRadius: 20,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: PALETTE.border,
    ...Shadows.soft,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH_TARGET + 6,
    gap: 12,
    paddingVertical: 8,
  },
  menuIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: PALETTE.warmCream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: PALETTE.forest,
  },
  menuTrailing: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: PALETTE.mutedText,
    maxWidth: 130,
  },
  sheetBodyText: {
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    lineHeight: 20,
    color: PALETTE.secondaryForest,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: PALETTE.warmCream,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  switchRowLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: PALETTE.forest,
  },
  issueErrorText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12.5,
    color: PALETTE.terracotta,
  },
});
