import React from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, CheckCircle2, Clock } from 'lucide-react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import {
  AnimatedOnlineToggle,
  AtelierButton,
  GentleEntrance,
} from '../../components/ui';
import { usePartner } from '../../context/PartnerContext';
import { resolveAuthorizedImageSource } from '../../services/api/kycUploadService';
import { WaitingForApprovalView } from './WaitingForApprovalView';
import {
  Colors,
  FontFamilies,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';

export const OfflineHomeScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [avatarError, setAvatarError] = React.useState(false);
  const {
    profile,
    isEligibleForEnquiries,
    isLoadingWorkspace,
    refreshWorkspace,
    isUpdatingAvailability,
    availabilityError,
    toggleOnlineStatus,
    activeOfflineSession,
    openNotificationsCentre,
    openProfileWizard,
    openVerificationCentre,
    openSubscriptionModal,
    openAvailabilityModal,
    session,
  } = usePartner();

  const missingAvailabilityDetails = Boolean(
    !profile?.serviceAreas.length ||
      !profile?.preferredCare.length ||
      !profile?.workingHours.activeDays.length,
  );
  const canGoOnline = Boolean(
    isEligibleForEnquiries && !missingAvailabilityDetails,
  );
  const restrictionMessage = !profile?.profileSubmitted
    ? 'Complete and submit your profile before going online.'
    : profile.verification.overallState !== 'APPROVED'
      ? 'Your profile must be approved before parents can see it.'
      : profile.subscription.status !== 'ACTIVE'
        ? 'Activate your Partner Membership before going online.'
        : missingAvailabilityDetails
          ? 'Add your service areas, care preferences and working days before going online.'
          : null;
  const restrictionAction = () => {
    if (!profile?.profileSubmitted) {
      openProfileWizard();
    } else if (profile.verification.overallState !== 'APPROVED') {
      openVerificationCentre();
    } else if (profile.subscription.status !== 'ACTIVE') {
      openSubscriptionModal();
    } else {
      openAvailabilityModal();
    }
  };

  const initials =
    profile?.fullName
      .trim()
      .split(/\s+/)
      .map(part => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'AP';

  React.useEffect(() => {
    setAvatarError(false);
  }, [profile?.photoUri, profile?.updatedAt]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <View style={styles.brand}>
          <Image
            source={require('../../assets/appuge-logo.jpg')}
            style={styles.brandLogoImage}
            resizeMode="contain"
          />
          <View>
            <Text style={styles.brandName}>Appuge</Text>
            <Text style={styles.brandSubtitle}>NANNY PARTNER</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={openNotificationsCentre}
            accessibilityRole="button"
            accessibilityLabel="Open notifications">
            <Bell size={19} color={Colors.midnightNavy} />
          </TouchableOpacity>
          <View style={styles.avatar} accessible accessibilityLabel={profile?.fullName || 'Partner profile'}>
            {resolveAuthorizedImageSource(
              profile?.photoUri,
              session?.accessToken,
              profile?.updatedAt || profile?.submittedAt,
            ) && !avatarError ? (
              <Image
                source={
                  resolveAuthorizedImageSource(
                    profile?.photoUri,
                    session?.accessToken,
                    profile?.updatedAt || profile?.submittedAt,
                  )!
                }
                style={styles.avatarImage}
                onError={() => setAvatarError(true)}
              />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
          </View>
        </View>
      </View>

      {profile?.profileSubmitted &&
      profile.verification.overallState !== 'APPROVED' &&
      profile.verification.overallState !== 'REJECTED' &&
      profile.verification.overallState !== 'ADDITIONAL_INFO_REQUIRED' ? (
        <WaitingForApprovalView
          onOpenVerification={openVerificationCentre}
          statusLabel={
            profile.verification.overallState === 'UNDER_REVIEW'
              ? 'UNDER REVIEW'
              : 'PENDING REVIEW'
          }
        />
      ) : profile?.verification.overallState === 'ADDITIONAL_INFO_REQUIRED' ||
        profile?.verification.overallState === 'REJECTED' ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isLoadingWorkspace}
              onRefresh={() => {
                void refreshWorkspace();
              }}
            />
          }>
          <GentleEntrance style={styles.content}>
            <View style={styles.restrictionNotice}>
              <Text
                style={[
                  styles.restrictionText,
                  { fontWeight: '700', marginBottom: 4 },
                ]}>
                {profile.verification.overallState === 'REJECTED'
                  ? 'APPLICATION NOT APPROVED'
                  : 'CORRECTION NEEDED · DOCUMENT REVIEW'}
              </Text>
              <Text style={styles.restrictionText}>
                {profile.verification.rejectionReason ||
                  profile.verification.actionRequiredReason ||
                  profile.adminNote ||
                  profile.verification.statusMessage}
              </Text>
            </View>

            <View style={{ width: '100%', gap: Spacing.xs }}>
              <Text style={Typography.label}>DOCUMENT REVIEW STATUS</Text>
              {(
                [
                  {
                    key: 'profilePhoto',
                    label: 'Profile Photo',
                    doc: profile.kycDocuments?.profilePhoto,
                    fallbackStatus:
                      profile.verification.verificationPhoto?.status,
                    fallbackNote:
                      profile.verification.verificationPhoto?.reviewerNote,
                  },
                  {
                    key: 'policeVerification',
                    label: 'Police Verification',
                    doc: profile.kycDocuments?.policeVerification,
                    fallbackStatus: undefined,
                    fallbackNote: undefined,
                  },
                  {
                    key: 'medicalFitness',
                    label: 'Medical Fitness',
                    doc: profile.kycDocuments?.medicalFitness,
                    fallbackStatus:
                      profile.verification.fitnessVerification.status,
                    fallbackNote:
                      profile.verification.fitnessVerification.reviewerNote,
                  },
                  {
                    key: 'identityProof',
                    label: 'Identity Proof',
                    doc: profile.kycDocuments?.identityProof,
                    fallbackStatus: profile.verification.identityProof.status,
                    fallbackNote:
                      profile.verification.identityProof.reviewerNote,
                  },
                  {
                    key: 'addressProof',
                    label: 'Address Proof',
                    doc: profile.kycDocuments?.addressProof,
                    fallbackStatus: profile.verification.addressProof.status,
                    fallbackNote: profile.verification.addressProof.reviewerNote,
                  },
                ] as const
              ).map(item => {
                const statusText =
                  item.doc?.reviewStatus || item.fallbackStatus || 'Not uploaded';
                const noteText = item.doc?.reviewNote || item.fallbackNote;
                return (
                  <View key={item.key} style={styles.errorCard}>
                    <Text style={Typography.bodyStrong}>
                      {item.label} · {statusText}
                    </Text>
                    {noteText ? (
                      <Text style={styles.errorText}>Note: {noteText}</Text>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <AtelierButton
              label={
                profile.verification.overallState === 'ADDITIONAL_INFO_REQUIRED'
                  ? 'Replace Flagged Document'
                  : 'View Documents & Status'
              }
              onPress={openVerificationCentre}
              testID="offline-review-docs-btn"
            />
          </GentleEntrance>
        </ScrollView>
      ) : (
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingWorkspace}
            onRefresh={() => {
              void refreshWorkspace();
            }}
          />
        }>
        <GentleEntrance style={styles.content}>
          <NannyBreakIllustration />

          <View style={styles.messageBlock}>
            <View style={styles.statusPill}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>OFFLINE</Text>
            </View>
            <Text style={styles.title}>You're Offline</Text>
            <Text style={styles.description}>
              {canGoOnline
                ? 'Parents cannot see your profile or send you new booking requests until you go online.'
                : 'Your profile is currently offline and hidden from parents until setup and verification are complete.'}
            </Text>
          </View>

          <AnimatedOnlineToggle
            isOnline={false}
            isLocked={!isEligibleForEnquiries}
            isUpdating={isUpdatingAvailability}
            subtitle="Your profile is hidden from parents."
            onToggle={toggleOnlineStatus}
            testID="offline-availability-switch"
          />

          {activeOfflineSession ? (
            <View
              style={styles.offlineReasonCard}
              testID="offline-active-reason-card">
              <View style={styles.offlineReasonHeader}>
                <View style={styles.offlineReasonBadge}>
                  <Clock size={13} color={Colors.forestDeep} />
                  <Text style={styles.offlineReasonBadgeText}>
                    Offline Reason
                  </Text>
                </View>
                <Text style={styles.offlineReasonTime}>
                  Since{' '}
                  {new Date(activeOfflineSession.offlineAtIso).toLocaleTimeString(
                    [],
                    { hour: '2-digit', minute: '2-digit' },
                  )}
                </Text>
              </View>
              <Text style={styles.offlineReasonTitle}>
                {activeOfflineSession.reason}
              </Text>
              {activeOfflineSession.note ? (
                <Text style={styles.offlineReasonNote}>
                  {activeOfflineSession.note}
                </Text>
              ) : null}
            </View>
          ) : null}

          {restrictionMessage ? (
            <View style={styles.restrictionNotice}>
              {profile?.verification.overallState === 'UNDER_REVIEW' ? (
                <>
                  <Text
                    style={[
                      styles.restrictionText,
                      { fontWeight: '700', marginBottom: 4 },
                    ]}>
                    DOCUMENTS SUBMITTED · PENDING ADMIN APPROVAL
                  </Text>
                  <Text style={styles.restrictionText}>
                    Your documents have been submitted successfully. Our admin
                    team is reviewing your profile. You will be notified once
                    verification is complete.
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.restrictionText}>
                    {restrictionMessage}
                  </Text>
                  {!profile?.profileSubmitted ||
                  profile.verification.overallState === 'APPROVED' ? (
                    <AtelierButton
                      label={
                        !profile?.profileSubmitted
                          ? 'Complete Profile'
                          : profile.subscription.status !== 'ACTIVE'
                            ? 'View Membership'
                            : 'Update Availability'
                      }
                      variant="secondary"
                      onPress={restrictionAction}
                      testID="offline-eligibility-action-btn"
                    />
                  ) : null}
                </>
              )}
            </View>
          ) : null}

          {availabilityError ? (
            <View style={styles.errorCard} accessibilityRole="alert">
              <Text style={styles.errorText}>{availabilityError.message}</Text>
              {availabilityError.retryable ? (
                <AtelierButton
                  label="Retry"
                  variant="secondary"
                  onPress={() =>
                    toggleOnlineStatus(availabilityError.desiredOnline)
                  }
                  loading={isUpdatingAvailability}
                  testID="offline-availability-retry-btn"
                />
              ) : null}
            </View>
          ) : null}

          <AtelierButton
            label="Go Online"
            onPress={() => toggleOnlineStatus(true)}
            loading={isUpdatingAvailability}
            disabled={isUpdatingAvailability || !canGoOnline}
            testID="offline-go-online-btn"
          />

          {canGoOnline ? (
            <View style={styles.readyMessage}>
              <CheckCircle2 size={17} color={Colors.champagneGold} />
              <View style={styles.readyCopy}>
                <Text style={styles.readyTitle}>Ready to work again?</Text>
                <Text style={styles.readyDescription}>
                  Go online whenever you're ready. We'll let parents know you're
                  available.
                </Text>
              </View>
            </View>
          ) : null}
        </GentleEntrance>
      </ScrollView>
      )}
    </View>
  );
};

const NannyBreakIllustration: React.FC = () => (
  <View
    style={styles.illustration}
    accessible
    accessibilityLabel="Illustration of a nanny enjoying a peaceful tea break">
    <Svg width="100%" height="100%" viewBox="0 0 320 250">
      <Ellipse cx="160" cy="213" rx="114" ry="15" fill="#DCE8EF" />
      <Circle cx="160" cy="122" r="103" fill={Colors.softAqua} />
      <Path
        d="M77 198v-75a83 83 0 0 1 166 0v75z"
        fill={Colors.surface}
      />
      <Path
        d="M103 198v-74a57 57 0 0 1 114 0v74z"
        fill="#F7F8FA"
      />

      <Path
        d="M74 194h172"
        stroke={Colors.slateBlue}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.35"
      />

      <Rect x="88" y="158" width="30" height="43" rx="5" fill="#B8C9D8" />
      <Path
        d="M93 158v-14m9 14v-19m9 19v-12"
        stroke={Colors.slateBlue}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <Ellipse cx="103" cy="141" rx="17" ry="8" fill="#A9C6B9" />

      <Rect x="203" y="151" width="27" height="48" rx="3" fill="#D8C6A7" />
      <Path
        d="M216 151v-23m0 14-9-8m9 14 9-9"
        stroke={Colors.forestDeep}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <Ellipse cx="207" cy="132" rx="8" ry="4" fill="#94B2A3" />
      <Ellipse cx="225" cy="142" rx="8" ry="4" fill="#94B2A3" />
      <Ellipse cx="216" cy="121" rx="8" ry="4" fill="#A8C1B3" />

      <Rect x="143" y="151" width="39" height="39" rx="6" fill={Colors.champagneGold} />
      <Path
        d="M138 190h49"
        stroke={Colors.midnightNavy}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <Path
        d="M157 135c-4 9-8 19-9 31h30c-1-12-5-22-10-31z"
        fill={Colors.slateBlue}
      />
      <Path
        d="M148 163c-13 3-23 10-28 18m58-18c9-1 16-6 21-14"
        stroke={Colors.midnightNavy}
        strokeWidth="9"
        strokeLinecap="round"
      />
      <Path
        d="M144 166c-8 8-14 17-17 27m45-27c4 11 13 19 24 24"
        stroke={Colors.midnightNavy}
        strokeWidth="9"
        strokeLinecap="round"
      />
      <Circle cx="160" cy="111" r="20" fill="#DFAE8C" />
      <Path
        d="M140 112c-3-18 7-30 21-30 14 0 21 11 18 27-4-7-10-11-18-12-4 8-11 13-21 15z"
        fill={Colors.midnightNavy}
      />
      <Path
        d="M177 145c9-3 15-10 18-18"
        stroke="#DFAE8C"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <Rect x="190" y="119" width="17" height="16" rx="3" fill="#FFFDF8" />
      <Path
        d="M207 123h4a5 5 0 0 1 0 10h-4"
        fill="none"
        stroke={Colors.champagneGold}
        strokeWidth="2"
      />
      <Path
        d="M195 115c-3-4 3-5 0-9m7 9c-3-4 3-5 0-9"
        stroke={Colors.slateBlue}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.75"
      />

      <Circle cx="78" cy="87" r="3" fill={Colors.champagneGold} />
      <Circle cx="247" cy="105" r="3" fill={Colors.champagneGold} />
      <Path
        d="M252 70v12m-6-6h12"
        stroke={Colors.champagneGold}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  </View>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    minHeight: 66,
    paddingHorizontal: Spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  brandLogoImage: {
    width: 38,
    height: 38,
    borderRadius: 10,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.midnightNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    color: Colors.champagneGold,
  },
  brandName: {
    fontFamily: FontFamilies.serif,
    fontSize: 18,
    color: Colors.midnightNavy,
    lineHeight: 21,
  },
  brandSubtitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 9,
    letterSpacing: 1.2,
    color: Colors.slateBlue,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: Colors.softAqua,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    ...Typography.captionStrong,
    color: Colors.midnightNavy,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    alignItems: 'center',
    gap: Spacing.md,
  },
  illustration: {
    width: '100%',
    height: 224,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageBlock: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softAqua,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.slateBlue,
  },
  statusText: {
    ...Typography.label,
    color: Colors.slateBlue,
    letterSpacing: 1.2,
  },
  title: {
    fontFamily: FontFamilies.serif,
    fontSize: 30,
    lineHeight: 36,
    color: Colors.midnightNavy,
    textAlign: 'center',
  },
  description: {
    ...Typography.body,
    color: Colors.inkSecondary,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 360,
  },
  errorCard: {
    width: '100%',
    backgroundColor: Colors.dangerBg,
    borderColor: Colors.dangerBorder,
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  errorText: {
    ...Typography.body,
    color: Colors.dangerText,
  },
  restrictionNotice: {
    width: '100%',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  restrictionText: {
    ...Typography.body,
    color: Colors.inkSecondary,
    textAlign: 'center',
  },
  readyMessage: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surface,
    ...Shadows.soft,
  },
  readyCopy: {
    flex: 1,
    gap: 3,
  },
  readyTitle: {
    ...Typography.bodyStrong,
    color: Colors.midnightNavy,
  },
  readyDescription: {
    ...Typography.caption,
    color: Colors.inkSecondary,
    lineHeight: 19,
  },
  offlineReasonCard: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: 6,
    ...Shadows.soft,
  },
  offlineReasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  offlineReasonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softAqua,
  },
  offlineReasonBadgeText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  offlineReasonTime: {
    ...Typography.caption,
    color: Colors.inkMuted,
  },
  offlineReasonTitle: {
    ...Typography.bodyStrong,
    color: Colors.midnightNavy,
  },
  offlineReasonNote: {
    ...Typography.caption,
    color: Colors.inkSecondary,
    lineHeight: 18,
  },
});
