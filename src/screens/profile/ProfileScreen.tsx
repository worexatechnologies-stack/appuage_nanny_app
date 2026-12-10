import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Bell,
  CalendarClock,
  ChevronRight,
  FileCheck2,
  Globe,
  HeartHandshake,
  HelpCircle,
  Lock,
  LogOut,
  MapPin,
  MessageSquareText,
  Phone,
  PhoneCall,
  Star,
  ShieldCheck,
  Wallet,
} from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  Radii,
  Spacing,
  Typography,
} from '../../theme';
import {
  AtelierButton,
  AtelierSearchBar,
  AtelierTextInput,
  BottomSheetModal,
  ConfirmationSheet,
  DemoMicroBadge,
  ExpandableSection,
  GentleEntrance,
  HairlineDivider,
  SelectionChip,
  StatusBadge,
} from '../../components/ui';
import {
  APPUGE_ECOSYSTEM,
  EXPERIENCE_DURATION_OPTIONS,
  EXPERIENCE_SKILL_OPTIONS,
  PARTNER_LANGUAGES,
  PREFERRED_CARE_OPTIONS,
  SERVICE_LOCALITIES,
} from '../../data/constants';
import { MainTabRoute, usePartner } from '../../context/PartnerContext';
import { EditNannyProfileModal } from '../../components/profile/EditNannyProfileModal';
import {
  AdditionalServicesProfile,
  NannyExperienceSkill,
  PreferredCareType,
} from '../../types/domain';
import { AdditionalServicesSelector } from '../../components/services/AdditionalServicesSelector';
import { LearningAcademyModal } from '../academy/LearningAcademyModal';
import { SafetyCentreModal } from '../safety/SafetyCentreModal';
import {
  countVerificationItemsReady,
  formatPaiseToINR,
  getInitials,
} from '../../utils/formatting';

interface ProfileScreenProps {
  onNavigateTab: (tab: MainTabRoute) => void;
}

type ActiveSheet =
  | null
  | 'experience'
  | 'skills'
  | 'languages'
  | 'carePrefs'
  | 'locations'
  | 'intro'
  | 'additionalServices'
  | 'contact'
  | 'privacy'
  | 'notifications'
  | 'help'
  | 'support'
  | 'issue';

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  onNavigateTab,
}) => {
  const insets = useSafeAreaInsets();
  const {
    session,
    profile,
    isLoadingWorkspace,
    workspaceError,
    refreshWorkspace,
    incidents,
    notificationPrefs,
    updatePreferences,
    updateNotificationPrefs,
    submitIncident,
    openVerificationCentre,
    payments,
    performanceMetrics,
    openSubscriptionModal,
    openAvailabilityModal,
    openReviewsModal,
    signOut,
  } = usePartner();

  const [sheet, setSheet] = useState<ActiveSheet>(null);
  const [logoutSheetOpen, setLogoutSheetOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [academyOpen, setAcademyOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [profileTab, setProfileTab] = useState<
    'Overview' | 'Certificates' | 'Reviews' | 'Experience'
  >('Overview');
  const [changeReason, setChangeReason] = useState('');
  const [changeReasonError, setChangeReasonError] = useState<string | null>(null);
  const [changeRequests, setChangeRequests] = useState<
    Array<{
      id: string;
      fieldKey: string;
      fieldLabel: string;
      previousValue: string;
      requestedValue: string;
      reason: string;
      status: 'Pending Super Admin Approval' | 'Approved' | 'Rejected';
      submittedAt: string;
    }>
  >([]);

  // Editable sheet drafts (staged for Super Admin approval)
  const [draftExperienceDuration, setDraftExperienceDuration] = useState(
    profile?.experienceDuration || '',
  );
  const [draftSkills, setDraftSkills] = useState<NannyExperienceSkill[]>(
    profile?.skills || [],
  );
  const [draftLanguages, setDraftLanguages] = useState<string[]>(
    profile?.languages || [],
  );
  const [draftCarePrefs, setDraftCarePrefs] = useState<PreferredCareType[]>(
    profile?.preferredCare || [],
  );
  const [draftLocations, setDraftLocations] = useState<string[]>(
    profile?.serviceAreas || [],
  );
  const [draftBio, setDraftBio] = useState(profile?.bio || '');
  const [draftAdditionalServices, setDraftAdditionalServices] =
    useState<AdditionalServicesProfile>(
      profile?.additionalServices ?? {
        cookingAssistance: { enabled: false },
        lightHousekeeping: { enabled: false },
      },
    );
  const [pendingApprovals, setPendingApprovals] = useState<
    Partial<Record<'experience' | 'skills' | 'languages' | 'carePrefs' | 'locations' | 'intro', boolean>>
  >({});
  const [localitySearch, setLocalitySearch] = useState('');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [issueError, setIssueError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!profile) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#FFFDF9',
          justifyContent: 'center',
          alignItems: 'center',
          paddingHorizontal: 24,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        }}>
        {isLoadingWorkspace ? (
          <>
            <ActivityIndicator size="large" color="#C42B43" />
            <Text style={{ marginTop: 12, fontSize: 15, color: '#5A5550' }}>
              Loading your profile...
            </Text>
          </>
        ) : (
          <>
            <Text
              style={{
                fontSize: 18,
                fontWeight: '700',
                color: '#1E1B18',
                textAlign: 'center',
              }}>
              Profile unavailable
            </Text>
            <Text
              style={{
                marginTop: 8,
                fontSize: 14,
                color: '#6E6862',
                textAlign: 'center',
              }}>
              {workspaceError || 'Unable to load your profile right now.'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                void refreshWorkspace();
              }}
              style={{
                marginTop: 20,
                backgroundColor: '#C42B43',
                paddingHorizontal: 24,
                paddingVertical: 12,
                borderRadius: 12,
              }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 15 }}>
                Retry
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                void signOut();
              }}
              style={{
                marginTop: 12,
                paddingHorizontal: 20,
                paddingVertical: 10,
              }}>
              <Text style={{ color: '#C42B43', fontWeight: '600', fontSize: 14 }}>
                Sign Out
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  }

  const verifReady = countVerificationItemsReady(profile.verification);
  const verifApproved = profile.verification.overallState === 'APPROVED';

  const openEditor = (next: ActiveSheet) => {
    setChangeReason('');
    setChangeReasonError(null);
    if (next === 'experience') {
      setDraftExperienceDuration(profile.experienceDuration);
    } else if (next === 'skills') {
      setDraftSkills(profile.skills);
    } else if (next === 'languages') {
      setDraftLanguages(profile.languages);
    } else if (next === 'carePrefs') {
      setDraftCarePrefs(profile.preferredCare);
    } else if (next === 'locations') {
      setDraftLocations(profile.serviceAreas);
    } else if (next === 'intro') {
      setDraftBio(profile.bio);
    }
    setSheet(next);
  };

  const submitForAdminApproval = (
    fieldKey: 'experience' | 'skills' | 'languages' | 'carePrefs' | 'locations' | 'intro' | 'additionalServices',
    fieldLabel: string,
    previousValue = '',
    requestedValue = '',
  ) => {
    if (pendingApprovals[fieldKey as keyof typeof pendingApprovals]) {
      setChangeReasonError(`A request for ${fieldLabel} is already pending Super Admin approval.`);
      return;
    }
    const trimmedReason = changeReason.trim();
    if (trimmedReason.length < 10) {
      setChangeReasonError('Please enter at least 10 characters explaining this change.');
      return;
    }
    setChangeReasonError(null);
    setPendingApprovals(prev => ({ ...prev, [fieldKey]: true }));
    setChangeRequests(prev => [
      {
        id: `CR-${Date.now().toString().slice(-6)}`,
        fieldKey,
        fieldLabel,
        previousValue,
        requestedValue,
        reason: trimmedReason,
        status: 'Pending Super Admin Approval',
        submittedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev,
    ]);
    setChangeReason('');
    setSheet(null);
    Alert.alert(
      'Submitted for Super Admin Approval',
      `Your requested update to ${fieldLabel} and your explanation have been sent to the Super Admin for review.`,
    );
  };

  const toggleSkill = (skill: NannyExperienceSkill) => {
    setDraftSkills(prev =>
      prev.includes(skill)
        ? prev.length > 1
          ? prev.filter(s => s !== skill)
          : prev
        : [...prev, skill],
    );
  };

  const toggleLanguage = (lang: string) => {
    setDraftLanguages(prev =>
      prev.includes(lang)
        ? prev.length > 1
          ? prev.filter(l => l !== lang)
          : prev
        : [...prev, lang],
    );
  };

  const toggleCare = (care: PreferredCareType) => {
    setDraftCarePrefs(prev =>
      prev.includes(care)
        ? prev.length > 1
          ? prev.filter(c => c !== care)
          : prev
        : [...prev, care],
    );
  };

  const toggleArea = (area: string) => {
    setDraftLocations(prev =>
      prev.includes(area)
        ? prev.length > 1
          ? prev.filter(a => a !== area)
          : prev
        : [...prev, area],
    );
  };

  const renderChangeReasonSection = (
    previousValue: string,
    requestedValue: string,
    placeholder: string,
  ) => (
    <View style={{ gap: Spacing.xs, marginTop: Spacing.xs }}>
      <View style={styles.compareBox}>
        <Text style={Typography.caption}>Previous: {previousValue || '—'}</Text>
        <Text style={Typography.captionStrong}>Requested: {requestedValue || '—'}</Text>
      </View>
      <AtelierTextInput
        label="WHY ARE YOU CHANGING THIS INFORMATION?"
        helperRight={`${changeReason.length} / 500`}
        value={changeReason}
        onChangeText={val => {
          setChangeReason(val);
          if (changeReasonError) setChangeReasonError(null);
        }}
        multiline
        maxLength={500}
        placeholder={placeholder}
      />
      <Text style={Typography.caption}>
        Your explanation will be reviewed by the Appuge Super Admin before this change is applied.
      </Text>
      {changeReasonError ? (
        <Text style={[Typography.captionStrong, { color: Colors.dangerText }]}>
          {changeReasonError}
        </Text>
      ) : null}
    </View>
  );

  const renderRow = (
    icon: React.ReactNode,
    title: string,
    trailing: string,
    onPress: () => void,
    danger = false,
  ) => (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={title}>
      <View style={[styles.rowIcon, danger && { backgroundColor: Colors.dangerBg }]}>
        {icon}
        <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
      <Text
        style={[
          styles.rowTitle,
          danger && { color: Colors.terracottaDeep },
        ]}>
        {title}
      </Text>
      {trailing ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {trailing}
        </Text>
      ) : null}
      {!danger ? <ChevronRight size={16} color={Colors.inkSubtle} /> : null}
    </TouchableOpacity>
  );

  const filteredLocalities = SERVICE_LOCALITIES.filter(z =>
    z.toLowerCase().includes(localitySearch.trim().toLowerCase()),
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Text style={Typography.screenTitle}>Profile</Text>
          <DemoMicroBadge visible={session?.mode === 'DEMO'} />
        </View>

        <GentleEntrance style={styles.stack}>
          {/* Instagram-Inspired Profile Header */}
          <View style={styles.igHeaderCard}>
            <View style={styles.igTopRow}>
              <View style={styles.avatar}>
                {profile.photoUri ? (
                  <Image
                    source={{ uri: profile.photoUri }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <Text style={styles.avatarInitials}>
                    {getInitials(profile.fullName)}
                  </Text>
                )}
              </View>
              <View style={styles.igStatsRow}>
                <View style={styles.igStatCell}>
                  <Text style={styles.igStatValue}>
                    {performanceMetrics?.completedBookingsCount ?? 0}
                  </Text>
                  <Text style={Typography.caption}>Bookings</Text>
                </View>
                <View style={styles.igStatCell}>
                  <Text style={styles.igStatValue}>
                    {performanceMetrics?.averageRating
                      ? performanceMetrics.averageRating.toFixed(1)
                      : '—'}
                  </Text>
                  <Text style={Typography.caption}>Rating</Text>
                </View>
                <View style={styles.igStatCell}>
                  <Text style={styles.igStatValue}>
                    {profile.experienceYears}y
                  </Text>
                  <Text style={Typography.caption}>Experience</Text>
                </View>
              </View>
            </View>

            <View style={{ gap: 4 }}>
              <View style={styles.heroMetaRow}>
                <Text style={styles.fullName}>{profile.fullName}</Text>
                <StatusBadge
                  compact
                  tone={verifApproved ? 'verified' : 'gold'}
                  icon={verifApproved ? 'shield' : 'clock'}
                  label={verifApproved ? 'Verified' : profile.verification.statusHeadline}
                />
              </View>
              <Text style={Typography.caption}>
                {profile.city} · {profile.experienceDuration} · {performanceMetrics?.profileCompletionPercent ?? 100}% complete
              </Text>
              {profile.bio ? (
                <Text style={Typography.body}>{profile.bio}</Text>
              ) : null}
            </View>

            <View style={styles.igActionRow}>
              <TouchableOpacity
                style={styles.igPrimaryBtn}
                onPress={() => openEditor('intro')}>
                <Text style={styles.igPrimaryBtnText}>Edit Profile</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.igSecondaryBtn}
                onPress={() =>
                  Share.share({
                    message: `${profile.fullName} — Verified Appuge Nanny Partner (${profile.experienceDuration}, ${profile.city}).`,
                  })
                }>
                <Text style={styles.igSecondaryBtnText}>Share Profile</Text>
              </TouchableOpacity>
            </View>

            {/* 4-Tab Switcher */}
            <View style={styles.igTabBar}>
              {(['Overview', 'Certificates', 'Reviews', 'Experience'] as const).map(
                tab => {
                  const active = profileTab === tab;
                  return (
                    <TouchableOpacity
                      key={tab}
                      style={[styles.igTabItem, active && styles.igTabItemActive]}
                      onPress={() => setProfileTab(tab)}>
                      <Text
                        style={[
                          styles.igTabText,
                          active && styles.igTabTextActive,
                        ]}>
                        {tab}
                      </Text>
                    </TouchableOpacity>
                  );
                },
              )}
            </View>
          </View>

          {profileTab === 'Certificates' ? (
            <View style={styles.groupBlock}>
              <Text style={Typography.cardTitle}>Learning & Certificates</Text>
              <Text style={Typography.caption}>
                Complete courses in the Appuge Learning Academy to earn verified skill certificates.
              </Text>
              <AtelierButton
                label="Open Appuge Learning Academy"
                onPress={() => setAcademyOpen(true)}
              />
            </View>
          ) : profileTab === 'Reviews' ? (
            <View style={styles.groupBlock}>
              <Text style={Typography.cardTitle}>Customer Reviews</Text>
              <Text style={Typography.caption}>
                Average rating:{' '}
                {performanceMetrics?.averageRating
                  ? `${performanceMetrics.averageRating.toFixed(1)} / 5.0`
                  : 'No ratings yet'}{' '}
                · {performanceMetrics?.completedBookingsCount ?? 0} completed bookings
              </Text>
              <AtelierButton
                label="View All Reviews"
                onPress={openReviewsModal}
              />
            </View>
          ) : profileTab === 'Experience' ? (
            <View style={styles.groupBlock}>
              <Text style={Typography.cardTitle}>Childcare Experience</Text>
              <Text style={Typography.caption}>
                Experience: {profile.experienceDuration} ({profile.experienceYears} yrs)
              </Text>
              <Text style={Typography.caption}>
                Skills: {profile.skills.join(', ')}
              </Text>
              <Text style={Typography.caption}>
                Care types: {profile.preferredCare.join(', ')}
              </Text>
              <Text style={Typography.caption}>
                Languages: {profile.languages.join(', ')}
              </Text>
              <Text style={Typography.caption}>
                Service areas: {profile.serviceAreas.join(', ')}
              </Text>
            </View>
          ) : null}

          {/* Group 1: Professional Information */}
          <View style={styles.groupBlock}>
            {renderRow(
              <Award size={18} color={Colors.forestDeep} />,
              'Experience',
              pendingApprovals.experience ? 'Pending approval' : profile.experienceDuration,
              () => openEditor('experience'),
            )}
            <HairlineDivider />
            {renderRow(
              <HeartHandshake size={18} color={Colors.forestDeep} />,
              'Skills',
              pendingApprovals.skills ? 'Pending approval' : `${profile.skills.length} selected`,
              () => openEditor('skills'),
            )}
            <HairlineDivider />
            {renderRow(
              <Globe size={18} color={Colors.forestDeep} />,
              'Languages',
              pendingApprovals.languages
                ? 'Pending approval'
                : profile.languages.slice(0, 2).join(', '),
              () => openEditor('languages'),
            )}
            <HairlineDivider />
            {renderRow(
              <ClockIcon />,
              'Care preferences',
              pendingApprovals.carePrefs
                ? 'Pending approval'
                : profile.preferredCare.slice(0, 2).join(', '),
              () => openEditor('carePrefs'),
            )}
            <HairlineDivider />
            {renderRow(
              <MapPin size={18} color={Colors.forestDeep} />,
              'Service locations',
              pendingApprovals.locations
                ? 'Pending approval'
                : `${profile.serviceAreas.length} zones`,
              () => openEditor('locations'),
            )}
            <HairlineDivider />
            {renderRow(
              <MessageSquareText size={18} color={Colors.forestDeep} />,
              'Introduction',
              pendingApprovals.intro
                ? 'Pending approval'
                : profile.bio
                  ? 'Added'
                  : 'Write bio',
              () => openEditor('intro'),
            )}
            <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>

          {/* Group 1B: Additional Services */}
          <View style={styles.groupBlock}>
            {renderRow(
              <Award size={18} color={Colors.forestDeep} />,
              'Cooking Assistance',
              profile.additionalServices?.cookingAssistance?.enabled
                ? profile.additionalServices.cookingAssistance.approvalStatus === 'PENDING'
                  ? 'Pending'
                  : 'Available'
                : 'Not offered',
              () => openEditor('additionalServices'),
            )}
            <HairlineDivider />
            {renderRow(
              <HeartHandshake size={18} color={Colors.forestDeep} />,
              'Light Housekeeping',
              profile.additionalServices?.lightHousekeeping?.enabled
                ? profile.additionalServices.lightHousekeeping.approvalStatus === 'PENDING'
                  ? 'Pending'
                  : 'Available'
                : 'Not offered',
              () => openEditor('additionalServices'),
            )}
            <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>

          {/* Group 1C: Career, Safety & Reputation */}
          <View style={styles.groupBlock}>
            {renderRow(
              <Award size={18} color={Colors.forestDeep} />,
              'Appuge Learning Academy',
              '6 courses',
              () => setAcademyOpen(true),
            )}
            <HairlineDivider />
            {renderRow(
              <ShieldCheck size={18} color={Colors.dangerText} />,
              'Safety & Emergency Centre',
              'SOS & Support',
              () => setSafetyOpen(true),
            )}
            <HairlineDivider />
            {renderRow(
              <HeartHandshake size={18} color={Colors.forestDeep} />,
              'Reputation & Achievements',
              `${performanceMetrics?.completedBookingsCount ?? 0} completed`,
              openReviewsModal,
            )}
          </View>

          {/* Group 2: Account & Security */}
          <View style={styles.groupBlock}>
            {renderRow(
              <ShieldCheck size={18} color={Colors.forestDeep} />,
              'Verification centre',
              verifApproved ? 'Approved' : 'Open',
              openVerificationCentre,
            )}
            <HairlineDivider />
            {renderRow(
              <FileCheck2 size={18} color={Colors.forestDeep} />,
              'Document status',
              `${verifReady.readyCount}/${verifReady.total} items`,
              openVerificationCentre,
            )}
            <HairlineDivider />
            {renderRow(
              <Phone size={18} color={Colors.forestDeep} />,
              'Contact details',
              profile.city,
              () => openEditor('contact'),
            )}
            <HairlineDivider />
            {renderRow(
              <Lock size={18} color={Colors.forestDeep} />,
              'Privacy',
              'Protected',
              () => openEditor('privacy'),
            )}
            <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>

          {/* Group 3: Preferences */}
          <View style={styles.groupBlock}>
            {renderRow(
              <CalendarClock size={18} color={Colors.forestDeep} />,
              'Availability settings',
              `${profile.workingHours.activeDays.length} days`,
              openAvailabilityModal,
            )}
            <HairlineDivider />
            {renderRow(
              <Star
                size={18}
                color={Colors.champagneGold}
                fill={Colors.champagneGold}
              />,
              'My reviews',
              performanceMetrics.averageRating
                ? `${performanceMetrics.averageRating.toFixed(1)} / 5 (${performanceMetrics.reviewsCount})`
                : 'No reviews yet',
              openReviewsModal,
            )}
            <HairlineDivider />
            {renderRow(
              <Bell size={18} color={Colors.forestDeep} />,
              'Notifications',
              notificationPrefs.pushNotificationsEnabled ? 'On' : 'Paused',
              () => openEditor('notifications'),
            )}
            <HairlineDivider />
            {renderRow(
              <BadgeCheck size={18} color={Colors.forestDeep} />,
              'Subscription history',
              profile.subscription.status === 'ACTIVE' ? 'Active' : '₹29/mo',
              openSubscriptionModal,
            )}
            <HairlineDivider />
            {renderRow(
              <Wallet size={18} color={Colors.forestDeep} />,
              'Payments & wallet',
              formatPaiseToINR(payments?.wallet.availableBalancePaise ?? 0),
              () => onNavigateTab('Payments'),
            )}
            <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>

          {/* Group 4: Support */}
          <View style={styles.groupBlock}>
            {renderRow(
              <HelpCircle size={18} color={Colors.forestDeep} />,
              'Help centre',
              '',
              () => openEditor('help'),
            )}
            <HairlineDivider />
            {renderRow(
              <PhoneCall size={18} color={Colors.forestDeep} />,
              'Contact support',
              'Care Concierge',
              () => openEditor('support'),
            )}
            <HairlineDivider />
            {renderRow(
              <AlertTriangle size={18} color={Colors.forestDeep} />,
              'Report an issue',
              incidents.length > 0 ? `${incidents.length} logged` : '',
              () => openEditor('issue'),
            )}
            <HairlineDivider />
            {renderRow(
              <LogOut size={18} color={Colors.terracottaDeep} />,
              'Logout',
              '',
              () => setLogoutSheetOpen(true),
              true,
            )}
            <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
        </GentleEntrance>
      </ScrollView>

      {/* Sheets */}
      <BottomSheetModal
        visible={sheet === 'experience'}
        onClose={() => setSheet(null)}
        title="Experience Duration">
        <Text style={styles.approvalNotice}>
          Updates require Super Admin approval and will not apply directly.
        </Text>
        <View style={styles.chipWrap}>
          {EXPERIENCE_DURATION_OPTIONS.map(opt => (
            <SelectionChip
              key={opt.bucket}
              label={opt.bucket}
              selected={draftExperienceDuration === opt.bucket}
              onPress={() => setDraftExperienceDuration(opt.bucket)}
            />
          ))}
          <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
        {renderChangeReasonSection(
          profile.experienceDuration,
          draftExperienceDuration,
          'Please explain why you want to update your experience duration...',
        )}
        <AtelierButton
          label="Submit for Super Admin Approval"
          disabled={changeReason.trim().length < 10}
          onPress={() =>
            submitForAdminApproval(
              'experience',
              'Experience',
              profile.experienceDuration,
              draftExperienceDuration,
            )
          }
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'skills'}
        onClose={() => setSheet(null)}
        title="Care Skills">
        <Text style={styles.approvalNotice}>
          Updates require Super Admin approval and will not apply directly.
        </Text>
        <View style={styles.chipWrap}>
          {EXPERIENCE_SKILL_OPTIONS.map(s => (
            <SelectionChip
              key={s}
              label={s}
              selected={draftSkills.includes(s)}
              onPress={() => toggleSkill(s)}
            />
          ))}
          <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
        {renderChangeReasonSection(
          `${profile.skills.length} selected`,
          `${draftSkills.length} selected`,
          'Please explain why you want to update your skills...',
        )}
        <AtelierButton
          label="Submit for Super Admin Approval"
          disabled={changeReason.trim().length < 10}
          onPress={() =>
            submitForAdminApproval(
              'skills',
              'Skills',
              profile.skills.join(', '),
              draftSkills.join(', '),
            )
          }
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'languages'}
        onClose={() => setSheet(null)}
        title="Languages">
        <Text style={styles.approvalNotice}>
          Updates require Super Admin approval and will not apply directly.
        </Text>
        <View style={styles.chipWrap}>
          {PARTNER_LANGUAGES.map(l => (
            <SelectionChip
              key={l}
              label={l}
              selected={draftLanguages.includes(l)}
              onPress={() => toggleLanguage(l)}
            />
          ))}
          <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
        {renderChangeReasonSection(
          profile.languages.join(', '),
          draftLanguages.join(', '),
          'Please explain why you want to update your languages...',
        )}
        <AtelierButton
          label="Submit for Super Admin Approval"
          disabled={changeReason.trim().length < 10}
          onPress={() =>
            submitForAdminApproval(
              'languages',
              'Languages',
              profile.languages.join(', '),
              draftLanguages.join(', '),
            )
          }
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'carePrefs'}
        onClose={() => setSheet(null)}
        title="Preferred Care">
        <Text style={styles.approvalNotice}>
          Updates require Super Admin approval and will not apply directly.
        </Text>
        <View style={styles.chipWrap}>
          {PREFERRED_CARE_OPTIONS.map(opt => (
            <SelectionChip
              key={opt.id}
              label={opt.id}
              selected={draftCarePrefs.includes(opt.id)}
              onPress={() => toggleCare(opt.id)}
            />
          ))}
          <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
        {renderChangeReasonSection(
          profile.preferredCare.join(', '),
          draftCarePrefs.join(', '),
          'Please explain why you want to update your care preferences...',
        )}
        <AtelierButton
          label="Submit for Super Admin Approval"
          disabled={changeReason.trim().length < 10}
          onPress={() =>
            submitForAdminApproval(
              'carePrefs',
              'Care preferences',
              profile.preferredCare.join(', '),
              draftCarePrefs.join(', '),
            )
          }
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'locations'}
        onClose={() => setSheet(null)}
        title="Service Locations">
        <Text style={styles.approvalNotice}>
          Updates require Super Admin approval and will not apply directly.
        </Text>
        <AtelierSearchBar
          value={localitySearch}
          onChangeText={setLocalitySearch}
          placeholder="Search localities..."
        />
        <ScrollView style={{ maxHeight: 260 }}>
          <View style={styles.chipWrap}>
            {filteredLocalities.map(area => (
              <SelectionChip
                key={area}
                label={area}
                selected={draftLocations.includes(area)}
                onPress={() => toggleArea(area)}
              />
            ))}
            <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
        </ScrollView>
        {renderChangeReasonSection(
          `${profile.serviceAreas.length} zones`,
          `${draftLocations.length} zones`,
          'Please explain why you want to update your service locations...',
        )}
        <AtelierButton
          label="Submit for Super Admin Approval"
          disabled={changeReason.trim().length < 10}
          onPress={() =>
            submitForAdminApproval(
              'locations',
              'Service locations',
              profile.serviceAreas.join(', '),
              draftLocations.join(', '),
            )
          }
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'intro'}
        onClose={() => setSheet(null)}
        title="Introduction">
        <Text style={styles.approvalNotice}>
          Updates require Super Admin approval and will not apply directly.
        </Text>
        <AtelierTextInput
          label="YOUR CARE BIO"
          helperRight={`${draftBio.length} / 240`}
          value={draftBio}
          onChangeText={setDraftBio}
          multiline
          maxLength={240}
        />
        {renderChangeReasonSection(
          profile.bio ? 'Added' : 'Empty',
          draftBio.trim() ? 'Updated bio' : 'Empty',
          'Please explain why you want to update your introduction...',
        )}
        <AtelierButton
          label="Submit for Super Admin Approval"
          disabled={changeReason.trim().length < 10}
          loading={busy}
          onPress={() =>
            submitForAdminApproval('intro', 'Introduction', profile.bio, draftBio.trim())
          }
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'additionalServices'}
        onClose={() => setSheet(null)}
        title="Additional Services">
        <Text style={styles.approvalNotice}>
          Updates require Super Admin approval before updating your live profile.
        </Text>
        <ScrollView style={{ maxHeight: 380 }}>
          <AdditionalServicesSelector
            value={draftAdditionalServices}
            onChange={setDraftAdditionalServices}
          />
        </ScrollView>
        <AtelierButton
          label="Submit for Super Admin Approval"
          onPress={() => {
            setSheet(null);
            Alert.alert(
              'Submitted for Super Admin Approval',
              'Your Additional Services preferences have been sent to the Super Admin for review.',
            );
          }}
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'contact'}
        onClose={() => setSheet(null)}
        title="Contact Details">
        <View style={styles.infoBox}>
          <Text style={Typography.label}>REGISTERED MOBILE</Text>
          <Text style={Typography.bodyStrong}>{profile.phone}</Text>
          <HairlineDivider />
          <Text style={Typography.label}>CITY</Text>
          <Text style={Typography.bodyStrong}>{profile.city}</Text>
          <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'privacy'}
        onClose={() => setSheet(null)}
        title="Privacy & Safety">
        <Text style={Typography.body}>
          Verification documents are encrypted and reviewed solely by Appuge Trust & Safety Operations. Exact home addresses are hidden until family confirmation.
        </Text>
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'notifications'}
        onClose={() => setSheet(null)}
        title="Notification Preferences">
        <View style={styles.prefSwitchList}>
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
              <Text style={Typography.bodyStrong}>{item.label}</Text>
              <Switch
                value={Boolean(notificationPrefs[item.key])}
                onValueChange={v =>
                  updateNotificationPrefs({ [item.key]: v })
                }
                trackColor={{ false: Colors.border, true: Colors.sage }}
                thumbColor={Colors.ivory}
              />
              <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
          ))}
          <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'help'}
        onClose={() => setSheet(null)}
        title="Help Centre">
        <View style={{ gap: Spacing.sm }}>
          <ExpandableSection title="How do I receive customer enquiries?">
            <Text style={Typography.body}>
              Complete your 7-step profile, pass Appuge Safety verification, keep your ₹29/month membership active, and stay Online.
            </Text>
          </ExpandableSection>
          <ExpandableSection title="When does verification approve?">
            <Text style={Typography.body}>
              Our Safety Operations team reviews Identity, Address, References, Consent, and Fitness items within 24–48 hours.
            </Text>
          </ExpandableSection>
          <LearningAcademyModal
        visible={academyOpen}
        onClose={() => setAcademyOpen(false)}
      />
      <SafetyCentreModal
        visible={safetyOpen}
        onClose={() => setSafetyOpen(false)}
      />
    </View>
      </BottomSheetModal>

      <BottomSheetModal
        visible={sheet === 'support'}
        onClose={() => setSheet(null)}
        title="Contact Support">
        <Text style={Typography.body}>
          Reach the Appuge Caregiver Desk between 7:00 AM and 10:00 PM daily.
        </Text>
        <AtelierButton
          label={`Call ${APPUGE_ECOSYSTEM.conciergePhoneDisplay}`}
          onPress={() => {
            Linking.openURL(`tel:${APPUGE_ECOSYSTEM.conciergePhoneDial}`).catch(
              () => {},
            );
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
        visible={sheet === 'issue'}
        onClose={() => {
          setIssueError(null);
          setSheet(null);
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
          <Text
            style={[Typography.captionStrong, { color: Colors.dangerText }]}
            accessibilityRole="alert">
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
                setSheet(null);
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
      <EditNannyProfileModal
        visible={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
      />
    </View>
  );
};

const ClockIcon = () => (
  <CalendarClock size={18} color={Colors.forestDeep} />
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stack: {
    gap: Spacing.lg,
  },
  compareBox: {
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: 2,
  },
  heroCenter: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: Spacing.sm,
  },
  igHeaderCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: Spacing.md,
  },
  igTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  igStatsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  igStatCell: {
    alignItems: 'center',
    gap: 2,
  },
  igStatValue: {
    fontFamily: FontFamilies.serif,
    fontSize: 18,
    color: Colors.midnightNavy,
  },
  igActionRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  igPrimaryBtn: {
    flex: 1,
    backgroundColor: Colors.midnightNavy,
    borderRadius: Radii.md,
    paddingVertical: 9,
    alignItems: 'center',
  },
  igPrimaryBtnText: {
    ...Typography.captionStrong,
    color: Colors.inkInverse,
  },
  igSecondaryBtn: {
    flex: 1,
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    paddingVertical: 9,
    alignItems: 'center',
  },
  igSecondaryBtnText: {
    ...Typography.captionStrong,
    color: Colors.midnightNavy,
  },
  igTabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: Colors.coolSilver,
    paddingTop: Spacing.xs,
  },
  igTabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  igTabItemActive: {
    borderBottomColor: Colors.midnightNavy,
  },
  igTabText: {
    ...Typography.caption,
    color: Colors.inkSecondary,
  },
  igTabTextActive: {
    ...Typography.captionStrong,
    color: Colors.midnightNavy,
  },
  avatar: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: Radii.pill,
  },
  avatarInitials: {
    fontFamily: FontFamilies.serif,
    fontSize: 27,
    color: Colors.inkInverse,
  },
  fullName: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    lineHeight: 28,
    color: Colors.inkPrimary,
    marginTop: 2,
    textAlign: 'center',
  },
  heroMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  expChip: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  expChipText: {
    ...Typography.captionStrong,
    color: Colors.inkSecondary,
  },
  groupBlock: {
    gap: 2,
  },
  approvalNotice: {
    ...Typography.caption,
    color: Colors.inkSecondary,
    marginBottom: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    flex: 1,
    ...Typography.bodyStrong,
  },
  rowValue: {
    ...Typography.caption,
    maxWidth: 110,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: Spacing.sm,
  },
  infoBox: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    gap: 8,
  },
  prefSwitchList: {
    gap: Spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.base,
    minHeight: 52,
  },
});
