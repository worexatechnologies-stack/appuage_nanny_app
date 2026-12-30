import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Bell,
  Calendar,
  ChevronRight,
  Clock,
  Globe,
  Inbox,
  Info,
  Lock,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  Star,
  UserCheck,
  Wallet,
} from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';
import {
  AnimatedOnlineToggle,
  AtelierButton,
  BottomSheetModal,
  ConnectivityBanner,
  DemoMicroBadge,
  GentleEntrance,
  HairlineDivider,
  StatusBadge,
} from '../../components/ui';
import { LiveLocationCard } from '../../components/session/LiveLocationCard';
import { MainTabRoute, usePartner } from '../../context/PartnerContext';
import { resolveAuthorizedImageSource } from '../../services/api/kycUploadService';
import {
  countVerificationItemsReady,
  formatApproximateZone,
  formatPaiseToINR,
  getRemainingTimeLabel,
  getTimeGreeting,
} from '../../utils/formatting';
import { CustomerEnquiry } from '../../types/domain';
import { OfflineHomeScreen } from './OfflineHomeScreen';
import { OfflineReasonModal } from '../../components/availability/OfflineReasonModal';
import { buildHomeTimeline } from '../../data/frontendPreviewData';
import { isDevelopmentPreviewAvailable } from '../../config/developmentPreview';
import { canAccessApprovedHome } from '../../utils/navigationGuards';

interface HomeScreenProps {
  onNavigateTab: (tab: MainTabRoute) => void;
}

const formatDurationHMS = (totalSeconds: number) => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map(v => String(v).padStart(2, '0')).join(':');
};

const parseBookedHours = (durationLabel?: string): number => {
  if (!durationLabel) return 2;
  const match = durationLabel.match(/(\d+(?:\.\d+)?)\s*hrs?/i);
  return match ? Number(match[1]) : 2;
};

const OngoingSessionTimer: React.FC<{
  checkedInAt?: string;
  durationHours?: number;
  partnerPayout: number;
}> = ({ checkedInAt, durationHours, partnerPayout }) => {
  const [now, setNow] = useState(() => Date.now());
  const bookedHours = durationHours && durationHours > 0 ? durationHours : 2;
  const startMs = React.useMemo(() => {
    if (checkedInAt) {
      const parsed = Date.parse(checkedInAt);
      if (!Number.isNaN(parsed)) {
        return parsed;
      }
    }
    return Date.now();
  }, [checkedInAt]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const elapsedSeconds = Math.max(0, Math.floor((now - startMs) / 1000));
  const bookedSeconds = Math.round(bookedHours * 3600);
  const isOvertime = elapsedSeconds > bookedSeconds;
  const remainingSeconds = Math.max(0, bookedSeconds - elapsedSeconds);
  const overtimeSeconds = Math.max(0, elapsedSeconds - bookedSeconds);
  const hourlyRate = bookedHours > 0 ? partnerPayout / bookedHours : 0;
  const extraAmount = isOvertime
    ? Math.max(1, Math.ceil((overtimeSeconds / 3600) * hourlyRate))
    : 0;

  return (
    <View
      style={[
        styles.timerBox,
        isOvertime ? styles.timerBoxOvertime : styles.timerBoxNormal,
      ]}>
      <View style={styles.timerRow}>
        <Text style={Typography.caption}>
          {isOvertime
            ? `Booked for ${bookedHours} ${bookedHours === 1 ? 'hr' : 'hrs'}`
            : 'Time remaining'}
        </Text>
        <Text
          style={[
            styles.timerValue,
            { color: isOvertime ? Colors.dangerText : Colors.midnightNavy },
          ]}>
          {isOvertime
            ? `+${formatDurationHMS(overtimeSeconds)} Overtime`
            : `${formatDurationHMS(remainingSeconds)} left`}
        </Text>
      </View>
      {isOvertime ? (
        <Text style={[Typography.captionStrong, { color: Colors.dangerText }]}>
          Estimated overtime pay: ₹{extraAmount}
        </Text>
      ) : null}
    </View>
  );
};

export const OnlineHomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateTab,
}) => {
  const insets = useSafeAreaInsets();
  const [confirmOtpModalOpen, setConfirmOtpModalOpen] = useState(false);
  const [confirmOtpInput, setConfirmOtpInput] = useState('');
  const [confirmOtpError, setConfirmOtpError] = useState<string | null>(null);
  const [travelModalOpen, setTravelModalOpen] = useState(false);
  const [travelArrived, setTravelArrived] = useState(false);
  const [travelBookingId, setTravelBookingId] = useState<string | null>(null);
  const [travelLocality, setTravelLocality] = useState('');
  const [checkInOtp2, setCheckInOtp2] = useState('');
  const [checkInOtp2Error, setCheckInOtp2Error] = useState<string | null>(null);
  const [checkInBusy, setCheckInBusy] = useState(false);
  const {
    session,
    profile,
    homeState,
    isEligibleForEnquiries,
    enquiries,
    managedBookings,
    performanceMetrics,
    notifications,
    connectionState,
    isLoadingWorkspace,
    isUpdatingAvailability,
    availabilityError,
    inFlightEnquiryIds,
    refreshWorkspace,
    toggleOnlineStatus,
    confirmGoOffline,
    acceptBookingRequest,
    openActiveSession,
    startBookingWork,
    sessionRoom,
    sessionLocationUpdatedAt,
    rejectBookingRequest,
    openProfileWizard,
    openVerificationCentre,
    openNotificationsCentre,
    openSubscriptionModal,
    openAvailabilityModal,
    openReviewsModal,
    needsPostApprovalRelogin,
    sessionUpgradeState,
    sessionUpgradeError,
    signOut,
    payments,
    developmentPreviewEnabled,
  } = usePartner();

  const isVerifiedStatus = canAccessApprovedHome(
    profile,
    developmentPreviewEnabled,
    isDevelopmentPreviewAvailable,
  );
  const isActivatingApprovedAccount = Boolean(
    isVerifiedStatus &&
      session?.isOnboardingToken &&
      sessionUpgradeState !== 'relogin_required' &&
      sessionUpgradeState !== 'not_approved',
  );

  const [detailRequest, setDetailRequest] = useState<CustomerEnquiry | null>(
    null,
  );
  const [offlineReasonOpen, setOfflineReasonOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [profile?.photoUri, profile?.updatedAt]);

  const unreadCount = notifications.filter(n => !n.isRead).length;
  const newRequests = enquiries.filter(e => e.status === 'NEW');
  const upcomingBookings = managedBookings.filter(b => b.status === 'UPCOMING');
  const ongoingBookings = managedBookings.filter(b => b.status === 'ONGOING');
  const completedBookings = managedBookings.filter(
    b => b.status === 'COMPLETED',
  );
  const nextBooking = upcomingBookings[0] || ongoingBookings[0] || null;
  const myDayTimeline = useMemo(
    () =>
      profile
        ? buildHomeTimeline(profile.workingHours, [
            ...ongoingBookings,
            ...upcomingBookings,
            ...completedBookings,
          ])
        : [],
    [profile, ongoingBookings, upcomingBookings, completedBookings],
  );
  const isBackendOnline = Boolean(profile?.isOnline);
  const isOnline = Boolean(
    developmentPreviewEnabled
      ? isBackendOnline
      : isBackendOnline && isEligibleForEnquiries,
  );
  const isEligibleOffline = isEligibleForEnquiries && !isOnline;

  const firstName = profile?.fullName?.trim().split(/\s+/)[0] || 'Partner';
  const verifReady = profile
    ? countVerificationItemsReady(profile.verification)
    : { readyCount: 0, total: 5 };

  const getAvailabilityExplanation = (): string => {
    if (isOnline) {
      return "You're available for work.";
    }
    if (isBackendOnline) {
      return 'Availability is on, but new requests are paused until your account is eligible.';
    }
    if (isEligibleOffline) {
      return "You're currently not visible to parents. Come back online when you're ready to receive bookings.";
    }
    switch (homeState) {
      case 'PROFILE_INCOMPLETE':
        return 'Complete your profile, service areas, and verification to start receiving requests.';
      case 'VERIFICATION_PENDING':
        return 'Appuge is reviewing your profile. Availability opens once verification is approved.';
      case 'ADDITIONAL_INFO_REQUIRED':
        return 'Update the requested verification details so Appuge can approve your profile.';
      case 'APPROVED_SUB_INACTIVE':
        return 'Activate your ₹29/month Partner Membership to turn on availability.';
      case 'APPROVED_SUB_ACTIVE_OFFLINE':
        return "You're currently not visible to parents. Come back online when you're ready to receive bookings.";
      case 'APPROVED_SUB_ACTIVE_ONLINE':
        return "You're available for work and visible to parents.";
    }
  };

  useEffect(() => {
    if (!isOnline && detailRequest?.status === 'NEW') {
      setDetailRequest(null);
    }
  }, [detailRequest, isOnline]);

  const handleLockedToggleTap = () => {
    if (homeState === 'PROFILE_INCOMPLETE') {
      openProfileWizard();
      return;
    }
    if (
      homeState === 'VERIFICATION_PENDING' ||
      homeState === 'ADDITIONAL_INFO_REQUIRED'
    ) {
      openVerificationCentre();
      return;
    }
    if (homeState === 'APPROVED_SUB_INACTIVE') {
      openSubscriptionModal();
    }
  };

  const renderImportantUpdates = () => {
    const alerts: {
      id: string;
      title: string;
      body: string;
      onPress: () => void;
    }[] = [];

    if (
      profile?.verification.overallState === 'SUBMITTED' ||
      profile?.verification.overallState === 'ADDITIONAL_INFO_REQUIRED'
    ) {
      alerts.push({
        id: 'verif-alert',
        title: profile.verification.statusHeadline,
        body: profile.verification.statusMessage,
        onPress: openVerificationCentre,
      });
    }
    if (
      profile?.verification.overallState === 'APPROVED' &&
      profile?.subscription.status !== 'ACTIVE'
    ) {
      alerts.push({
        id: 'sub-alert',
        title: 'Partner Membership Required',
        body: 'Activate ₹29/month membership to receive new booking requests.',
        onPress: openSubscriptionModal,
      });
    }

    const unreadNotifs = notifications.filter(n => !n.isRead).slice(0, 2);
    for (const n of unreadNotifs) {
      alerts.push({
        id: n.id,
        title: n.title,
        body: n.body,
        onPress: openNotificationsCentre,
      });
    }

    if (alerts.length === 0) {
      return null;
    }

    return (
      <View style={styles.sectionBlock}>
        <Text style={Typography.label}>IMPORTANT UPDATES</Text>
        <View style={styles.updatesCard}>
          {alerts.slice(0, 3).map((alert, idx, arr) => (
            <React.Fragment key={alert.id}>
              <TouchableOpacity
                style={styles.updateRow}
                onPress={alert.onPress}
                accessibilityRole="button">
                <Info size={16} color={Colors.midnightNavy} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={Typography.bodyStrong} numberOfLines={1}>
                    {alert.title}
                  </Text>
                  <Text style={Typography.caption} numberOfLines={2}>
                    {alert.body}
                  </Text>
                </View>
                <ChevronRight size={16} color={Colors.inkSubtle} />
              </TouchableOpacity>
              {idx < arr.length - 1 ? <HairlineDivider /> : null}
            </React.Fragment>
          ))}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingWorkspace}
            onRefresh={refreshWorkspace}
            tintColor={Colors.midnightNavy}
          />
        }>
        <ConnectivityBanner
          connectionState={connectionState}
          onRetry={refreshWorkspace}
        />

        {/* A. HEADER */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerProfileBtn}
            onPress={() => onNavigateTab('Profile')}
            accessibilityRole="button"
            accessibilityLabel="Open profile">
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
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>
                  {(profile?.fullName || 'AP')
                    .split(/\s+/)
                    .map(w => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={Typography.caption}>
                {getTimeGreeting()},
              </Text>
              <View style={styles.nameRow}>
                <Text style={styles.nameHeading} numberOfLines={1}>
                  {firstName}
                </Text>
                {profile?.verification.overallState === 'APPROVED' ||
                developmentPreviewEnabled ? (
                  <StatusBadge
                    compact
                    tone="verified"
                    icon="shield"
                    label={
                      developmentPreviewEnabled
                        ? 'Development Preview'
                        : 'Verified'
                    }
                  />
                ) : (
                  <StatusBadge
                    compact
                    tone="gold"
                    icon="clock"
                    label="Pending"
                  />
                )}
                <DemoMicroBadge visible={session?.mode === 'DEMO'} />
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.bellBtn}
            onPress={openNotificationsCentre}
            accessibilityRole="button"
            accessibilityLabel={
              unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : 'Notifications'
            }>
            <Bell size={20} color={Colors.midnightNavy} />
            {unreadCount > 0 ? <View style={styles.bellDot} /> : null}
          </TouchableOpacity>
        </View>

        <GentleEntrance style={styles.mainStack}>
          {isActivatingApprovedAccount ? (
            <View
              style={{
                backgroundColor: Colors.ivoryWarm,
                borderRadius: Radii.lg,
                padding: Spacing.md,
                borderWidth: 1,
                borderColor: Colors.border,
                marginBottom: Spacing.sm,
                gap: 4,
              }}
              testID="home-activating-approved-banner">
              <Text style={Typography.bodyStrong}>
                Activating approved account…
              </Text>
              <Text style={Typography.caption}>
                Syncing your verified partner session so pricing and booking features unlock automatically.
              </Text>
            </View>
          ) : needsPostApprovalRelogin ? (
            <TouchableOpacity
              style={{
                backgroundColor: Colors.sagePale,
                borderRadius: Radii.lg,
                padding: Spacing.md,
                borderWidth: 1,
                borderColor: Colors.forestDeep,
                marginBottom: Spacing.sm,
                gap: 4,
              }}
              onPress={() => {
                void signOut();
              }}
              accessibilityRole="button"
              testID="home-relogin-approved-banner">
              <Text style={Typography.bodyStrong}>
                Profile Approved — Sign In to Complete Activation
              </Text>
              <Text style={Typography.caption}>
                {sessionUpgradeError ||
                  'Tap here to sign in again so pricing and booking features unlock.'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* B. AVAILABILITY CONTROL */}
          <View style={styles.availabilityWrap}>
            <AnimatedOnlineToggle
              isOnline={isBackendOnline}
              isLocked={!isEligibleForEnquiries && !isBackendOnline}
              isUpdating={isUpdatingAvailability}
              subtitle={getAvailabilityExplanation()}
              onToggle={nextVal => {
                if (nextVal && !isEligibleForEnquiries) {
                  handleLockedToggleTap();
                  return;
                }
                if (!nextVal) {
                  setOfflineReasonOpen(true);
                  return;
                }
                toggleOnlineStatus(nextVal);
              }}
              testID="home-online-switch"
            />
            <View style={styles.availabilityFooter}>
              <View style={styles.availabilityStateRow}>
                <View
                  style={[
                    styles.availabilityStateDot,
                    isOnline && styles.availabilityStateDotOnline,
                  ]}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.availabilityStateLabel,
                    isOnline && styles.availabilityStateLabelOnline,
                  ]}>
                  {isOnline
                    ? 'VISIBLE TO PARENTS'
                    : isBackendOnline
                      ? 'REQUESTS PAUSED'
                      : isEligibleOffline
                        ? 'HIDDEN FROM PARENTS'
                        : 'NOT AVAILABLE'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.availabilityLinkBtn}
                onPress={openAvailabilityModal}
                activeOpacity={0.78}
                accessibilityRole="button"
                testID="home-schedule-areas-btn">
                <Text
                  numberOfLines={1}
                  style={[
                    styles.availabilityLink,
                    isOnline && styles.availabilityLinkOnline,
                  ]}>
                  Schedule & Areas
                </Text>
                <ChevronRight
                  size={14}
                  color={isOnline ? Colors.success : Colors.forestDeep}
                />
              </TouchableOpacity>
            </View>
          </View>

          {availabilityError ? (
            <View style={styles.availabilityErrorCard}>
              <Text style={styles.availabilityErrorText}>
                {availabilityError.message}
              </Text>
              {availabilityError.retryable ? (
                <AtelierButton
                  label="Retry"
                  variant="secondary"
                  onPress={() =>
                    toggleOnlineStatus(availabilityError.desiredOnline)
                  }
                  loading={isUpdatingAvailability}
                  testID="home-availability-retry-btn"
                />
              ) : null}
            </View>
          ) : null}

          {/* FIRST-TIME / VERIFICATION GATED STATES */}
          {homeState === 'PROFILE_INCOMPLETE' && (
            <View style={styles.navyHeroCard}>
              <View style={styles.badgePillLight}>
                <CheckCircle2 size={13} color={Colors.champagneGold} />
                <Text style={styles.badgePillLightText}>
                  NEW NANNY SETUP · {performanceMetrics.profileCompletionPercent}%
                </Text>
              </View>
              <Text style={styles.navyHeroTitle}>
                Complete your profile & service areas
              </Text>
              <Text style={styles.navyHeroSub}>
                Finish your profile, preferred areas, and 5 verification items to start receiving family booking requests.
              </Text>
              <AtelierButton
                label="Complete Profile Setup"
                onPress={openProfileWizard}
                variant="secondary"
                testID="home-complete-profile-btn"
              />
            </View>
          )}

          {(homeState === 'VERIFICATION_PENDING' ||
            homeState === 'ADDITIONAL_INFO_REQUIRED') && (
            <View style={styles.navyHeroCard}>
              <StatusBadge
                tone={
                  homeState === 'ADDITIONAL_INFO_REQUIRED' ? 'danger' : 'gold'
                }
                icon={
                  homeState === 'ADDITIONAL_INFO_REQUIRED' ? 'alert' : 'clock'
                }
                label={
                  homeState === 'ADDITIONAL_INFO_REQUIRED'
                    ? 'Action Required'
                    : 'Pending Review'
                }
              />
              <Text style={styles.navyHeroTitle}>
                {homeState === 'ADDITIONAL_INFO_REQUIRED'
                  ? profile?.verification.statusHeadline
                  : 'Documents submitted for review'}
              </Text>
              <Text style={styles.navyHeroSub}>
                {homeState === 'ADDITIONAL_INFO_REQUIRED'
                  ? profile?.verification.actionRequiredReason ||
                    'Please review and re-upload the requested verification items.'
                  : 'Our verification team is reviewing your profile and documents. You will be notified once approved.'}
              </Text>
              {homeState === 'ADDITIONAL_INFO_REQUIRED' ? (
                <AtelierButton
                  label="Update Profile & Documents"
                  onPress={() => onNavigateTab('Profile')}
                  variant="secondary"
                  testID="home-open-verification-btn"
                />
              ) : null}
            </View>
          )}

          {homeState === 'APPROVED_SUB_INACTIVE' && (
            <View style={styles.navyHeroCard}>
              <StatusBadge
                tone="verified"
                icon="shield"
                label="Verification Approved"
              />
              <Text style={styles.navyHeroTitle}>
                Activate your Partner Membership
              </Text>
              <Text style={styles.navyHeroSub}>
                Your profile is verified. Activate the ₹29/month plan to receive matching customer booking requests.
              </Text>
              <AtelierButton
                label="Activate Membership · ₹29"
                onPress={openSubscriptionModal}
                variant="secondary"
                testID="home-activate-sub-btn"
              />
            </View>
          )}

          {/* QUICK ACTIONS */}
          <View style={styles.quickActionsRow}>
            <TouchableOpacity
              style={styles.quickActionPill}
              onPress={() => onNavigateTab('Requests')}
              activeOpacity={0.82}
              accessibilityRole="button">
              <View style={styles.quickActionIconWrap}>
                <Inbox size={17} color={Colors.forestDeep} />
              </View>
              <Text numberOfLines={1} style={styles.quickActionText}>
                Requests
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickActionPill}
              onPress={openAvailabilityModal}
              activeOpacity={0.82}
              accessibilityRole="button">
              <View style={styles.quickActionIconWrap}>
                <Clock size={17} color={Colors.forestDeep} />
              </View>
              <Text numberOfLines={1} style={styles.quickActionText}>
                Schedule
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickActionPill}
              onPress={() => onNavigateTab('Payments')}
              activeOpacity={0.82}
              accessibilityRole="button">
              <View style={styles.quickActionIconWrap}>
                <Wallet size={17} color={Colors.forestDeep} />
              </View>
              <Text numberOfLines={1} style={styles.quickActionText}>
                Wallet
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickActionPill}
              onPress={() => onNavigateTab('Profile')}
              activeOpacity={0.82}
              accessibilityRole="button">
              <View style={styles.quickActionIconWrap}>
                <UserCheck size={17} color={Colors.forestDeep} />
              </View>
              <Text numberOfLines={1} style={styles.quickActionText}>
                Profile
              </Text>
            </TouchableOpacity>
          </View>

          {/* C. TODAY'S OVERVIEW */}
          <View style={styles.sectionBlock}>
            <Text style={Typography.label}>TODAY'S OVERVIEW</Text>
            <View style={styles.overviewStrip}>
              <TouchableOpacity
                style={styles.overviewCell}
                onPress={() => onNavigateTab('MyBookings')}
                testID="overview-upcoming">
                <Text style={styles.overviewNum}>
                  {upcomingBookings.length}
                </Text>
                <Text style={styles.overviewLabel}>Upcoming</Text>
              </TouchableOpacity>
              <View style={styles.overviewDivider} />
              <TouchableOpacity
                style={styles.overviewCell}
                onPress={() => onNavigateTab('MyBookings')}
                testID="overview-ongoing">
                <Text style={styles.overviewNum}>{ongoingBookings.length}</Text>
                <Text style={styles.overviewLabel}>Ongoing</Text>
              </TouchableOpacity>
              <View style={styles.overviewDivider} />
              <TouchableOpacity
                style={styles.overviewCell}
                onPress={() => onNavigateTab('MyBookings')}
                testID="overview-completed">
                <Text style={styles.overviewNum}>
                  {completedBookings.length}
                </Text>
                <Text style={styles.overviewLabel}>Completed</Text>
              </TouchableOpacity>
            </View>
          </View>

          {nextBooking ? (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={Typography.sectionTitle}>Next booking</Text>
                <StatusBadge
                  compact
                  tone="active"
                  icon="clock"
                  label="Confirmed"
                />
              </View>
              <TouchableOpacity
                style={styles.nextBookingCard}
                onPress={() => openActiveSession(nextBooking.id)}
                activeOpacity={0.86}
                accessibilityRole="button"
                testID={`home-next-booking-${nextBooking.id}`}>
                <View style={styles.nextBookingTop}>
                  <View style={styles.nextBookingIcon}>
                    <Calendar size={18} color={Colors.inkInverse} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={Typography.label}>
                      {nextBooking.dateLabel}
                    </Text>
                    <Text style={styles.nextBookingTitle}>
                      {nextBooking.serviceType}
                    </Text>
                  </View>
                </View>
                <View style={styles.metaRow}>
                  <Clock size={14} color={Colors.slateBlue} />
                  <Text style={Typography.caption}>
                    {nextBooking.timeLabel} · {nextBooking.durationLabel}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <MapPin size={14} color={Colors.slateBlue} />
                  <Text style={Typography.caption}>
                    {nextBooking.serviceArea}
                  </Text>
                </View>
                <View style={styles.nextBookingFooter}>
                  <Text style={Typography.bodyStrong}>
                    {nextBooking.customerFirstName}
                  </Text>
                  <Text style={styles.sectionLink}>Prepare & view</Text>
                </View>
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={Typography.sectionTitle}>Today's Schedule</Text>
              <Text style={Typography.caption}>Working hours & bookings</Text>
            </View>
            {myDayTimeline.length > 0 ? (
              <View style={styles.timelineCard}>
                {myDayTimeline.map((item, index) => {
                  const timeParts = item.time.split(/\s*[–-]\s*/);
                  const startTime = timeParts[0] || item.time;
                  const endTime = timeParts[1] || null;
                  const isCurrent = item.state === 'current';
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.timelineRow,
                        isCurrent && styles.timelineRowCurrent,
                      ]}>
                      <View style={styles.timelineTimeColumn}>
                        <Text
                          style={[
                            styles.timelineTime,
                            isCurrent && { color: Colors.forestDeep },
                          ]}
                          numberOfLines={1}>
                          {startTime}
                        </Text>
                        {endTime ? (
                          <Text style={styles.timelineTimeEnd} numberOfLines={1}>
                            {endTime}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.timelineDotCol}>
                        <View
                          style={[
                            styles.timelineDot,
                            item.state === 'completed' &&
                              styles.timelineDotCompleted,
                            isCurrent && styles.timelineDotCurrent,
                          ]}>
                          {item.state === 'completed' ? (
                            <CheckCircle2 size={14} color={Colors.inkInverse} />
                          ) : item.icon === 'availability' ? (
                            <Clock size={14} color={Colors.forestDeep} />
                          ) : (
                            <Calendar size={14} color={Colors.forestDeep} />
                          )}
                        </View>
                        {index < myDayTimeline.length - 1 ? (
                          <View style={styles.timelineConnector} />
                        ) : null}
                      </View>
                      <View style={styles.timelineCopy}>
                        <Text style={Typography.bodyStrong} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={Typography.caption} numberOfLines={2}>
                          {item.subtitle}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyRequestCard}>
                <Text style={Typography.bodyStrong}>No schedule to show</Text>
                <Text style={Typography.caption}>
                  Add working hours or accept a booking to build My Day.
                </Text>
              </View>
            )}
          </View>

          {ongoingBookings.length > 0 ? (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={Typography.sectionTitle}>Active Session</Text>
                <StatusBadge
                  compact
                  tone="gold"
                  icon="clock"
                  label="Checked In · Ongoing"
                />
              </View>
              {ongoingBookings.slice(0, 1).map(booking => (
                <TouchableOpacity
                  key={booking.id}
                  style={styles.activeSessionCard}
                  onPress={() => openActiveSession(booking.id)}
                  activeOpacity={0.9}
                  testID={`home-active-session-${booking.id}`}>
                  <View style={styles.activeSessionTop}>
                    <View style={styles.bookingRefPill}>
                      <Text style={styles.bookingRefText}>
                        {booking.bookingReference}
                      </Text>
                    </View>
                    <Text style={Typography.captionStrong} numberOfLines={1}>
                      Client: {booking.customerFirstName}
                    </Text>
                  </View>

                  <View style={{ gap: 4 }}>
                    <Text style={styles.activeSessionTitle}>
                      {booking.serviceType}
                    </Text>
                    <View style={styles.metaRow}>
                      <Clock size={14} color={Colors.forest} />
                      <Text style={Typography.caption}>
                        {booking.dateLabel} · {booking.timeLabel}
                      </Text>
                    </View>
                    <View style={styles.metaRow}>
                      <MapPin size={14} color={Colors.forest} />
                      <Text style={Typography.caption} numberOfLines={1}>
                        {booking.serviceArea}
                      </Text>
                    </View>
                  </View>

                  <OngoingSessionTimer
                    checkedInAt={booking.attendance?.checkedInAtIso}
                    durationHours={parseBookedHours(booking.durationLabel)}
                    partnerPayout={
                      (booking.finalEarningsPaise ??
                        booking.proposedEarningsPaise ??
                        0) / 100
                    }
                  />
                  <LiveLocationCard
                    compact
                    showRoomControls={false}
                    sessionRoom={sessionRoom}
                    lastUpdatedAt={sessionLocationUpdatedAt}
                    onPressMap={() => openActiveSession(booking.id)}
                  />
                  <AtelierButton
                    label="View Live Location"
                    variant="primary"
                    onPress={() => openActiveSession(booking.id)}
                  />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <>
              {/* D. NEW BOOKING REQUESTS */}
              {isOnline && (
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionHeader}>
                    <Text style={Typography.sectionTitle}>
                      New Booking Requests
                    </Text>
                    {newRequests.length > 0 ? (
                      <TouchableOpacity onPress={() => onNavigateTab('Requests')}>
                        <Text style={styles.sectionLink}>See all</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {newRequests.length === 0 ? (
                <View style={styles.emptyRequestCard}>
                  <CheckCircle2 size={22} color={Colors.slateBlue} />
                  <Text style={Typography.bodyStrong}>
                    You're all set! We'll notify you when a suitable booking comes in.
                  </Text>
                  <Text style={Typography.caption}>
                    Make sure your service areas and preferred working hours are up to date.
                  </Text>
                </View>
              ) : (
                newRequests.slice(0, 2).map(req => {
                  const busy = Boolean(inFlightEnquiryIds[req.id]);
                  return (
                    <TouchableOpacity
                      key={req.id}
                      style={styles.requestCard}
                      onPress={() => setDetailRequest(req)}
                      activeOpacity={0.9}
                      accessibilityRole="button"
                      testID={`home-request-card-${req.id}`}>
                      <View style={styles.requestTop}>
                        <View style={styles.agePill}>
                          <Text style={styles.agePillText}>
                            {req.childAgeGroup.split('(')[0].trim()}
                          </Text>
                        </View>
                        {req.expiresAtIso || req.expiresAtLabel ? (
                          <Text style={styles.expiryText}>
                            {getRemainingTimeLabel(
                              req.expiresAtIso,
                              req.expiresAtLabel,
                            )}
                          </Text>
                        ) : null}
                      </View>

                      <Text style={styles.requestTitle}>
                        {req.careCategory}
                      </Text>

                      {req.additionalServices && req.additionalServices.length > 0 ? (
                        <View style={styles.additionalServicesBox}>
                          <Text style={Typography.label}>
                            ADDITIONAL SERVICES REQUESTED
                          </Text>
                          {req.additionalServices.map(svc => (
                            <View key={svc.type} style={styles.additionalServiceRow}>
                              <Text style={Typography.captionStrong}>
                                • {svc.label}
                                {svc.nannyEarningsPaise
                                  ? ` (+₹${Math.round(svc.nannyEarningsPaise / 100)})`
                                  : ''}
                              </Text>
                              {svc.tasks && svc.tasks.length > 0 ? (
                                <Text style={Typography.caption}>
                                  Tasks: {svc.tasks.join(', ')}
                                </Text>
                              ) : null}
                            </View>
                          ))}
                        </View>
                      ) : null}

                      <View style={styles.requestMeta}>
                        <View style={styles.metaRow}>
                          <MapPin size={14} color={Colors.slateBlue} />
                          <Text style={Typography.body} numberOfLines={1}>
                            {formatApproximateZone(
                              req.approximateLocality,
                              req.distanceKm,
                            )}
                          </Text>
                          <Lock size={12} color={Colors.inkSubtle} />
                        </View>
                        <View style={styles.metaRow}>
                          <Clock size={14} color={Colors.slateBlue} />
                          <Text style={Typography.body}>
                            {req.dateText} · {req.timeText} ({req.durationLabel})
                          </Text>
                        </View>
                        {req.preferredLanguage ? (
                          <View style={styles.metaRow}>
                            <Globe size={14} color={Colors.slateBlue} />
                            <Text style={Typography.caption}>
                              Language: {req.preferredLanguage}
                              {req.requiredExperienceLabel
                                ? ` · ${req.requiredExperienceLabel}`
                                : ''}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.skillRow}>
                        {req.requirementTags.slice(0, 3).map(tag => (
                          <View key={tag} style={styles.skillChip}>
                            <Text style={styles.skillChipText}>{tag}</Text>
                          </View>
                        ))}
                        {req.proposedEarningsPaise ? (
                          <View style={styles.earningsChip}>
                            <Text style={styles.earningsChipText}>
                              Est. {formatPaiseToINR(req.proposedEarningsPaise)}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.requestActions}>
                        <AtelierButton
                          label="Accept Request"
                          onPress={async () => {
                            await acceptBookingRequest(req.id);
                            setTravelBookingId(req.id);
                            setTravelLocality(req.approximateLocality);
                            setConfirmOtpInput('');
                            setConfirmOtpError(null);
                            setConfirmOtpModalOpen(true);
                          }}
                          loading={busy}
                          style={styles.acceptRequestBtn}
                          textStyle={styles.acceptRequestText}
                          testID={`home-accept-${req.id}`}
                        />
                        <AtelierButton
                          label="Decline"
                          variant="secondary"
                          onPress={() => rejectBookingRequest(req.id)}
                          disabled={busy}
                          style={styles.rejectRequestBtn}
                          textStyle={styles.rejectRequestText}
                          testID={`home-reject-${req.id}`}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          )}

          {/* E. UPCOMING BOOKINGS */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={Typography.sectionTitle}>Upcoming Bookings</Text>
              <TouchableOpacity
                style={styles.sectionActionBtn}
                onPress={() => onNavigateTab('MyBookings')}
                activeOpacity={0.75}
                accessibilityRole="button">
                <Text style={styles.sectionActionBtnText}>View all</Text>
                <ChevronRight size={14} color={Colors.midnightNavy} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            {upcomingBookings.length > 0 ? (
              upcomingBookings.slice(0, 2).map(booking => (
                <TouchableOpacity
                  key={booking.id}
                  style={styles.bookingSpotlight}
                  onPress={() => openActiveSession(booking.id)}
                  activeOpacity={0.86}
                  testID={`home-upcoming-${booking.id}`}>
                  <View style={styles.bookingTop}>
                    <Text style={Typography.label}>
                      {booking.bookingReference} · {booking.customerFirstName}
                    </Text>
                    <StatusBadge
                      compact
                      tone="active"
                      icon="clock"
                      label="Confirmed"
                    />
                  </View>
                  <Text style={Typography.cardTitle}>{booking.serviceType}</Text>
                  <View style={styles.metaRow}>
                    <Calendar size={14} color={Colors.slateBlue} />
                    <Text style={Typography.caption}>
                      {booking.dateLabel} · {booking.timeLabel} (
                      {booking.durationLabel})
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <MapPin size={14} color={Colors.slateBlue} />
                    <Text style={Typography.caption}>{booking.serviceArea}</Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyRequestCard}>
                <Text style={Typography.bodyStrong}>
                  No upcoming bookings yet
                </Text>
                <Text style={Typography.caption}>
                  Accept a customer booking request to see your confirmed schedule here.
                </Text>
              </View>
            )}
          </View>

          {/* F. ONGOING BOOKINGS (shown when active) */}
          {ongoingBookings.length > 0 ? (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={Typography.sectionTitle}>Ongoing Work</Text>
                <TouchableOpacity
                  style={styles.sectionActionBtn}
                  onPress={() => onNavigateTab('MyBookings')}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  testID="home-ongoing-bookings-link">
                  <Text style={styles.sectionActionBtnText}>Open Bookings</Text>
                  <ChevronRight size={14} color={Colors.midnightNavy} strokeWidth={2.2} />
                </TouchableOpacity>
              </View>
              {ongoingBookings.slice(0, 2).map(booking => (
                <TouchableOpacity
                  key={booking.id}
                  style={styles.bookingSpotlight}
                  onPress={() => openActiveSession(booking.id)}
                  activeOpacity={0.86}
                  testID={`home-ongoing-${booking.id}`}>
                  <View style={styles.bookingTop}>
                    <Text style={Typography.label}>
                      {booking.bookingReference} · {booking.customerFirstName}
                    </Text>
                    <StatusBadge
                      compact
                      tone="gold"
                      icon="clock"
                      label="Ongoing"
                    />
                  </View>
                  <Text style={Typography.cardTitle}>{booking.serviceType}</Text>
                  <View style={styles.metaRow}>
                    <Clock size={14} color={Colors.slateBlue} />
                    <Text style={Typography.caption}>
                      {booking.dateLabel} · {booking.timeLabel}
                    </Text>
                  </View>
                  <OngoingSessionTimer
                    checkedInAt={booking.attendance?.checkedInAtIso}
                    durationHours={parseBookedHours(booking.durationLabel)}
                    partnerPayout={
                      (booking.finalEarningsPaise ??
                        booking.proposedEarningsPaise ??
                        0) / 100
                    }
                  />
                  <AtelierButton
                    label="Manage Ongoing Work"
                    variant="secondary"
                    onPress={() => onNavigateTab('MyBookings')}
                  />
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {/* G. COMPLETED BOOKINGS (shown when completed exist) */}
          {completedBookings.length > 0 ? (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={Typography.sectionTitle}>Completed Bookings</Text>
                <TouchableOpacity
                  style={styles.sectionActionBtn}
                  onPress={() => onNavigateTab('MyBookings')}
                  activeOpacity={0.75}
                  accessibilityRole="button">
                  <Text style={styles.sectionActionBtnText}>View all</Text>
                  <ChevronRight size={14} color={Colors.midnightNavy} strokeWidth={2.2} />
                </TouchableOpacity>
              </View>
              {completedBookings.slice(0, 2).map(booking => (
                <TouchableOpacity
                  key={booking.id}
                  style={styles.bookingSpotlight}
                  onPress={() => openActiveSession(booking.id)}
                  activeOpacity={0.86}
                  testID={`home-completed-${booking.id}`}>
                  <View style={styles.bookingTop}>
                    <Text style={Typography.label}>
                      {booking.bookingReference} · {booking.customerFirstName}
                    </Text>
                    <StatusBadge
                      compact
                      tone="verified"
                      icon="check"
                      label="Completed"
                    />
                  </View>
                  <Text style={Typography.cardTitle}>{booking.serviceType}</Text>
                  <Text style={Typography.caption}>
                    {booking.dateLabel} · {booking.timeLabel}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {/* G. SCHEDULE AND SERVICE AREAS */}
          <TouchableOpacity
            style={styles.schedulePreviewCard}
            onPress={openAvailabilityModal}
            accessibilityRole="button"
            testID="home-schedule-areas-preview">
            <View style={styles.sectionHeader}>
              <Text style={Typography.sectionTitle}>
                Schedule & Service Areas
              </Text>
              <ChevronRight size={18} color={Colors.slateBlue} />
            </View>
            <Text style={Typography.caption}>
              {profile?.workingHours.activeDays.length
                ? `${profile.workingHours.activeDays.join(' · ')}  ·  ${profile.workingHours.startTime}–${profile.workingHours.endTime}`
                : 'Add your working days and hours'}
            </Text>
            <Text style={Typography.body}>
              {profile?.serviceAreas.length
                ? profile.serviceAreas.join(' · ')
                : 'Add service areas to help parents find you'}
            </Text>
          </TouchableOpacity>

          {/* F. MY EARNINGS PREVIEW (MY MONEY) */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={Typography.sectionTitle}>My Money</Text>
              <TouchableOpacity
                style={styles.sectionActionBtn}
                onPress={() => onNavigateTab('Payments')}
                activeOpacity={0.75}
                accessibilityRole="button"
                testID="home-payments-link">
                <Text style={styles.sectionActionBtnText}>Open Wallet</Text>
                <ChevronRight size={14} color={Colors.midnightNavy} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            <View style={styles.moneyPreviewCard}>
              <View style={styles.moneyTopRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.moneyKicker}>AVAILABLE BALANCE</Text>
                  <Text style={styles.moneyHero}>
                    {formatPaiseToINR(
                      payments?.wallet.availableBalancePaise ?? 0,
                    )}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.withdrawMiniBtn}
                  onPress={() => onNavigateTab('Payments')}
                  accessibilityRole="button"
                  testID="home-withdraw-btn">
                  <Wallet size={15} color={Colors.midnightNavy} />
                  <Text style={styles.withdrawMiniText}>Withdraw</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.moneyDivider} />
              <View style={styles.moneySubRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.moneySubLabel}>Pending earnings</Text>
                  <Text style={styles.moneySubVal}>
                    {formatPaiseToINR(
                      payments?.wallet.pendingEarningsPaise ?? 0,
                    )}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.moneySubLabel}>Total earned</Text>
                  <Text style={styles.moneySubVal}>
                    {formatPaiseToINR(payments?.wallet.totalEarningsPaise ?? 0)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* G. PROFILE & PERFORMANCE */}
          <View style={styles.sectionBlock}>
            <Text style={Typography.label}>PROFILE & PERFORMANCE</Text>
            <View style={styles.perfCard}>
              <TouchableOpacity
                style={styles.perfCell}
                onPress={() => onNavigateTab('Profile')}>
                <UserCheck size={16} color={Colors.midnightNavy} />
                <Text style={styles.perfValue}>
                  {performanceMetrics.profileCompletionPercent}%
                </Text>
                <Text style={Typography.caption}>Profile</Text>
              </TouchableOpacity>
              <View style={styles.overviewDivider} />
              <TouchableOpacity
                style={styles.perfCell}
                onPress={openVerificationCentre}>
                <ShieldCheck size={16} color={Colors.verifiedText} />
                <Text style={styles.perfValue}>
                  {profile?.verification.overallState === 'APPROVED'
                    ? 'Approved'
                    : 'Pending'}
                </Text>
                <Text style={Typography.caption}>Verification</Text>
              </TouchableOpacity>
              <View style={styles.overviewDivider} />
              <TouchableOpacity
                style={styles.perfCell}
                onPress={openReviewsModal}
                testID="home-reviews-btn">
                <Star
                  size={16}
                  color={Colors.champagneGold}
                  fill={Colors.champagneGold}
                />
                <Text style={styles.perfValue}>
                  {performanceMetrics.averageRating
                    ? performanceMetrics.averageRating.toFixed(1)
                    : '—'}
                </Text>
                <Text style={Typography.caption}>
                  {performanceMetrics.reviewsCount} Reviews
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* H. IMPORTANT UPDATES */}
          {renderImportantUpdates() ||
            (notifications.length > 0 ? (
              <View style={styles.sectionBlock} testID="home-recent-notifications">
                <View style={styles.sectionHeader}>
                  <Text style={Typography.sectionTitle}>Recent Notifications</Text>
                  <TouchableOpacity
                    onPress={openNotificationsCentre}
                    accessibilityRole="button">
                    <Text style={styles.sectionLink}>View all</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.updatesCard}>
                  {notifications.slice(0, 2).map((notification, index, list) => (
                    <React.Fragment key={notification.id}>
                      <TouchableOpacity
                        style={styles.updateRow}
                        onPress={openNotificationsCentre}
                        accessibilityRole="button">
                        <Bell size={16} color={Colors.slateBlue} />
                        <View style={styles.notificationText}>
                          <Text style={Typography.bodyStrong} numberOfLines={1}>
                            {notification.title}
                          </Text>
                          <Text style={Typography.caption} numberOfLines={2}>
                            {notification.body}
                          </Text>
                        </View>
                        <ChevronRight size={16} color={Colors.inkSubtle} />
                      </TouchableOpacity>
                      {index < list.length - 1 ? <HairlineDivider /> : null}
                    </React.Fragment>
                  ))}
                </View>
              </View>
            ) : null)}
            </>
          )}
        </GentleEntrance>
      </ScrollView>

      <OfflineReasonModal
        visible={offlineReasonOpen}
        loading={isUpdatingAvailability}
        onCancel={() => setOfflineReasonOpen(false)}
        onConfirm={async (reason, note) => {
          await confirmGoOffline(reason, note);
          setOfflineReasonOpen(false);
        }}
      />

      {/* REQUEST DETAIL SHEET (no exact address or private phone exposed) */}
      <Modal
        visible={confirmOtpModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmOtpModalOpen(false)}>
        <KeyboardAvoidingView
          style={styles.otpBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.otpDialogCard}>
            <View style={styles.otpDialogHeader}>
              <Text style={Typography.sectionTitle}>Confirm Booking OTP</Text>
              <TouchableOpacity onPress={() => setConfirmOtpModalOpen(false)}>
                <Text style={[Typography.captionStrong, { color: Colors.inkSecondary }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.otpInfoBanner}>
              <ShieldCheck size={18} color={Colors.forestDeep} />
              <Text style={[Typography.caption, { flex: 1 }]}>
                Enter the 4-digit booking confirmation OTP sent to your registered mobile number ({profile?.phone || 'your phone'}).
              </Text>
            </View>
            <TextInput
              style={styles.otpPinInput}
              value={confirmOtpInput}
              onChangeText={val => {
                setConfirmOtpInput(val.replace(/[^0-9]/g, ''));
                if (confirmOtpError) {
                  setConfirmOtpError(null);
                }
              }}
              keyboardType="number-pad"
              maxLength={4}
              autoFocus
              placeholder="• • • •"
              placeholderTextColor={Colors.inkSubtle}
              testID="confirm-booking-otp-input"
            />
            {confirmOtpError ? (
              <Text style={[Typography.captionStrong, { color: Colors.dangerText, textAlign: 'center' }]}>
                {confirmOtpError}
              </Text>
            ) : null}
            <AtelierButton
              label="Confirm Booking"
              onPress={() => {
                if (confirmOtpInput.trim().length < 4) {
                  setConfirmOtpError('Please enter the 4-digit confirmation OTP.');
                  return;
                }
                setConfirmOtpModalOpen(false);
                setConfirmOtpInput('');
                setTravelArrived(false);
                setCheckInOtp2('');
                setCheckInOtp2Error(null);
                setTravelModalOpen(true);
              }}
              testID="confirm-booking-otp-btn"
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={travelModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTravelModalOpen(false)}>
        <KeyboardAvoidingView
          style={styles.otpBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.otpDialogCard}>
            <View style={styles.otpDialogHeader}>
              <Text style={Typography.sectionTitle}>
                {travelArrived ? 'Arrival Check-In OTP' : 'Parent Location Shared'}
              </Text>
              <TouchableOpacity onPress={() => setTravelModalOpen(false)}>
                <Text style={[Typography.captionStrong, { color: Colors.inkSecondary }]}>
                  Close
                </Text>
              </TouchableOpacity>
            </View>

            {!travelArrived ? (
              <View style={styles.otpModalBody}>
                <View style={styles.otpInfoBanner}>
                  <MapPin size={18} color={Colors.forestDeep} />
                  <Text style={[Typography.caption, { flex: 1 }]}>
                    First OTP verified. Parent address unlocked: {travelLocality || 'Booking Location'}
                  </Text>
                </View>
                <AtelierButton
                  label="Open Directions in Maps"
                  variant="secondary"
                  onPress={() => {
                    const q = encodeURIComponent(travelLocality || 'Bengaluru');
                    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`);
                  }}
                />
                <AtelierButton
                  label="I Have Arrived at Parent's Home"
                  onPress={() => setTravelArrived(true)}
                />
              </View>
            ) : (
              <View style={styles.otpModalBody}>
                <View style={styles.otpInfoBanner}>
                  <ShieldCheck size={18} color={Colors.forestDeep} />
                  <Text style={[Typography.caption, { flex: 1 }]}>
                    Ask the parent for the separate 4-digit Check-In OTP to start your session timer.
                  </Text>
                </View>
                <TextInput
                  style={styles.otpPinInput}
                  value={checkInOtp2}
                  onChangeText={val => {
                    setCheckInOtp2(val.replace(/[^0-9]/g, ''));
                    if (checkInOtp2Error) {
                      setCheckInOtp2Error(null);
                    }
                  }}
                  keyboardType="number-pad"
                  maxLength={4}
                  autoFocus
                  placeholder="• • • •"
                  placeholderTextColor={Colors.inkSubtle}
                  testID="second-checkin-otp-input"
                />
                {checkInOtp2Error ? (
                  <Text style={[Typography.captionStrong, { color: Colors.dangerText, textAlign: 'center' }]}>
                    {checkInOtp2Error}
                  </Text>
                ) : null}
                <AtelierButton
                  label="Verify Check-In OTP & Start Session"
                  loading={checkInBusy}
                  onPress={async () => {
                    if (checkInOtp2.trim().length < 4) {
                      setCheckInOtp2Error('Please enter the 4-digit Check-In OTP.');
                      return;
                    }
                    const target =
                      managedBookings.find(
                        b => b.id === travelBookingId || b.enquiryId === travelBookingId,
                      ) || managedBookings.find(b => b.status === 'UPCOMING');
                    if (!target) {
                      setTravelModalOpen(false);
                      return;
                    }
                    setCheckInBusy(true);
                    try {
                      const ok = await startBookingWork(target.id);
                      if (ok) {
                        setTravelModalOpen(false);
                        openActiveSession(target.id);
                      }
                    } finally {
                      setCheckInBusy(false);
                    }
                  }}
                  testID="verify-second-checkin-otp-btn"
                />
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <BottomSheetModal
        visible={Boolean(detailRequest)}
        onClose={() => setDetailRequest(null)}
        title="Booking Request Details">
        {detailRequest ? (
          <View style={{ gap: Spacing.md }}>
            <Text style={Typography.sectionTitle}>
              {detailRequest.careCategory}
            </Text>
            <Text style={Typography.body}>{detailRequest.shortSummary}</Text>

            <View style={styles.detailBox}>
              <Text style={Typography.bodyStrong}>
                Date & Time: {detailRequest.dateText} · {detailRequest.timeText}
              </Text>
              <Text style={Typography.caption}>
                Duration: {detailRequest.durationLabel}
              </Text>
              <Text style={Typography.caption}>
                Area:{' '}
                {formatApproximateZone(
                  detailRequest.approximateLocality,
                  detailRequest.distanceKm,
                )}
              </Text>
              {detailRequest.requiredExperienceLabel ? (
                <Text style={Typography.caption}>
                  Experience: {detailRequest.requiredExperienceLabel}
                </Text>
              ) : null}
              {detailRequest.preferredLanguage ? (
                <Text style={Typography.caption}>
                  Preferred language: {detailRequest.preferredLanguage}
                </Text>
              ) : null}
              {detailRequest.proposedEarningsPaise ? (
                <Text style={Typography.bodyStrong}>
                  Proposed earnings:{' '}
                  {formatPaiseToINR(detailRequest.proposedEarningsPaise)}
                </Text>
              ) : null}
            </View>

            <View style={styles.detailBox}>
              <Text style={Typography.label}>SPECIAL CARE REQUIREMENTS</Text>
              {detailRequest.customerPreferences.map(pref => (
                <Text key={pref} style={Typography.caption}>
                  • {pref}
                </Text>
              ))}
              {detailRequest.notes ? (
                <Text style={Typography.caption}>{detailRequest.notes}</Text>
              ) : null}
            </View>

            <View style={styles.privacyBanner}>
              <AlertCircle size={15} color={Colors.slateBlue} />
              <Text style={[Typography.caption, { flex: 1 }]}>
                Exact street address and family contact details remain hidden until the booking is confirmed.
              </Text>
            </View>

            <View style={styles.requestActions}>
              <AtelierButton
                label="ACCEPT REQUEST"
                onPress={async () => {
                  const id = detailRequest.id;
                  setDetailRequest(null);
                  await acceptBookingRequest(id);
                }}
                style={styles.acceptRequestBtn}
                textStyle={styles.acceptRequestText}
              />
              <AtelierButton
                label="REJECT"
                variant="ghost"
                onPress={async () => {
                  const id = detailRequest.id;
                  setDetailRequest(null);
                  await rejectBookingRequest(id);
                }}
                style={styles.rejectRequestBtn}
                textStyle={styles.rejectRequestText}
              />
            </View>
          </View>
        ) : null}
      </BottomSheetModal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  headerProfileBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.midnightNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.inkInverse,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  nameHeading: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    color: Colors.midnightNavy,
    flexShrink: 1,
  },
  bellBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.soft,
  },
  bellDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.terracotta,
  },
  mainStack: {
    gap: Spacing.base,
  },
  availabilityWrap: {
    gap: 8,
  },
  availabilityErrorCard: {
    backgroundColor: Colors.dangerBg,
    borderColor: Colors.dangerBorder,
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  availabilityErrorText: {
    ...Typography.body,
    color: Colors.dangerText,
  },
  availabilityFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  availabilityStateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  availabilityStateDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.inkMuted,
  },
  availabilityStateDotOnline: {
    backgroundColor: Colors.success,
  },
  availabilityStateLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: Colors.inkSecondary,
  },
  availabilityStateLabelOnline: {
    color: Colors.success,
  },
  availabilityLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softAqua,
  },
  availabilityLink: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  availabilityLinkOnline: {
    color: Colors.success,
  },
  navyHeroCard: {
    backgroundColor: Colors.midnightNavy,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  badgePillLight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgePillLightText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    fontWeight: '700',
    color: Colors.champagneGold,
  },
  navyHeroTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    color: Colors.inkInverse,
  },
  navyHeroSub: {
    ...Typography.body,
    color: Colors.sageLight,
    marginBottom: 4,
  },
  sectionBlock: {
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLink: {
    ...Typography.captionStrong,
    color: Colors.midnightNavy,
  },
  nextBookingCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  nextBookingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  nextBookingIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBookingTitle: {
    ...Typography.cardTitle,
    color: Colors.forestDeep,
  },
  nextBookingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  timelineCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: 2,
  },
  timelineRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: Radii.md,
  },
  timelineRowCurrent: {
    backgroundColor: Colors.sageTint,
  },
  timelineTimeColumn: {
    width: 68,
    paddingTop: 2,
    gap: 1,
  },
  timelineTime: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkSecondary,
  },
  timelineTimeEnd: {
    fontFamily: FontFamilies.sans,
    fontSize: 11,
    color: Colors.inkMuted,
  },
  timelineDotCol: {
    width: 40,
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  timelineConnector: {
    flex: 1,
    width: 1.5,
    marginTop: 4,
    marginBottom: -10,
    backgroundColor: Colors.border,
  },
  timelineDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.ivoryWarm,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineDotCompleted: {
    backgroundColor: Colors.forest,
    borderColor: Colors.forest,
  },
  timelineDotCurrent: {
    backgroundColor: Colors.softAqua,
    borderColor: Colors.forestDeep,
  },
  timelineCopy: {
    flex: 1,
    gap: 2,
    paddingTop: 1,
  },
  activeSessionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopWidth: 4,
    borderTopColor: Colors.forest,
    padding: Spacing.base,
    gap: Spacing.md,
    ...Shadows.card,
  },
  activeSessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  bookingRefPill: {
    backgroundColor: Colors.softAqua,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  bookingRefText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: Colors.forestDeep,
  },
  activeSessionTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    lineHeight: 26,
    color: Colors.inkPrimary,
  },
  timerBox: {
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderWidth: 1,
    gap: 6,
  },
  timerBoxNormal: {
    backgroundColor: Colors.softAqua,
    borderColor: Colors.coolSilver,
  },
  timerBoxOvertime: {
    backgroundColor: Colors.dangerBg,
    borderColor: Colors.dangerText,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerValue: {
    ...Typography.captionStrong,
    fontVariant: ['tabular-nums'],
  },
  liveLocationPreview: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    gap: 2,
  },
  liveLocationTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  otpBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.55)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  otpDialogCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  otpDialogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  otpModalBody: {
    gap: Spacing.md,
  },
  otpInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.softAqua,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
  },
  additionalServicesBox: {
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: 4,
    marginTop: 4,
  },
  additionalServiceRow: {
    gap: 2,
  },
  otpPinInput: {
    backgroundColor: Colors.softAqua,
    borderWidth: 1.5,
    borderColor: Colors.forestDeep,
    borderRadius: Radii.xl,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 14,
    textAlign: 'center',
    color: Colors.midnightNavy,
  },
  sectionActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surface,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sectionActionBtnText: {
    ...Typography.captionStrong,
    color: Colors.midnightNavy,
    fontSize: 12,
  },
  overviewStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    paddingVertical: Spacing.base,
  },
  overviewCell: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
    minHeight: 58,
    justifyContent: 'center',
    gap: 4,
  },
  overviewNum: {
    fontFamily: FontFamilies.serif,
    fontSize: 26,
    color: Colors.midnightNavy,
  },
  overviewLabel: {
    fontFamily: FontFamilies.sans,
    fontSize: 11,
    color: Colors.slateBlue,
    textAlign: 'center',
  },
  overviewDivider: {
    width: 1,
    height: 28,
    backgroundColor: Colors.borderSubtle,
  },
  emptyRequestCard: {
    backgroundColor: Colors.surfaceWarm,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.base,
    gap: 6,
  },
  requestCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 4,
    borderLeftColor: Colors.midnightNavy,
    ...Shadows.card,
  },
  requestTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  agePill: {
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  agePillText: {
    ...Typography.captionStrong,
    color: Colors.midnightNavy,
  },
  expiryText: {
    ...Typography.captionStrong,
    color: Colors.goldDeep,
  },
  requestTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: Colors.midnightNavy,
  },
  requestMeta: {
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  skillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  skillChip: {
    backgroundColor: Colors.ivory,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  skillChipText: {
    ...Typography.caption,
    color: Colors.inkSecondary,
  },
  earningsChip: {
    backgroundColor: Colors.goldPale,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  earningsChipText: {
    ...Typography.captionStrong,
    color: Colors.goldDeep,
  },
  requestActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 4,
  },
  bookingSpotlight: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    padding: Spacing.base,
    gap: 6,
  },
  schedulePreviewCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.xs,
    borderColor: Colors.borderSubtle,
    borderWidth: 1,
    ...Shadows.soft,
  },
  notificationText: {
    flex: 1,
    gap: 2,
  },
  bookingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  moneyPreviewCard: {
    backgroundColor: Colors.midnightNavy,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  moneyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  moneyKicker: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: Colors.champagneGold,
  },
  moneyHero: {
    fontFamily: FontFamilies.serif,
    fontSize: 30,
    color: Colors.inkInverse,
  },
  withdrawMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  withdrawMiniText: {
    ...Typography.captionStrong,
    color: Colors.midnightNavy,
  },
  moneyDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  moneySubRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  moneySubLabel: {
    ...Typography.caption,
    color: Colors.sageLight,
  },
  moneySubVal: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    fontWeight: '600',
    color: Colors.inkInverse,
  },
  perfCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    paddingVertical: Spacing.md,
    ...Shadows.soft,
  },
  perfCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  perfValue: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    fontWeight: '700',
    color: Colors.midnightNavy,
  },
  updatesCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.base,
    ...Shadows.soft,
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  detailBox: {
    backgroundColor: Colors.ivory,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    gap: 6,
  },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  acceptRequestBtn: {
    flex: 1,
    backgroundColor: Colors.midnightNavy,
  },
  acceptRequestText: {
    color: Colors.inkInverse,
    fontWeight: '600',
  },
  rejectRequestBtn: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
  },
  rejectRequestText: {
    color: Colors.inkSecondary,
    fontWeight: '600',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  quickActionPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 11,
    paddingHorizontal: 4,
    ...Shadows.soft,
  },
  quickActionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.softAqua,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.midnightNavy,
  },
});

export const HomeScreen: React.FC<HomeScreenProps> = props => {
  const { profile } = usePartner();
  const showOfflineHome = Boolean(profile && !profile.isOnline);

  return showOfflineHome ? (
    <OfflineHomeScreen />
  ) : (
    <OnlineHomeScreen {...props} />
  );
};
