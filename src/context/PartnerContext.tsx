import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import {
  getDevelopmentPreviewEnabled,
  isDevelopmentPreviewAvailable,
  setDevelopmentPreviewEnabled,
} from '../config/developmentPreview';
import {
  canAccessApprovedHome,
  isRegistrationCompleteAndSubmitted,
  resolveAuthenticatedPhase,
} from '../utils/navigationGuards';
import {
  PREVIEW_BOOKINGS,
  PREVIEW_NANNIES,
  PREVIEW_NOTIFICATIONS,
  PREVIEW_REQUESTS,
  PreviewNanny,
} from '../data/frontendPreviewData';
import { ConnectionState } from '../components/ui/ConnectivityBanner';
import {
  CustomerEnquiry,
  EmployerReference,
  ExpectedRatesConfig,
  HomeWorkspaceState,
  ManagedBooking,
  NannyIncident,
  NannyPreferences,
  OfflineReasonOption,
  OfflineSessionRecord,
  PartnerNotification,
  PartnerPerformanceMetrics,
  PartnerProfile,
  PartnerRegistrationDraft,
  PartnerSession,
  PaymentMethodOption,
  PaymentsOverviewSnapshot,
  PendingRegistrationAuth,
  ProfileChangeRequestItem,
  ScreeningDocumentSlot,
  SubscriptionTransaction,
  UpcomingCareSession,
  WorkingHoursConfig,
  computeHomeWorkspaceState,
  isPartnerEligibleForEnquiries,
} from '../types/domain';
import {
  localPreferenceStorage,
  secureAuthStorage,
} from '../services/secureAuthStorage';
import {
  OtpRequestResult,
  PartnerBackendGateway,
  PartnerWorkspaceSnapshot,
  RegisterPartnerParams,
  WizardProfileSavePayload,
  demoSandboxGateway,
  getPartnerGateway,
  resolveIsOnboardingToken,
} from '../services/api/partnerGateway';
import { DemoSandboxPreset } from '../data/demoFixtures';
import {
  APPROVED_RELOGIN_MESSAGE,
  NANNY_NOT_APPROVED_MESSAGE,
  PartnerApiError,
  getSafeErrorMessage,
  isNannyNotApprovedError,
  isOnboardingScopeError,
  isRecoverableNetworkError,
  isSessionRevokedOrExpiredError,
} from '../services/api/errors';
import { PartnerHttpClient } from '../services/api/httpClient';
import {
  BackendKycDocType,
  clearPendingKycQueue,
  flushPendingKycUploads,
} from '../services/api/kycUploadService';
import { LIVE_API_PATHS } from '../services/api/liveApiEndpoints';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { realtimeChannel } from '../services/realtimeClient';
import { triggerHaptic, useReducedMotion } from '../utils/motion';
import {
  requestApproximateLocationPermission,
  requestNotificationPermission,
} from '../services/permissionsService';
import { computeProfileCompletion } from '../utils/formatting';

const DEFAULT_NOTIFICATION_PREFS: NannyPreferences = {
  pushNotificationsEnabled: true,
  permissionStatus: 'not_determined',
  enquiryAlerts: true,
  verificationAlerts: true,
  subscriptionAlerts: true,
  accountUpdates: true,
};

export type SessionUpgradeState =
  | 'idle'
  | 'upgrading'
  | 'not_approved'
  | 'relogin_required';

function isProfileVerified(profile?: PartnerProfile | null): boolean {
  if (!profile) {
    return false;
  }
  if (profile.applicationStatus) {
    return profile.applicationStatus === 'verified';
  }
  return profile.verification?.overallState === 'APPROVED';
}

export type AppPhase = 'BOOTING' | 'ONBOARDING' | 'AUTH' | 'REGISTRATION' | 'MAIN';

export type AuthMode = 'LOGIN' | 'SIGNUP';

export type MainTabRoute =
  | 'Home'
  | 'Requests'
  | 'MyBookings'
  | 'Payments'
  | 'Profile';

interface PartnerContextValue {
  phase: AppPhase;
  authMode: AuthMode;
  setAuthMode: (mode: AuthMode) => void;
  session: PartnerSession | null;
  pendingSignup: PendingRegistrationAuth | null;
  needsPostApprovalRelogin: boolean;
  sessionUpgradeState: SessionUpgradeState;
  sessionUpgradeError: string | null;
  isFullSessionReady: boolean;
  retryApprovedSessionUpgrade: () => Promise<boolean>;
  profile: PartnerProfile | null;
  homeState: HomeWorkspaceState;
  isEligibleForEnquiries: boolean;
  enquiries: CustomerEnquiry[];
  upcomingSessions: UpcomingCareSession[];
  managedBookings: ManagedBooking[];
  performanceMetrics: PartnerPerformanceMetrics;
  incidents: NannyIncident[];
  notifications: PartnerNotification[];
  notificationPrefs: NannyPreferences;
  connectionState: ConnectionState;
  isLoadingWorkspace: boolean;
  isUpdatingAvailability: boolean;
  availabilityError: {
    message: string;
    desiredOnline: boolean;
    retryable: boolean;
  } | null;
  workspaceError: string | null;
  inFlightEnquiryIds: Record<string, boolean>;
  bannerMessage: { tone: 'success' | 'error' | 'info'; text: string } | null;
  locationNotice: string | null;

  verificationModalVisible: boolean;
  highlightedVerificationDocType: string | null;
  setHighlightedVerificationDocType: (docType: string | null) => void;
  activeSessionBookingId: string | null;
  openActiveSession: (bookingId: string) => void;
  closeActiveSession: () => void;
  pendingCheckInOtpBookingId: string | null;
  setPendingCheckInOtpBookingId: (id: string | null) => void;
  sessionRoom: string;
  sessionLocationUpdatedAt: string;
  updateSessionRoom: (room: string) => void;
  openVerificationCentre: () => void;
  closeVerificationCentre: () => void;

  notificationsModalVisible: boolean;
  openNotificationsCentre: () => void;
  closeNotificationsCentre: () => void;

  payments: PaymentsOverviewSnapshot | null;
  paymentsModalVisible: boolean;
  paymentsInitialTab: 'OVERVIEW' | 'EARNINGS' | 'HISTORY';
  openPaymentsModal: (tab?: 'OVERVIEW' | 'EARNINGS' | 'HISTORY') => void;
  closePaymentsModal: () => void;
  refreshPayments: () => Promise<void>;
  settleDemoPendingEarning: (bookingId: string) => Promise<void>;
  addBankPayoutMethod: (params: {
    accountHolderName: string;
    accountNumber: string;
    confirmAccountNumber: string;
    ifscCode: string;
  }) => Promise<PaymentsOverviewSnapshot>;
  addUpiPayoutMethod: (upiId: string) => Promise<PaymentsOverviewSnapshot>;
  requestWithdrawal: (params: {
    payoutMethodId: string;
    amountPaise: number;
    idempotencyKey: string;
  }) => Promise<PaymentsOverviewSnapshot>;
  confirmWithdrawalOutcome: (params: {
    withdrawalId: string;
    simulateFailure?: boolean;
    failureReason?: string;
  }) => Promise<PaymentsOverviewSnapshot>;

  subscriptionModalVisible: boolean;
  openSubscriptionModal: () => void;
  closeSubscriptionModal: () => void;

  availabilityModalVisible: boolean;
  openAvailabilityModal: () => void;
  closeAvailabilityModal: () => void;

  reviewsModalVisible: boolean;
  openReviewsModal: () => void;
  closeReviewsModal: () => void;

  acceptBookingRequest: (enquiryId: string) => Promise<boolean>;
  rejectBookingRequest: (enquiryId: string, reason?: string) => Promise<boolean>;
  startBookingWork: (bookingId: string) => Promise<boolean>;
  completeBookingWork: (bookingId: string, otpCode?: string) => Promise<boolean>;
  sendBookingMessage: (bookingId: string, text: string) => Promise<boolean>;

  selectedEnquiryIdFromNav: string | null;
  setSelectedEnquiryIdFromNav: (id: string | null) => void;

  clearBanner: () => void;
  clearLocationNotice: () => void;
  completeOnboarding: (target?: 'GET_STARTED' | 'LOGIN') => Promise<void>;
  checkRegistrationAvailability: (params: {
    fullName: string;
    phone: string;
    email: string;
    password?: string;
  }) => Promise<void>;
  requestOtp: (
    phone: string,
    purpose?: 'login' | 'register',
  ) => Promise<OtpRequestResult>;
  verifyOtp: (
    phone: string,
    otp: string,
    challengeId: string,
    options?: {
      mode?: 'login' | 'signup';
      purpose?: 'login' | 'register';
      name?: string;
      email?: string;
      city?: string;
      locality?: string;
      password?: string;
      googleSignupToken?: string;
    },
  ) => Promise<void>;
  reverifySignupPhoneOtp: (otp: string, challengeId: string) => Promise<void>;
  submitFullRegistration: (
    params: Omit<
      RegisterPartnerParams,
      'phone' | 'phoneVerificationToken' | 'password' | 'googleSignupToken'
    >,
  ) => Promise<void>;
  cancelPendingSignup: () => Promise<void>;
  loginWithPassword: (
    phoneOrEmail: string,
    password: string,
  ) => Promise<{
    requiresOtp?: boolean;
    challengeId?: string;
    phone?: string;
    message?: string;
  } | void>;
  loginWithGoogle: (
    idToken: string,
    mode?: 'login' | 'signup',
  ) => Promise<{
    needsRegistration?: boolean;
    requiresOtp?: boolean;
    challengeId?: string;
    phone?: string;
    message?: string;
    googleSignupToken?: string;
    name?: string;
    email?: string;
  } | void>;
  enterDemoSandbox: (preset: DemoSandboxPreset) => Promise<void>;
  approveCurrentDemoAccount: () => Promise<void>;
  developmentPreviewAvailable: boolean;
  developmentPreviewEnabled: boolean;
  setDevelopmentPreviewEnabled: (enabled: boolean) => void;
  previewNannies: PreviewNanny[];
  selectedPreviewNannyId: string | null;
  selectPreviewNanny: (nannyId: string) => void;
  resetPreviewNanny: () => void;

  saveProfileDraft: (draft: PartnerRegistrationDraft) => Promise<void>;
  saveWizardStep: (payload: WizardProfileSavePayload) => Promise<PartnerProfile>;
  uploadWizardKycDoc: (
    docType: BackendKycDocType,
    asset: {
      uri: string;
      fileName?: string;
      type?: string;
      fileSize?: number;
    },
    onProgress?: (progressPct: number) => void,
  ) => Promise<{ profile: PartnerProfile; document: import('../types/domain').KycDocumentRecord | null }>;
  submitNannyApplication: (payload: {
    informationAccuracyAccepted: boolean;
    policeConsentAccepted: boolean;
  }) => Promise<PartnerProfile>;
  requestAndRegisterPushNotifications: () => Promise<'granted' | 'denied' | 'blocked'>;
  submitProfile: (draft: PartnerRegistrationDraft) => Promise<void>;
  openProfileWizard: () => void;

  uploadProfilePhoto: (asset: {
    uri: string;
    type?: string;
    fileName?: string;
    documentType?:
      | 'PROFILE_PHOTO'
      | 'VERIFICATION_PHOTO'
      | 'IDENTITY_PROOF'
      | 'ADDRESS_PROOF'
      | 'FITNESS_DOCUMENT'
      | 'POLICE_VERIFICATION'
      | 'EXPERIENCE_CERTIFICATE';
  }) => Promise<string>;
  patchNannyProfile: (payload: Record<string, unknown>) => Promise<void>;
  submitProfileChangeRequest: (input: {
    changes: Record<string, unknown>;
    summaryItems: Array<{
      fieldKey: string;
      fieldLabel: string;
      previousValue: string;
      requestedValue: string;
    }>;
    reason: string;
  }) => Promise<{
    request: ProfileChangeRequestItem;
    appliedImmediately: boolean;
  } | null>;
  submitScreeningDocument: (
    kind: 'identity' | 'address',
    slot: ScreeningDocumentSlot,
  ) => Promise<void>;
  saveEmployerReferences: (payload: {
    notApplicable: boolean;
    items: EmployerReference[];
  }) => Promise<void>;
  submitBackgroundConsent: (consentSubmitted: boolean) => Promise<void>;
  submitFitnessVerification: (payload: {
    generalFitnessDeclared: boolean;
    immunizationReady: boolean;
    hasFitnessNote: boolean;
  }) => Promise<void>;
  submitVerificationForReview: () => Promise<boolean>;

  refreshWorkspace: () => Promise<void>;
  toggleOnlineStatus: (desiredOnline: boolean) => Promise<void>;
  confirmGoOffline: (reason: OfflineReasonOption, note?: string) => Promise<void>;
  activeOfflineSession: OfflineSessionRecord | null;
  offlineHistory: OfflineSessionRecord[];
  updatePreferences: (
    updates: Partial<
      Pick<
        PartnerProfile,
        | 'skills'
        | 'languages'
        | 'preferredCare'
        | 'supportedAgeGroups'
        | 'serviceAreas'
        | 'bio'
        | 'headline'
        | 'experienceDuration'
        | 'experienceYears'
      >
    > & {
      workingHours?: WorkingHoursConfig;
      expectedRates?: ExpectedRatesConfig;
    },
  ) => Promise<void>;
  updateNotificationPrefs: (partial: Partial<NannyPreferences>) => Promise<void>;

  expressEnquiryInterest: (
    enquiryId: string,
    note?: string,
  ) => Promise<CustomerEnquiry | null>;
  respondToEnquiry: (
    enquiryId: string,
    note: string,
  ) => Promise<CustomerEnquiry | null>;
  declineEnquiry: (enquiryId: string, reason: string) => Promise<boolean>;

  initiateSubscriptionCheckout: (method: PaymentMethodOption) => Promise<{
    checkoutOrderId: string;
    amountInr: number;
    providerName: string;
  }>;
  verifySubscriptionPayment: (params: {
    checkoutOrderId: string;
    method: PaymentMethodOption;
    simulateFailure?: boolean;
  }) => Promise<{ profile: PartnerProfile; transaction: SubscriptionTransaction }>;

  submitIncident: (
    incident: Omit<NannyIncident, 'id' | 'reportedBy' | 'status' | 'timestamp'>,
  ) => Promise<boolean>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: (ids?: string[]) => Promise<void>;
  simulateDemoIncomingEnquiry: () => void;
  signOut: () => Promise<{ serverRevoked: boolean; message: string }>;
}

const PartnerContext = createContext<PartnerContextValue | null>(null);

export const PartnerProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<AppPhase>('BOOTING');
  const [developmentPreviewEnabledState, setDevelopmentPreviewEnabledState] =
    useState(getDevelopmentPreviewEnabled);
  const developmentPreviewEnabledRef = useRef(developmentPreviewEnabledState);
  const isDemoSwitcherActiveRef = useRef(false);
  useEffect(() => {
    developmentPreviewEnabledRef.current = developmentPreviewEnabledState;
  }, [developmentPreviewEnabledState]);
  const [selectedPreviewNannyId, setSelectedPreviewNannyId] =
    useState<string | null>('preview-lakshmi');
  const selectedPreviewNannyIdRef = useRef(selectedPreviewNannyId);
  useEffect(() => {
    selectedPreviewNannyIdRef.current = selectedPreviewNannyId;
  }, [selectedPreviewNannyId]);
  const [previewAvailabilityByNannyId, setPreviewAvailabilityByNannyId] =
    useState<Record<string, boolean>>({});
  const [activeOfflineSessionByNannyId, setActiveOfflineSessionByNannyId] =
    useState<Record<string, OfflineSessionRecord | null>>({});
  const [offlineHistoryByNannyId, setOfflineHistoryByNannyId] =
    useState<Record<string, OfflineSessionRecord[]>>({});
  const [authMode, setAuthMode] = useState<AuthMode>('LOGIN');
  const [session, setSession] = useState<PartnerSession | null>(null);
  const [pendingSignup, setPendingSignup] =
    useState<PendingRegistrationAuth | null>(null);
  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const profileRef = useRef(profile);
  const selectPreviewNannyRef = useRef<((nannyId: string) => void) | null>(null);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<
    UpcomingCareSession[]
  >([]);
  const [managedBookings, setManagedBookings] = useState<ManagedBooking[]>([]);
  const [incidents, setIncidents] = useState<NannyIncident[]>([]);
  const [notifications, setNotifications] = useState<PartnerNotification[]>([]);
  const [notificationPrefs, setNotificationPrefs] = useState<NannyPreferences>(
    DEFAULT_NOTIFICATION_PREFS,
  );
  const [connectionState, setConnectionState] =
    useState<ConnectionState>('CONNECTED');
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);
  const [isUpdatingAvailability, setIsUpdatingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<{
    message: string;
    desiredOnline: boolean;
    retryable: boolean;
  } | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [inFlightEnquiryIds, setInFlightEnquiryIds] = useState<
    Record<string, boolean>
  >({});
  const [bannerMessage, setBannerMessage] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [verificationModalVisible, setVerificationModalVisible] =
    useState(false);
  const [highlightedVerificationDocType, setHighlightedVerificationDocType] =
    useState<string | null>(null);
  const [activeSessionBookingId, setActiveSessionBookingId] =
    useState<string | null>(null);
  const [pendingCheckInOtpBookingId, setPendingCheckInOtpBookingId] =
    useState<string | null>(null);
  const [sessionRoom, setSessionRoom] = useState<string>('Living Room');
  const [sessionLocationUpdatedAt, setSessionLocationUpdatedAt] = useState<string>(
    () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  );
  const updateSessionRoom = useCallback((room: string) => {
    setSessionRoom(room);
    setSessionLocationUpdatedAt(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    );
  }, [
    previewAvailabilityByNannyId,
  ]);
  const openActiveSession = useCallback(
    (bookingId: string) => setActiveSessionBookingId(bookingId),
    [],
  );
  const closeActiveSession = useCallback(
    () => setActiveSessionBookingId(null),
    [],
  );
  const [notificationsModalVisible, setNotificationsModalVisible] =
    useState(false);
  const [payments, setPayments] = useState<PaymentsOverviewSnapshot | null>(null);
  const [paymentsModalVisible, setPaymentsModalVisible] = useState(false);
  const [subscriptionModalVisible, setSubscriptionModalVisible] =
    useState(false);
  const [availabilityModalVisible, setAvailabilityModalVisible] =
    useState(false);
  const [reviewsModalVisible, setReviewsModalVisible] = useState(false);
  const [paymentsInitialTab, setPaymentsInitialTab] = useState<
    'OVERVIEW' | 'EARNINGS' | 'HISTORY'
  >('OVERVIEW');
  const [selectedEnquiryIdFromNav, setSelectedEnquiryIdFromNav] = useState<
    string | null
  >(null);
  const [sessionUpgradeState, setSessionUpgradeState] =
    useState<SessionUpgradeState>('idle');
  const [sessionUpgradeError, setSessionUpgradeError] = useState<string | null>(
    null,
  );

  const lockSetRef = useRef<Set<string>>(new Set());
  const availabilityUpdateInFlightRef = useRef(false);
  const signingOutRef = useRef(false);
  const signOutInFlightRef = useRef<
    Promise<{ serverRevoked: boolean; message: string }> | null
  >(null);
  const sessionEpochRef = useRef(0);
  const authAbortControllerRef = useRef<AbortController | null>(null);
  const refreshInFlightRef = useRef<{
    refreshToken: string;
    epoch: number;
    promise: Promise<PartnerSession | null>;
  } | null>(null);
  const upgradeInFlightMapRef = useRef<Map<string, Promise<PartnerSession | null>>>(
    new Map(),
  );
  const consumedUpgradeTokensRef = useRef<Set<string>>(new Set());
  const notApprovedTokensRef = useRef<Set<string>>(new Set());
  const workspaceInFlightRef = useRef<{
    key: string;
    epoch: number;
    promise: Promise<void>;
  } | null>(null);
  const transientVerifiedPhoneRef = useRef<{
    phone: string;
    token: string;
    verifiedAtMs: number;
  } | null>(null);

  const getActiveAuthSignal = useCallback((): AbortSignal | undefined => {
    if (typeof AbortController === 'undefined') {
      return undefined;
    }
    if (
      !authAbortControllerRef.current ||
      authAbortControllerRef.current.signal.aborted
    ) {
      authAbortControllerRef.current = new AbortController();
    }
    return authAbortControllerRef.current.signal;
  }, [
    previewAvailabilityByNannyId,
  ]);

  const bumpSessionEpochAndAbort = useCallback(() => {
    sessionEpochRef.current += 1;
    try {
      authAbortControllerRef.current?.abort();
    } catch {
      // Ignore abort errors
    }
    authAbortControllerRef.current =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    refreshInFlightRef.current = null;
    workspaceInFlightRef.current = null;
    upgradeInFlightMapRef.current.clear();
    consumedUpgradeTokensRef.current.clear();
    notApprovedTokensRef.current.clear();
  }, [
    previewAvailabilityByNannyId,
  ]);

  const showBanner = useCallback(
    (tone: 'success' | 'error' | 'info', text: string) => {
      setBannerMessage({ tone, text });
    },
    [],
  );

  const clearBanner = useCallback(() => setBannerMessage(null), []);
  const clearLocationNotice = useCallback(() => setLocationNotice(null), []);
  const openVerificationCentre = useCallback(
    () => setVerificationModalVisible(true),
    [],
  );
  const closeVerificationCentre = useCallback(
    () => setVerificationModalVisible(false),
    [],
  );
  const openNotificationsCentre = useCallback(
    () => setNotificationsModalVisible(true),
    [],
  );
  const closeNotificationsCentre = useCallback(
    () => setNotificationsModalVisible(false),
    [],
  );
  const openPaymentsModal = useCallback(
    (tab: 'OVERVIEW' | 'EARNINGS' | 'HISTORY' = 'OVERVIEW') => {
      setPaymentsInitialTab(tab);
      setPaymentsModalVisible(true);
    },
    [],
  );
  const closePaymentsModal = useCallback(
    () => setPaymentsModalVisible(false),
    [],
  );
  const openSubscriptionModal = useCallback(
    () => setSubscriptionModalVisible(true),
    [],
  );
  const closeSubscriptionModal = useCallback(
    () => setSubscriptionModalVisible(false),
    [],
  );
  const openAvailabilityModal = useCallback(
    () => setAvailabilityModalVisible(true),
    [],
  );
  const closeAvailabilityModal = useCallback(
    () => setAvailabilityModalVisible(false),
    [],
  );
  const openReviewsModal = useCallback(() => setReviewsModalVisible(true), []);
  const closeReviewsModal = useCallback(
    () => setReviewsModalVisible(false),
    [],
  );

  const persistSessionState = useCallback(
    async (nextSession: PartnerSession, expectedEpoch?: number) => {
      if (
        (typeof expectedEpoch === 'number' &&
          sessionEpochRef.current !== expectedEpoch) ||
        signingOutRef.current
      ) {
        throw new PartnerApiError(
          'REQUEST_ABORTED',
          'Session changed before credentials could be saved.',
        );
      }
      await secureAuthStorage.saveSession(nextSession);
      if (
        (typeof expectedEpoch === 'number' &&
          sessionEpochRef.current !== expectedEpoch) ||
        signingOutRef.current
      ) {
        await secureAuthStorage.clearSession().catch(() => {});
        throw new PartnerApiError(
          'REQUEST_ABORTED',
          'Session changed during persistence.',
        );
      }
      setSession(nextSession);
    },
    [],
  );

  const resetPrivateInMemoryState = useCallback(() => {
    isDemoSwitcherActiveRef.current = false;
    setSession(null);
    setSessionUpgradeState('idle');
    setSessionUpgradeError(null);
    setPendingSignup(null);
    setProfile(null);
    setEnquiries([]);
    setUpcomingSessions([]);
    setManagedBookings([]);
    setIncidents([]);
    setNotifications([]);
    setPayments(null);
    setWorkspaceError(null);
    setAvailabilityError(null);
    setLocationNotice(null);
    setActiveSessionBookingId(null);
    setPendingCheckInOtpBookingId(null);
    setVerificationModalVisible(false);
    setHighlightedVerificationDocType(null);
    setNotificationsModalVisible(false);
    setPaymentsModalVisible(false);
    setSubscriptionModalVisible(false);
    setAvailabilityModalVisible(false);
    setReviewsModalVisible(false);
    setSelectedEnquiryIdFromNav(null);
    setInFlightEnquiryIds({});
  }, [
    previewAvailabilityByNannyId,
  ]);

  const clearAccountStorageAndCaches = useCallback(
    async (targetSession: PartnerSession | null) => {
      transientVerifiedPhoneRef.current = null;
      bumpSessionEpochAndAbort();
      realtimeChannel.stop();
      try {
        getPartnerGateway(targetSession).clearCache?.(targetSession?.partnerId);
      } catch {
        // Ignore gateway cache clear errors
      }
      if (typeof clearPendingKycQueue === 'function') {
        try {
          clearPendingKycQueue();
        } catch {
          // Ignore queue clear errors
        }
      }

      await Promise.all([
        secureAuthStorage.clearSession(),
        ...(typeof localPreferenceStorage.clearPartnerPrivateCache === 'function'
          ? [
              localPreferenceStorage
                .clearPartnerPrivateCache(targetSession?.partnerId)
                .catch(() => {}),
            ]
          : []),
        ...(typeof localPreferenceStorage.clearPendingSignup === 'function'
          ? [localPreferenceStorage.clearPendingSignup().catch(() => {})]
          : []),
      ]);
      resetPrivateInMemoryState();
    },
    [bumpSessionEpochAndAbort, resetPrivateInMemoryState],
  );

  const clearLocalSessionState = useCallback(
    async (
      targetSession: PartnerSession | null,
      banner?: { tone: 'info' | 'error'; text: string },
    ) => {
      await clearAccountStorageAndCaches(targetSession);
      await localPreferenceStorage.markOnboardingSeen().catch(() => {});
      setAuthMode('LOGIN');
      setPhase('AUTH');
      if (banner) {
        showBanner(banner.tone, banner.text);
      }
    },
    [clearAccountStorageAndCaches, showBanner],
  );

  const tryRefreshSession = useCallback(
    async (expiredSession: PartnerSession): Promise<PartnerSession | null> => {
      if (
        signingOutRef.current ||
        expiredSession.mode !== 'LIVE' ||
        !expiredSession.refreshToken
      ) {
        return null;
      }

      const epochAtStart = sessionEpochRef.current;
      const existingRefresh = refreshInFlightRef.current;
      if (
        existingRefresh &&
        existingRefresh.refreshToken === expiredSession.refreshToken &&
        existingRefresh.epoch === epochAtStart
      ) {
        return existingRefresh.promise;
      }

      let refreshPromise!: Promise<PartnerSession | null>;
      refreshPromise = (async (): Promise<PartnerSession | null> => {
        try {
          const client = new PartnerHttpClient();
          const res = await client.request<{
            token?: string;
            accessToken?: string;
            refreshToken?: string;
            sessionId?: string;
            isOnboardingToken?: boolean;
            pendingApproval?: boolean;
            draft?: boolean;
            applicationStatus?: string;
            application?: { status?: string };
          }>(LIVE_API_PATHS.nannyAuth.refresh, {
            method: 'POST',
            body: { refreshToken: expiredSession.refreshToken },
            timeoutMs: 6000,
            signal: getActiveAuthSignal(),
          });

          if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
            return null;
          }

          const nextToken = res.token || res.accessToken;
          if (!nextToken) {
            return null;
          }

          const nextIsOnboarding =
            typeof res.isOnboardingToken === 'boolean' ||
            res.pendingApproval === true ||
            res.draft === true
              ? resolveIsOnboardingToken(res)
              : expiredSession.isOnboardingToken;

          const refreshed: PartnerSession = {
            ...expiredSession,
            accessToken: nextToken,
            refreshToken: res.refreshToken || expiredSession.refreshToken,
            sessionId: res.sessionId || expiredSession.sessionId,
            isOnboardingToken: nextIsOnboarding,
            expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
          };
          await persistSessionState(refreshed, epochAtStart);
          return refreshed;
        } catch (refreshErr) {
          if (
            refreshErr instanceof PartnerApiError &&
            refreshErr.code === 'REQUEST_ABORTED'
          ) {
            return null;
          }
          if (isRecoverableNetworkError(refreshErr)) {
            throw refreshErr;
          }
          return null;
        } finally {
          if (refreshInFlightRef.current?.promise === refreshPromise) {
            refreshInFlightRef.current = null;
          }
        }
      })();

      refreshInFlightRef.current = {
        refreshToken: expiredSession.refreshToken,
        epoch: epochAtStart,
        promise: refreshPromise,
      };
      return refreshPromise;
    },
    [getActiveAuthSignal, persistSessionState],
  );

  const performSessionUpgrade = useCallback(
    async (onboardingSession: PartnerSession): Promise<PartnerSession | null> => {
      if (
        signingOutRef.current ||
        onboardingSession.mode !== 'LIVE' ||
        !onboardingSession.isOnboardingToken ||
        !onboardingSession.accessToken
      ) {
        return null;
      }

      const epochAtStart = sessionEpochRef.current;
      const tokenKey = onboardingSession.accessToken;
      const existingInFlight = upgradeInFlightMapRef.current.get(tokenKey);
      if (existingInFlight) {
        return existingInFlight;
      }

      if (consumedUpgradeTokensRef.current.has(tokenKey)) {
        setSessionUpgradeState('relogin_required');
        setSessionUpgradeError(APPROVED_RELOGIN_MESSAGE);
        return null;
      }

      const gateway = getPartnerGateway(onboardingSession);
      if (!gateway.upgradeOnboardingSession) {
        return null;
      }

      consumedUpgradeTokensRef.current.add(tokenKey);
      setSessionUpgradeState('upgrading');
      setSessionUpgradeError(null);

      const upgradePromise = (async (): Promise<PartnerSession | null> => {
        try {
          const result = await gateway.upgradeOnboardingSession!(onboardingSession);
          if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
            return null;
          }
          const upgradedSession: PartnerSession = {
            ...result.session,
            isOnboardingToken: result.applicationStatus !== 'verified',
          };
          await persistSessionState(upgradedSession, epochAtStart);

          // Re-fetch GET /api/v1/nanny/me (workspace snapshot) using the new access token
          const upgradedGateway = getPartnerGateway(upgradedSession);
          const refreshedSnap = await upgradedGateway.fetchWorkspace(upgradedSession);
          if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
            return null;
          }
          setProfile(refreshedSnap.profile);
          setEnquiries(refreshedSnap.enquiries);
          setUpcomingSessions(refreshedSnap.upcomingSessions);
          setManagedBookings(refreshedSnap.managedBookings || []);
          setIncidents(refreshedSnap.incidents);
          setNotifications(refreshedSnap.notifications);
          setPayments(refreshedSnap.payments);

          setSessionUpgradeState('idle');
          setSessionUpgradeError(null);
          return upgradedSession;
        } catch (err) {
          if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
            return null;
          }
          if (isNannyNotApprovedError(err)) {
            // Token was not consumed because backend rejected with NANNY_PROFILE_NOT_APPROVED
            consumedUpgradeTokensRef.current.delete(tokenKey);
            notApprovedTokensRef.current.add(tokenKey);
            setSessionUpgradeState('not_approved');
            setSessionUpgradeError(NANNY_NOT_APPROVED_MESSAGE);
            return null;
          }
          // Ambiguous timeout, network error, or consumed/invalid token -> guide nanny to sign in again without blind retry
          setSessionUpgradeState('relogin_required');
          setSessionUpgradeError(APPROVED_RELOGIN_MESSAGE);
          return null;
        } finally {
          upgradeInFlightMapRef.current.delete(tokenKey);
        }
      })();

      upgradeInFlightMapRef.current.set(tokenKey, upgradePromise);
      return upgradePromise;
    },
    [persistSessionState],
  );

  const runWithSessionUpgrade = useCallback(
    async <T,>(
      action: (
        activeSession: PartnerSession,
        gateway: PartnerBackendGateway,
      ) => Promise<T>,
    ): Promise<T> => {
      if (!session || signingOutRef.current) {
        throw new PartnerApiError('UNAUTHORIZED', 'Please sign in again.', {
          status: 401,
        });
      }
      const epochAtStart = sessionEpochRef.current;
      try {
        return await action(session, getPartnerGateway(session));
      } catch (err) {
        if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
          throw new PartnerApiError('REQUEST_ABORTED', 'Session changed.', {
            retryable: false,
          });
        }
        // Only refresh on 401/UNAUTHORIZED — never refresh on 403, 400, 422, 429, or 5xx
        if (err instanceof PartnerApiError && err.code === 'UNAUTHORIZED') {
          let refreshed: PartnerSession | null = null;
          try {
            refreshed = await tryRefreshSession(session);
          } catch (refreshErr) {
            if (isRecoverableNetworkError(refreshErr)) {
              throw refreshErr;
            }
            refreshed = null;
          }
          if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
            throw new PartnerApiError('REQUEST_ABORTED', 'Session changed.', {
              retryable: false,
            });
          }
          if (refreshed) {
            try {
              return await action(refreshed, getPartnerGateway(refreshed));
            } catch (retryErr) {
              if (
                retryErr instanceof PartnerApiError &&
                retryErr.code === 'UNAUTHORIZED' &&
                sessionEpochRef.current === epochAtStart &&
                !signingOutRef.current
              ) {
                await clearLocalSessionState(refreshed, {
                  tone: 'error',
                  text: 'Session expired. Please sign in again.',
                });
              }
              throw retryErr;
            }
          }
          await clearLocalSessionState(session, {
            tone: 'error',
            text: 'Session expired. Please sign in again.',
          });
          throw err;
        }
        if (!isOnboardingScopeError(err)) {
          throw err;
        }
        // Only trigger upgrade when current session is known to be onboarding AND latest application status is verified
        if (!session.isOnboardingToken) {
          setSessionUpgradeState('relogin_required');
          setSessionUpgradeError(APPROVED_RELOGIN_MESSAGE);
          throw new PartnerApiError('FORBIDDEN_ROLE', APPROVED_RELOGIN_MESSAGE, {
            status: 403,
            backendCode: 'ONBOARDING_SESSION_LIMITED',
          });
        }

        const latestGateway = getPartnerGateway(session);
        let latestSnap: PartnerWorkspaceSnapshot | null = null;
        try {
          latestSnap = await latestGateway.fetchWorkspace(session);
          if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
            throw new PartnerApiError('REQUEST_ABORTED', 'Session changed.');
          }
          setProfile(latestSnap.profile);
        } catch (workspaceErr) {
          if (
            workspaceErr instanceof PartnerApiError &&
            workspaceErr.code === 'UNAUTHORIZED' &&
            sessionEpochRef.current === epochAtStart &&
            !signingOutRef.current
          ) {
            await clearLocalSessionState(session, {
              tone: 'error',
              text: 'Session expired. Please sign in again.',
            });
            throw workspaceErr;
          }
          latestSnap = null;
        }

        const latestVerified = latestSnap
          ? isProfileVerified(latestSnap.profile)
          : isProfileVerified(profile);
        if (!latestVerified) {
          setSessionUpgradeState('not_approved');
          setSessionUpgradeError(NANNY_NOT_APPROVED_MESSAGE);
          throw new PartnerApiError('FORBIDDEN_ROLE', NANNY_NOT_APPROVED_MESSAGE, {
            status: 403,
            backendCode: 'NANNY_PROFILE_NOT_APPROVED',
          });
        }

        const upgraded = await performSessionUpgrade(session);
        if (
          upgraded &&
          !upgraded.isOnboardingToken &&
          sessionEpochRef.current === epochAtStart &&
          !signingOutRef.current
        ) {
          return action(upgraded, getPartnerGateway(upgraded));
        }

        throw new PartnerApiError('FORBIDDEN_ROLE', APPROVED_RELOGIN_MESSAGE, {
          status: 403,
          backendCode: 'ONBOARDING_SESSION_LIMITED',
        });
      }
    },
    [
      session,
      profile,
      tryRefreshSession,
      clearLocalSessionState,
      performSessionUpgrade,
    ],
  );

  const loadWorkspaceForSession = useCallback(
    async (activeSession: PartnerSession, routeOnLoad = false) => {
      if (signingOutRef.current) {
        return;
      }
      if (
        developmentPreviewEnabledRef.current &&
        isDemoSwitcherActiveRef.current &&
        activeSession.mode === 'DEMO'
      ) {
        if (!profileRef.current) {
          selectPreviewNannyRef.current?.(
            selectedPreviewNannyIdRef.current || 'preview-lakshmi',
          );
        }
        if (routeOnLoad) {
          setPhase('MAIN');
        }
        return;
      }
      const epochAtStart = sessionEpochRef.current;
      const requestKey = `${activeSession.partnerId}:${activeSession.accessToken}`;
      if (
        !routeOnLoad &&
        workspaceInFlightRef.current?.key === requestKey &&
        workspaceInFlightRef.current?.epoch === epochAtStart
      ) {
        return workspaceInFlightRef.current.promise;
      }

      const runLoad = async () => {
        setIsLoadingWorkspace(true);
        setWorkspaceError(null);
        let workingSession = activeSession;
        try {
          if (activeSession.mode === 'DEMO') {
            const savedProfile =
              await localPreferenceStorage.loadPartnerProfile(
                activeSession.partnerId,
              );
            if (savedProfile) {
              demoSandboxGateway.hydrateProfile(savedProfile);
            }
          }
          let snap: PartnerWorkspaceSnapshot;
          try {
            const gateway = getPartnerGateway(workingSession);
            snap = await gateway.fetchWorkspace(workingSession);
          } catch (firstErr) {
            if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
              return;
            }
            if (
              firstErr instanceof PartnerApiError &&
              firstErr.code === 'UNAUTHORIZED'
            ) {
              const refreshed = await tryRefreshSession(workingSession);
              if (refreshed) {
                workingSession = refreshed;
                const retryGateway = getPartnerGateway(workingSession);
                snap = await retryGateway.fetchWorkspace(workingSession);
              } else {
                throw firstErr;
              }
            } else {
              throw firstErr;
            }
          }

          if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
            return;
          }

          setProfile(snap.profile);
          setEnquiries(snap.enquiries);
          setUpcomingSessions(snap.upcomingSessions);
          setManagedBookings(snap.managedBookings || []);
          setIncidents(snap.incidents);
          setNotifications(snap.notifications);
          setPayments(snap.payments);

          const verifiedNow = isProfileVerified(snap.profile);
          if (workingSession.mode === 'LIVE' && workingSession.isOnboardingToken) {
            if (!verifiedNow) {
              notApprovedTokensRef.current.delete(workingSession.accessToken);
              setSessionUpgradeState('idle');
              setSessionUpgradeError(null);
            } else if (
              !consumedUpgradeTokensRef.current.has(workingSession.accessToken) &&
              !notApprovedTokensRef.current.has(workingSession.accessToken)
            ) {
              const upgraded = await performSessionUpgrade(workingSession);
              if (upgraded) {
                workingSession = upgraded;
              }
            } else if (
              consumedUpgradeTokensRef.current.has(workingSession.accessToken)
            ) {
              setSessionUpgradeState('relogin_required');
              setSessionUpgradeError(APPROVED_RELOGIN_MESSAGE);
            }
          } else {
            setSessionUpgradeState('idle');
            setSessionUpgradeError(null);
          }

          if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
            return;
          }

          if (routeOnLoad) {
            setPhase(resolveAuthenticatedPhase(snap.profile));
          } else if (!isRegistrationCompleteAndSubmitted(snap.profile)) {
            setPhase(prev => (prev === 'MAIN' ? 'REGISTRATION' : prev));
          }
        } catch (err) {
          if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
            return;
          }
          const message = getSafeErrorMessage(
            err,
            'Unable to load workspace right now.',
          );
          setWorkspaceError(message);
          if (isSessionRevokedOrExpiredError(err)) {
            await clearLocalSessionState(workingSession, {
              tone: 'error',
              text: 'Session expired. Please sign in again.',
            });
          } else if (routeOnLoad) {
            setPhase(resolveAuthenticatedPhase(profileRef.current));
          }
        } finally {
          if (
            workspaceInFlightRef.current?.key === requestKey &&
            workspaceInFlightRef.current?.epoch === epochAtStart
          ) {
            workspaceInFlightRef.current = null;
          }
          if (sessionEpochRef.current === epochAtStart && !signingOutRef.current) {
            setIsLoadingWorkspace(false);
          }
        }
      };

      const promise = runLoad();
      workspaceInFlightRef.current = { key: requestKey, epoch: epochAtStart, promise };
      return promise;
    },
    [tryRefreshSession, performSessionUpgrade, clearLocalSessionState],
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [seenOnboarding, savedSession, savedPrefsJson] = await Promise.all([
          localPreferenceStorage.hasSeenOnboarding(),
          secureAuthStorage.loadSession(),
          localPreferenceStorage.loadNotificationPrefs(),
        ]);

        if (!mounted) {
          return;
        }

        if (savedPrefsJson) {
          try {
            setNotificationPrefs({
              ...DEFAULT_NOTIFICATION_PREFS,
              ...JSON.parse(savedPrefsJson),
            });
          } catch {
            // Keep default notification preferences
          }
        }

        if (savedSession) {
          setSession(savedSession);
          await loadWorkspaceForSession(savedSession, true);
        } else {
          if (typeof localPreferenceStorage.clearPendingSignup === 'function') {
            await localPreferenceStorage.clearPendingSignup().catch(() => {});
          }
          setPhase(seenOnboarding ? 'AUTH' : 'ONBOARDING');
        }
      } catch {
        if (mounted) {
          setPhase('AUTH');
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [loadWorkspaceForSession]);

  const shouldConnectLiveSocket = Boolean(
    session &&
      (session.mode === 'DEMO' ||
        (isProfileVerified(profile) &&
          !session.isOnboardingToken &&
          profile?.accountActive !== false)),
  );

  useEffect(() => {
    if (!session) {
      realtimeChannel.stop();
      return;
    }

    const unsubState = realtimeChannel.subscribeState(setConnectionState);
    const unsubEvents = realtimeChannel.subscribeEvents(() => {
      loadWorkspaceForSession(session, false);
    });
    realtimeChannel.start(session, {
      enableSocket: shouldConnectLiveSocket,
      onAuthFailure: async () => {
        if (session.mode !== 'LIVE') {
          return false;
        }
        const refreshed = await tryRefreshSession(session);
        return Boolean(refreshed);
      },
    });

    return () => {
      unsubState();
      unsubEvents();
      realtimeChannel.stop();
    };
  }, [session, shouldConnectLiveSocket, tryRefreshSession, loadWorkspaceForSession]);

  useEffect(() => {
    if (!session || session.mode !== 'LIVE') {
      return;
    }
    let unsubscribeOnMessage: (() => void) | undefined;
    let unsubscribeTokenRefresh: (() => void) | undefined;
    let unsubscribeOpenedApp: (() => void) | undefined;

    const handleNotificationTap = async (
      remoteMessage: {
        data?: Record<string, unknown>;
        notification?: { title?: string; body?: string };
      } | null,
    ) => {
      if (!remoteMessage) {
        return;
      }
      const docTypeRaw =
        remoteMessage.data?.affectedDocType ||
        remoteMessage.data?.docType ||
        remoteMessage.data?.documentType;
      if (typeof docTypeRaw === 'string' && docTypeRaw.trim()) {
        setHighlightedVerificationDocType(docTypeRaw.trim());
      }
      setVerificationModalVisible(true);
      await loadWorkspaceForSession(session, false);
    };

    (async () => {
      try {
        const messagingModule = require('@react-native-firebase/messaging');
        const msgInstance = messagingModule.getMessaging();
        unsubscribeOnMessage = messagingModule.onMessage(
          msgInstance,
          async (remoteMessage: {
            notification?: { title?: string; body?: string };
            data?: Record<string, unknown>;
          }) => {
            const title = remoteMessage.notification?.title;
            const body = remoteMessage.notification?.body;
            if (title || body) {
              showBanner('info', [title, body].filter(Boolean).join(': '));
            }
            await loadWorkspaceForSession(session, false);
          },
        );
        if (typeof messagingModule.onTokenRefresh === 'function') {
          unsubscribeTokenRefresh = messagingModule.onTokenRefresh(
            msgInstance,
            async (refreshedToken: string) => {
              if (!refreshedToken) {
                return;
              }
              const gateway = getPartnerGateway(session);
              await gateway.registerPushToken?.(session, refreshedToken).catch(() => {});
            },
          );
        }
        if (typeof messagingModule.onNotificationOpenedApp === 'function') {
          unsubscribeOpenedApp = messagingModule.onNotificationOpenedApp(
            msgInstance,
            (remoteMessage: { data?: Record<string, unknown> } | null) => {
              void handleNotificationTap(remoteMessage);
            },
          );
        }
        if (typeof messagingModule.getInitialNotification === 'function') {
          const initialMsg = await messagingModule.getInitialNotification(msgInstance);
          if (initialMsg) {
            await handleNotificationTap(initialMsg as { data?: Record<string, unknown> });
          }
        }
      } catch {
        // Ignore when Firebase Messaging is unavailable
      }
    })();
    return () => {
      unsubscribeOnMessage?.();
      unsubscribeTokenRefresh?.();
      unsubscribeOpenedApp?.();
    };
  }, [session, loadWorkspaceForSession, showBanner]);

  // Re-sync requests & expiry when returning from background
  useEffect(() => {
    if (!session || phase !== 'MAIN') {
      return;
    }
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        loadWorkspaceForSession(session, false);
      }
    });
    return () => sub.remove();
  }, [session, phase, loadWorkspaceForSession]);

  const completeOnboarding = useCallback(
    async (target: 'GET_STARTED' | 'LOGIN' = 'GET_STARTED') => {
      await localPreferenceStorage.markOnboardingSeen();
      setAuthMode(target === 'GET_STARTED' ? 'SIGNUP' : 'LOGIN');
      setPhase('AUTH');
    },
    [],
  );

  const checkRegistrationAvailability = useCallback(
    async (params: {
      fullName: string;
      phone: string;
      email: string;
      password?: string;
    }) => {
      const gateway = getPartnerGateway(null);
      if (gateway.checkRegistrationAvailability) {
        await gateway.checkRegistrationAvailability(params);
      }
    },
    [],
  );

  const requestOtp = useCallback(
    async (phone: string, purpose?: 'login' | 'register') => {
      const gateway = getPartnerGateway(null);
      return gateway.requestOtp(phone, purpose);
    },
    [],
  );

  const loginWithPassword = useCallback(
    async (phoneOrEmail: string, password: string) => {
      const gateway = getPartnerGateway(null);
      let nextSession: PartnerSession;
      if (gateway.loginWithPassword) {
        const res = await gateway.loginWithPassword(phoneOrEmail, password);
        if (res.requiresOtp) {
          return {
            requiresOtp: true,
            challengeId: res.challengeId,
            phone: res.phone,
            message: res.message,
          };
        }
        nextSession = res.session;
      } else {
        const client = new PartnerHttpClient();
        const res = await client.request<{
          token?: string;
          accessToken?: string;
          refreshToken?: string;
          sessionId?: string;
          requiresOtp?: boolean;
          mfaRequired?: boolean;
          challengeId?: string;
          message?: string;
          isOnboardingToken?: boolean;
          pendingApproval?: boolean;
          draft?: boolean;
          applicationStatus?: string;
          application?: { status?: string };
          user?: {
            id?: string;
            phone?: string;
            email?: string;
            fullName?: string;
            name?: string;
            role?: string;
          };
        }>(LIVE_API_PATHS.partnerAuth.login, {
          method: 'POST',
          body: { phoneOrEmail: phoneOrEmail.trim(), password },
        });

        if (
          (res.requiresOtp || res.mfaRequired) &&
          res.challengeId &&
          !res.token &&
          !res.accessToken
        ) {
          return {
            requiresOtp: true,
            challengeId: res.challengeId,
            phone: res.user?.phone,
            message: res.message,
          };
        }

        const token = res.token || res.accessToken;
        if (!token) {
          throw new PartnerApiError(
            'UNAUTHORIZED',
            'Login failed: no access token returned.',
            { status: 401 },
          );
        }

        nextSession = {
          partnerId: res.user?.id || `nanny-${Date.now()}`,
          phone: res.user?.phone || phoneOrEmail.trim(),
          accessToken: token,
          refreshToken: res.refreshToken || '',
          sessionId: res.sessionId,
          role: 'PARTNER_NANNY',
          expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
          mode: 'LIVE',
          isOnboardingToken: resolveIsOnboardingToken(res),
          user: res.user
            ? {
                id: res.user.id || '',
                name: res.user.fullName || res.user.name,
                email: res.user.email,
                phone: res.user.phone,
                role: 'nanny',
              }
            : undefined,
        };
      }

      // Clear any previous nanny account session/caches atomically before installing the new session
      await clearAccountStorageAndCaches(session);
      const installEpoch = sessionEpochRef.current;
      try {
        await localPreferenceStorage.markOnboardingSeen();
        await persistSessionState(nextSession, installEpoch);
      } catch (persistErr) {
        await clearAccountStorageAndCaches(nextSession);
        throw persistErr;
      }
      await flushPendingKycUploads(nextSession.accessToken).catch(() => {});
      await loadWorkspaceForSession(nextSession, true);
      showBanner('success', 'Signed in successfully.');
    },
    [
      session,
      clearAccountStorageAndCaches,
      persistSessionState,
      loadWorkspaceForSession,
      showBanner,
    ],
  );

  const loginWithGoogle = useCallback(
    async (idToken: string, mode: 'login' | 'signup' = 'login') => {
      const gateway = getPartnerGateway(null);
      let nextSession: PartnerSession | null = null;
      if (gateway.loginWithGoogleIdToken) {
        const res = await gateway.loginWithGoogleIdToken(idToken, mode);
        if (res.needsRegistration) {
          return {
            needsRegistration: true,
            googleSignupToken: res.googleSignupToken,
            name: res.name,
            email: res.email,
          };
        }
        if (res.requiresOtp) {
          return {
            requiresOtp: true,
            challengeId: res.challengeId,
            phone: res.phone,
            message: res.message,
          };
        }
        nextSession = res.session;
      } else {
        const client = new PartnerHttpClient();
        const res = await client.request<{
          token?: string;
          accessToken?: string;
          refreshToken?: string;
          sessionId?: string;
          requiresOtp?: boolean;
          mfaRequired?: boolean;
          challengeId?: string;
          message?: string;
          isOnboardingToken?: boolean;
          pendingApproval?: boolean;
          draft?: boolean;
          applicationStatus?: string;
          application?: { status?: string };
          needsRegistration?: boolean;
          googleSignupToken?: string;
          user?: {
            id?: string;
            phone?: string;
            fullName?: string;
            name?: string;
            email?: string;
          };
        }>(LIVE_API_PATHS.partnerAuth.googleIdToken, {
          method: 'POST',
          body: { credential: idToken, mode },
        });

        if (res.needsRegistration && !res.token && !res.accessToken) {
          return {
            needsRegistration: true,
            googleSignupToken: res.googleSignupToken,
            name: res.user?.fullName || res.user?.name,
            email: res.user?.email,
          };
        }

        if (
          (res.requiresOtp || res.mfaRequired) &&
          res.challengeId &&
          !res.token &&
          !res.accessToken
        ) {
          return {
            requiresOtp: true,
            challengeId: res.challengeId,
            phone: res.user?.phone,
            message: res.message,
          };
        }

        const token = res.token || res.accessToken;
        if (!token) {
          throw new PartnerApiError(
            'SERVER_ERROR',
            'Google login failed: no access token returned.',
          );
        }

        nextSession = {
          partnerId: res.user?.id || `google-${Date.now()}`,
          phone: res.user?.phone || '',
          accessToken: token,
          refreshToken: res.refreshToken || '',
          sessionId: res.sessionId,
          role: 'PARTNER_NANNY',
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          mode: 'LIVE',
          isOnboardingToken: resolveIsOnboardingToken(res),
          user: res.user
            ? {
                id: res.user.id || '',
                name: res.user.fullName || res.user.name,
                email: res.user.email,
                phone: res.user.phone,
                role: 'nanny',
              }
            : undefined,
        };
      }

      await clearAccountStorageAndCaches(session);
      const installEpoch = sessionEpochRef.current;
      try {
        await localPreferenceStorage.markOnboardingSeen();
        await persistSessionState(nextSession, installEpoch);
      } catch (persistErr) {
        await clearAccountStorageAndCaches(nextSession);
        throw persistErr;
      }
      await flushPendingKycUploads(nextSession.accessToken).catch(() => {});
      await loadWorkspaceForSession(nextSession, true);
      showBanner('success', 'Signed in with Google.');
    },
    [
      session,
      clearAccountStorageAndCaches,
      persistSessionState,
      loadWorkspaceForSession,
      showBanner,
    ],
  );

  const verifyOtp = useCallback(
    async (
      phone: string,
      otp: string,
      challengeId: string,
      options?: {
        mode?: 'login' | 'signup';
        purpose?: 'login' | 'register';
        name?: string;
        email?: string;
        city?: string;
        locality?: string;
        password?: string;
        googleSignupToken?: string;
      },
    ) => {
      const gateway = getPartnerGateway(null);
      const isRegisterPurpose =
        options?.purpose === 'register' || options?.mode === 'signup';

      // Reuse transient verified phoneVerificationToken only in memory on 5xx retry
      const cachedVerified = transientVerifiedPhoneRef.current;
      let phoneVerificationToken =
        isRegisterPurpose &&
        cachedVerified &&
        cachedVerified.phone === phone &&
        Date.now() - cachedVerified.verifiedAtMs < 29 * 60 * 1000
          ? cachedVerified.token
          : undefined;

      let res: Awaited<ReturnType<typeof gateway.verifyOtp>> | null = null;
      if (!phoneVerificationToken) {
        res = await gateway.verifyOtp({
          phone,
          otp,
          challengeId,
          mode: options?.mode,
          purpose: options?.purpose,
          name: options?.name,
          email: options?.email,
          city: options?.city,
          locality: options?.locality,
        });
        await localPreferenceStorage.markOnboardingSeen();
        phoneVerificationToken = res.phoneVerificationToken;
        if (isRegisterPurpose && phoneVerificationToken) {
          transientVerifiedPhoneRef.current = {
            phone,
            token: phoneVerificationToken,
            verifiedAtMs: Date.now(),
          };
        }
      }

      // Immediately create draft account (`submitApplication: false`) on backend and store returned onboarding token in Keychain/Keystore
      if (
        isRegisterPurpose &&
        phoneVerificationToken &&
        !res?.session?.accessToken
      ) {
        if (
          gateway.registerDraftAccount &&
          options?.name?.trim() &&
          options?.email?.trim() &&
          (options?.password || options?.googleSignupToken)
        ) {
          const draftRes = await gateway.registerDraftAccount({
            fullName: options.name.trim(),
            email: options.email.trim(),
            phone,
            password: options.password,
            googleSignupToken: options.googleSignupToken,
            phoneVerificationToken,
            submitApplication: false,
          });
          transientVerifiedPhoneRef.current = null;
          setPendingSignup(null);
          if (typeof localPreferenceStorage.clearPendingSignup === 'function') {
            await localPreferenceStorage.clearPendingSignup().catch(() => {});
          }
          await clearAccountStorageAndCaches(session);
          const installEpoch = sessionEpochRef.current;
          try {
            await persistSessionState(draftRes.session, installEpoch);
          } catch (persistErr) {
            await clearAccountStorageAndCaches(draftRes.session);
            throw persistErr;
          }
          await loadWorkspaceForSession(draftRes.session, true);
          showBanner(
            'success',
            'Mobile verified! Your draft account is ready — complete each profile step below.',
          );
          return;
        }

        // Legacy in-memory fallback when credentials weren't supplied upfront
        const nextPending: PendingRegistrationAuth = {
          fullName: options?.name || '',
          email: options?.email || '',
          phone,
          password: options?.password,
          googleSignupToken: options?.googleSignupToken,
          phoneVerificationToken,
          phoneVerifiedAtIso: new Date().toISOString(),
        };
        setPendingSignup(nextPending);
        setPhase('REGISTRATION');
        showBanner('success', 'Mobile number verified! Complete your profile steps.');
        return;
      }

      if (!res) {
        return;
      }

      await clearAccountStorageAndCaches(session);
      const installEpoch = sessionEpochRef.current;
      try {
        await persistSessionState(res.session, installEpoch);
      } catch (persistErr) {
        await clearAccountStorageAndCaches(res.session);
        throw persistErr;
      }
      const flushResult = await flushPendingKycUploads(res.session.accessToken);
      if (flushResult.failed.length > 0) {
        showBanner(
          'error',
          `${flushResult.failed.length} document(s) failed to upload. Please retry in Your Verification.`,
        );
      }

      if (res.profile) {
        setProfile(res.profile);
      }

      if (res.applicationStatus === 'verified') {
        await loadWorkspaceForSession(res.session, true);
        return;
      }

      const overallState = res.profile?.verification?.overallState;
      const hasSubmittedOrPendingState = Boolean(
        res.profile?.profileSubmitted ||
          res.applicationStatus === 'pending' ||
          res.applicationStatus === 'correction_needed' ||
          res.applicationStatus === 'rejected' ||
          overallState === 'APPROVED' ||
          overallState === 'UNDER_REVIEW' ||
          overallState === 'ADDITIONAL_INFO_REQUIRED' ||
          overallState === 'REJECTED',
      );

      if (!hasSubmittedOrPendingState && (res.isNewPartner || !res.profile?.profileSubmitted)) {
        if (!res.profile) {
          await loadWorkspaceForSession(res.session, false);
        }
        setPhase('REGISTRATION');
        return;
      }

      if (res.applicationStatus === 'pending') {
        await loadWorkspaceForSession(res.session, true);
        showBanner(
          'info',
          'Under Super Admin verification — your profile stays hidden from parents until approved',
        );
        return;
      }

      await loadWorkspaceForSession(res.session, true);
    },
    [
      session,
      clearAccountStorageAndCaches,
      persistSessionState,
      loadWorkspaceForSession,
      showBanner,
    ],
  );

  const setDevelopmentPreviewEnabledValue = useCallback((enabled: boolean) => {
    const next = setDevelopmentPreviewEnabled(enabled);
    setDevelopmentPreviewEnabledState(next);
    developmentPreviewEnabledRef.current = next;
    if (!next) {
      isDemoSwitcherActiveRef.current = false;
    }
  }, []);

  const selectPreviewNanny = useCallback((nannyId: string) => {
    if (!isDevelopmentPreviewAvailable) {
      return;
    }
    const selected = PREVIEW_NANNIES.find(nanny => nanny.id === nannyId);
    if (!selected) {
      return;
    }
    isDemoSwitcherActiveRef.current = true;
    setSelectedPreviewNannyId(selected.id);
    selectedPreviewNannyIdRef.current = selected.id;
    const savedOnline = previewAvailabilityByNannyId[selected.id];
    const nextPreviewProfile = {
      ...selected.profile,
      profileSubmitted: true,
      isOnline: savedOnline !== undefined ? savedOnline : true,
    };
    profileRef.current = nextPreviewProfile;
    setProfile(nextPreviewProfile);
    setEnquiries(PREVIEW_REQUESTS.map(request => ({
      ...request,
      additionalServices:
        request.id === 'enq-508'
          ? [{ type: 'COOKING_ASSISTANCE', label: 'Cooking assistance' }]
          : request.id === 'enq-511'
            ? [{ type: 'LIGHT_HOUSEKEEPING', label: 'Light housekeeping' }]
            : [],
    })));
    setManagedBookings(PREVIEW_BOOKINGS);
    setNotifications(PREVIEW_NOTIFICATIONS);
    setPayments(prev => {
      if (!prev) {
        return prev;
      }
      const index = PREVIEW_NANNIES.findIndex(nanny => nanny.id === selected.id);
      const available = 426000 + Math.max(0, index) * 18500;
      return {
        ...prev,
        wallet: {
          ...prev.wallet,
          nannyId: selected.profile.id,
          availableBalancePaise: available,
          pendingEarningsPaise: 162000 + Math.max(0, index) * 9000,
          totalEarningsPaise: available + 588000 + Math.max(0, index) * 42000,
        },
      };
    });
    setDevelopmentPreviewEnabled(true);
    setDevelopmentPreviewEnabledState(true);
    developmentPreviewEnabledRef.current = true;
  }, [
    previewAvailabilityByNannyId,
  ]);

  useEffect(() => {
    selectPreviewNannyRef.current = selectPreviewNanny;
  }, [selectPreviewNanny]);

  const resetPreviewNanny = useCallback(() => {
    selectPreviewNanny('preview-lakshmi');
  }, [selectPreviewNanny]);

  const enterDemoSandbox = useCallback(
    async (preset: DemoSandboxPreset) => {
      if (isDevelopmentPreviewAvailable) {
        const nextPreview = preset === 'verified' || preset === 'unsubscribed';
        setDevelopmentPreviewEnabled(nextPreview);
        setDevelopmentPreviewEnabledState(nextPreview);
        developmentPreviewEnabledRef.current = nextPreview;
        isDemoSwitcherActiveRef.current = nextPreview;
        if (nextPreview) {
          const targetPreviewId =
            preset === 'unsubscribed' ? 'preview-meera' : 'preview-lakshmi';
          setSelectedPreviewNannyId(targetPreviewId);
          selectedPreviewNannyIdRef.current = targetPreviewId;
          selectPreviewNanny(targetPreviewId);
        }
      }
      const res = await demoSandboxGateway.enterDemoSandbox(preset);
      await clearAccountStorageAndCaches(session);
      await persistSessionState(res.session, sessionEpochRef.current);
      const flushResult = await flushPendingKycUploads(res.session.accessToken);
      if (flushResult.failed.length > 0) {
        showBanner(
          'error',
          `${flushResult.failed.length} document(s) failed to upload. Please retry in Your Verification.`,
        );
      }
      await loadWorkspaceForSession(res.session, true);
    },
    [
      session,
      clearAccountStorageAndCaches,
      persistSessionState,
      loadWorkspaceForSession,
      showBanner,
    ],
  );

  const approveCurrentDemoAccount = useCallback(async () => {
    if (!session) {
      return;
    }
    const approved = await demoSandboxGateway.approveCurrentDemoAccount(session);
    await localPreferenceStorage.savePartnerProfile(approved);
    await loadWorkspaceForSession(session, true);
  }, [session, loadWorkspaceForSession]);

  const saveProfileDraft = useCallback(
    async (draft: PartnerRegistrationDraft) => {
      if (!session) {
        if (pendingSignup) {
          await localPreferenceStorage.saveRegistrationDraft(
            pendingSignup.phone,
            draft,
          );
          showBanner('info', 'Progress saved locally on your device.');
        }
        return;
      }
      await localPreferenceStorage.saveRegistrationDraft(session.phone, draft);
      const gateway = getPartnerGateway(session);
      const updated = await gateway.saveProfileDraft(session, draft);
      await localPreferenceStorage.savePartnerProfile(updated);
      setProfile(updated);
      setPhase('MAIN');
      showBanner('info', 'Profile draft saved. Continue anytime from Home.');
    },
    [session, pendingSignup, showBanner],
  );

  const reverifySignupPhoneOtp = useCallback(
    async (otp: string, challengeId: string) => {
      if (!pendingSignup) {
        throw new Error('No pending signup session found.');
      }
      const gateway = getPartnerGateway(null);
      const res = await gateway.verifyOtp({
        phone: pendingSignup.phone,
        otp,
        challengeId,
        mode: 'signup',
        purpose: 'register',
      });
      if (!res.phoneVerificationToken) {
        throw new Error('Phone re-verification did not return a verification token.');
      }
      const refreshedPending: PendingRegistrationAuth = {
        ...pendingSignup,
        phoneVerificationToken: res.phoneVerificationToken,
        phoneVerifiedAtIso: new Date().toISOString(),
      };
      setPendingSignup(refreshedPending);
      if (typeof localPreferenceStorage.savePendingSignup === 'function') {
        await localPreferenceStorage.savePendingSignup(refreshedPending);
      }
      showBanner('success', 'Phone verification refreshed for 30 minutes.');
    },
    [pendingSignup, showBanner],
  );

  const cancelPendingSignup = useCallback(async () => {
    setPendingSignup(null);
    if (typeof localPreferenceStorage.clearPendingSignup === 'function') {
      await localPreferenceStorage.clearPendingSignup().catch(() => {});
    }
    setAuthMode('LOGIN');
    setPhase('AUTH');
  }, [
    previewAvailabilityByNannyId,
  ]);

  const submitFullRegistration = useCallback(
    async (
      params: Omit<
        RegisterPartnerParams,
        'phone' | 'phoneVerificationToken' | 'password' | 'googleSignupToken'
      >,
    ) => {
      if (!pendingSignup) {
        throw new Error('Please sign up and verify your mobile number first.');
      }
      const verifiedMs = new Date(pendingSignup.phoneVerifiedAtIso).getTime();
      if (Number.isFinite(verifiedMs) && Date.now() - verifiedMs > 29 * 60 * 1000) {
        throw new Error(
          'Your 30-minute phone verification token has expired. Please re-verify OTP before submitting.',
        );
      }
      if (!pendingSignup.password && !pendingSignup.googleSignupToken) {
        throw new Error(
          'Please sign up with a password or Google account before submitting.',
        );
      }

      const gateway = getPartnerGateway(null);
      if (!gateway.registerPartner) {
        throw new Error('Registration endpoint is not configured in this build.');
      }

      const result = await gateway.registerPartner({
        ...params,
        fullName: params.fullName.trim() || pendingSignup.fullName,
        email: params.email?.trim() || pendingSignup.email,
        phone: pendingSignup.phone,
        password: pendingSignup.password,
        googleSignupToken: pendingSignup.googleSignupToken,
        phoneVerificationToken: pendingSignup.phoneVerificationToken,
      });

      const phoneToClear = pendingSignup.phone;
      const fallbackPassword = pendingSignup.password;
      setPendingSignup(null);
      if (typeof localPreferenceStorage.clearPendingSignup === 'function') {
        await localPreferenceStorage.clearPendingSignup().catch(() => {});
      }
      await localPreferenceStorage.clearRegistrationDraft(phoneToClear);

      if (result.session?.accessToken) {
        await clearAccountStorageAndCaches(session);
        const installEpoch = sessionEpochRef.current;
        try {
          await persistSessionState(result.session, installEpoch);
        } catch (persistErr) {
          await clearAccountStorageAndCaches(result.session);
          throw persistErr;
        }
        await loadWorkspaceForSession(result.session, true);
        triggerHaptic('success', reduceMotion);
        showBanner(
          'success',
          'Application submitted! Your documents are now pending admin review.',
        );
        return;
      }

      if (fallbackPassword) {
        await loginWithPassword(phoneToClear, fallbackPassword);
        return;
      }

      setAuthMode('LOGIN');
      setPhase('AUTH');
      showBanner(
        'success',
        'Application submitted! Please sign in to view your verification status.',
      );
    },
    [
      session,
      pendingSignup,
      clearAccountStorageAndCaches,
      persistSessionState,
      loadWorkspaceForSession,
      loginWithPassword,
      reduceMotion,
      showBanner,
    ],
  );

  const saveWizardStep = useCallback(
    async (payload: WizardProfileSavePayload): Promise<PartnerProfile> => {
      if (!session) {
        throw new PartnerApiError('UNAUTHORIZED', 'Please sign in again to save your profile.');
      }
      const updated = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.saveWizardStepProfile
          ? gateway.saveWizardStepProfile(activeSession, payload)
          : gateway.saveProfileDraft(
              activeSession,
              payload as unknown as PartnerRegistrationDraft,
            ),
      );
      await localPreferenceStorage.savePartnerProfile(updated);
      setProfile(updated);
      return updated;
    },
    [session, runWithSessionUpgrade],
  );

  const uploadWizardKycDoc = useCallback(
    async (
      docType: BackendKycDocType,
      asset: {
        uri: string;
        fileName?: string;
        type?: string;
        fileSize?: number;
      },
      onProgress?: (progressPct: number) => void,
    ) => {
      if (!session) {
        throw new PartnerApiError('UNAUTHORIZED', 'Please sign in again to upload documents.');
      }
      const res = await runWithSessionUpgrade((activeSession, gateway) => {
        if (!gateway.uploadWizardKycDocument) {
          throw new PartnerApiError(
            'BACKEND_NOT_CONFIGURED',
            'Document upload service is unavailable.',
          );
        }
        return gateway.uploadWizardKycDocument(
          activeSession,
          docType,
          asset,
          onProgress,
        );
      });
      await localPreferenceStorage.savePartnerProfile(res.profile);
      setProfile(res.profile);
      return res;
    },
    [session, runWithSessionUpgrade],
  );

  const submitNannyApplication = useCallback(
    async (payload: {
      informationAccuracyAccepted: boolean;
      policeConsentAccepted: boolean;
    }): Promise<PartnerProfile> => {
      if (!session) {
        throw new PartnerApiError('UNAUTHORIZED', 'Please sign in again to submit.');
      }
      const { updated, activeSession } = await runWithSessionUpgrade(
        async (workingSession, gateway) => ({
          updated: gateway.submitApplication
            ? await gateway.submitApplication(workingSession, payload)
            : await gateway.submitVerificationForReview(workingSession),
          activeSession: workingSession,
        }),
      );
      await localPreferenceStorage.savePartnerProfile(updated);
      await localPreferenceStorage.clearRegistrationDraft(activeSession.phone);
      setProfile(updated);
      setPhase('MAIN');
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Submitted for review.');
      return updated;
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const requestAndRegisterPushNotifications = useCallback(async () => {
    const outcome = await requestNotificationPermission();
    const mappedStatus = outcome === 'granted' ? 'granted' : 'denied';
    const nextPrefs: NannyPreferences = {
      ...notificationPrefs,
      permissionStatus: mappedStatus,
      pushNotificationsEnabled: outcome === 'granted',
    };
    setNotificationPrefs(nextPrefs);
    await localPreferenceStorage
      .saveNotificationPrefs(JSON.stringify(nextPrefs))
      .catch(() => {});
    if (outcome === 'granted' && session && session.mode === 'LIVE') {
      try {
        const messagingModule = require('@react-native-firebase/messaging');
        const msgInstance = messagingModule.getMessaging();
        await messagingModule.requestPermission?.(msgInstance).catch(() => {});
        const fcmToken = await messagingModule.getToken(msgInstance);
        if (fcmToken) {
          const gateway = getPartnerGateway(session);
          await gateway.registerPushToken?.(session, fcmToken).catch(() => {});
        }
      } catch {
        // Non-fatal when Firebase Messaging is unavailable
      }
    }
    return outcome;
  }, [notificationPrefs, session]);

  const submitProfile = useCallback(
    async (draft: PartnerRegistrationDraft) => {
      if (!session) {
        return;
      }
      const { updated, activeSession } = await runWithSessionUpgrade(
        async (workingSession, gateway) => ({
          updated: await gateway.submitProfile(workingSession, draft),
          activeSession: workingSession,
        }),
      );
      await localPreferenceStorage.savePartnerProfile(updated);
      await localPreferenceStorage.clearRegistrationDraft(activeSession.phone);
      setProfile(updated);
      setPhase('MAIN');
      if (
        updated.verification.overallState !== 'APPROVED' &&
        updated.verification.overallState !== 'UNDER_REVIEW'
      ) {
        setVerificationModalVisible(true);
        showBanner('success', 'Profile submitted! Next, complete Your Verification.');
      } else {
        showBanner('success', 'Profile submitted and synced.');
      }
      triggerHaptic('success', reduceMotion);
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const openProfileWizard = useCallback(() => {
    setPhase('REGISTRATION');
  }, [
    previewAvailabilityByNannyId,
  ]);

  const uploadProfilePhoto = useCallback(
    async (asset: {
      uri: string;
      type?: string;
      fileName?: string;
      documentType?:
        | 'PROFILE_PHOTO'
        | 'VERIFICATION_PHOTO'
        | 'IDENTITY_PROOF'
        | 'ADDRESS_PROOF'
        | 'FITNESS_DOCUMENT'
        | 'POLICE_VERIFICATION'
        | 'EXPERIENCE_CERTIFICATE';
    }) => {
      if (!session) {
        return asset.uri;
      }
      const { photoUrl, activeSession } = await runWithSessionUpgrade(
        async (workingSession, gateway) => ({
          ...(await gateway.uploadProfilePhoto(workingSession, asset)),
          activeSession: workingSession,
        }),
      );
      if (activeSession.mode === 'LIVE') {
        await loadWorkspaceForSession(activeSession, false).catch(() => {});
      }
      return photoUrl;
    },
    [session, runWithSessionUpgrade, loadWorkspaceForSession],
  );

  const patchNannyProfile = useCallback(
    async (payload: Record<string, unknown>) => {
      if (!session) {
        return;
      }
      const updated = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.patchNannyProfile(activeSession, payload),
      );
      setProfile(updated);
      showBanner('success', 'Profile updated.');
    },
    [session, runWithSessionUpgrade, showBanner],
  );

  const submitProfileChangeRequest = useCallback(
    async (input: {
      changes: Record<string, unknown>;
      summaryItems: Array<{
        fieldKey: string;
        fieldLabel: string;
        previousValue: string;
        requestedValue: string;
      }>;
      reason: string;
    }) => {
      if (!session) {
        return null;
      }
      const result = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.submitProfileChangeRequest(activeSession, input),
      );
      setProfile(result.profile);
      await localPreferenceStorage.savePartnerProfile(result.profile);
      showBanner(
        result.appliedImmediately ? 'success' : 'info',
        result.appliedImmediately
          ? 'Profile updated and synced.'
          : 'Profile change request submitted for Super Admin approval.',
      );
      return {
        request: result.request,
        appliedImmediately: result.appliedImmediately,
      };
    },
    [session, runWithSessionUpgrade, showBanner],
  );

  const submitScreeningDocument = useCallback(
    async (kind: 'identity' | 'address', slot: ScreeningDocumentSlot) => {
      if (!session) {
        return;
      }
      const updated = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.submitScreeningDocument(activeSession, kind, slot),
      );
      await localPreferenceStorage.savePartnerProfile(updated);
      setProfile(updated);
      triggerHaptic('success', reduceMotion);
      showBanner(
        'success',
        `${kind === 'identity' ? 'Identity proof' : 'Address proof'} uploaded cleanly.`,
      );
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const saveEmployerReferences = useCallback(
    async (payload: { notApplicable: boolean; items: EmployerReference[] }) => {
      if (!session) {
        return;
      }
      const updated = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.saveEmployerReferences(activeSession, payload),
      );
      await localPreferenceStorage.savePartnerProfile(updated);
      setProfile(updated);
      triggerHaptic('selection', reduceMotion);
      showBanner(
        'success',
        payload.notApplicable
          ? 'Marked references as not applicable.'
          : 'Employer references saved.',
      );
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const submitBackgroundConsent = useCallback(
    async (consentSubmitted: boolean) => {
      if (!session) {
        return;
      }
      const updated = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.submitBackgroundConsent(activeSession, consentSubmitted),
      );
      await localPreferenceStorage.savePartnerProfile(updated);
      setProfile(updated);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Background consent recorded.');
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const submitFitnessVerification = useCallback(
    async (payload: {
      generalFitnessDeclared: boolean;
      immunizationReady: boolean;
      hasFitnessNote: boolean;
    }) => {
      if (!session) {
        return;
      }
      const updated = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.submitFitnessVerification(activeSession, payload),
      );
      await localPreferenceStorage.savePartnerProfile(updated);
      setProfile(updated);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Fitness confirmation saved.');
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const submitVerificationForReview = useCallback(async () => {
    if (!session) {
      return false;
    }
    try {
      const updated = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.submitVerificationForReview(activeSession),
      );
      await localPreferenceStorage.savePartnerProfile(updated);
      setProfile(updated);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Submitted for Appuge Safety verification.');
      return true;
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Unable to submit for review.',
      );
      return false;
    }
  }, [session, runWithSessionUpgrade, reduceMotion, showBanner]);

  const refreshWorkspace = useCallback(async () => {
    if (!session) {
      return;
    }
    realtimeChannel.retry();
    await loadWorkspaceForSession(session, false);
  }, [session, loadWorkspaceForSession]);

  const activeNannyKey = selectedPreviewNannyId || profile?.id || 'default';
  const activeOfflineSession = activeOfflineSessionByNannyId[activeNannyKey] ?? null;
  const offlineHistory = offlineHistoryByNannyId[activeNannyKey] ?? [];

  const markLocalReturnOnline = useCallback(
    (nannyKey: string) => {
      const nowIso = new Date().toISOString();
      setPreviewAvailabilityByNannyId(prev => ({ ...prev, [nannyKey]: true }));
      setActiveOfflineSessionByNannyId(prev => {
        const active = prev[nannyKey];
        if (!active) {
          return prev;
        }
        setOfflineHistoryByNannyId(histPrev => {
          const list = histPrev[nannyKey] ?? [];
          return {
            ...histPrev,
            [nannyKey]: list.map(item =>
              item.id === active.id && !item.onlineAtIso
                ? { ...item, onlineAtIso: nowIso }
                : item,
            ),
          };
        });
        return { ...prev, [nannyKey]: null };
      });
    },
    [],
  );

  const toggleOnlineStatus = useCallback(
    async (desiredOnline: boolean) => {
      if (!profile || (!session && !developmentPreviewEnabledState)) {
        return;
      }
      if (
        availabilityUpdateInFlightRef.current ||
        profile.isOnline === desiredOnline
      ) {
        return;
      }
      if (developmentPreviewEnabledState && isDemoSwitcherActiveRef.current) {
        availabilityUpdateInFlightRef.current = true;
        setIsUpdatingAvailability(true);
        setAvailabilityError(null);
        try {
          const previewProfile = {
            ...profile,
            isOnline: desiredOnline,
          };
          setProfile(previewProfile);
          setPreviewAvailabilityByNannyId(prev => ({
            ...prev,
            [activeNannyKey]: desiredOnline,
          }));
          if (desiredOnline) {
            markLocalReturnOnline(activeNannyKey);
          }
          triggerHaptic('selection', reduceMotion);
          showBanner(
            'success',
            desiredOnline
              ? 'You are now Online and visible to families.'
              : 'You are now Offline.',
          );
        } finally {
          availabilityUpdateInFlightRef.current = false;
          setIsUpdatingAvailability(false);
        }
        return;
      }
      if (!session) {
        return;
      }

      availabilityUpdateInFlightRef.current = true;
      setIsUpdatingAvailability(true);
      setAvailabilityError(null);
      try {
        if (session.mode !== 'DEMO' && connectionState === 'OFFLINE') {
          throw new PartnerApiError(
            'NETWORK_OFFLINE',
            'Reconnect to the internet before changing availability.',
            { retryable: true },
          );
        }
        if (desiredOnline) {
          if (!profile.profileSubmitted) {
            throw new PartnerApiError(
              'VALIDATION_ERROR',
              'Complete and submit your profile before going online.',
            );
          }
          if (profile.verification.overallState !== 'APPROVED') {
            throw new PartnerApiError(
              'VALIDATION_ERROR',
              'You can go online after Appuge Trust & Safety approves your profile.',
            );
          }
          if (profile.subscription.status !== 'ACTIVE') {
            throw new PartnerApiError(
              'VALIDATION_ERROR',
              'Activate your Partner Membership before going online.',
            );
          }
          if (
            profile.serviceAreas.length === 0 ||
            profile.preferredCare.length === 0 ||
            profile.workingHours.activeDays.length === 0
          ) {
            throw new PartnerApiError(
              'VALIDATION_ERROR',
              'Add your service areas, care preferences, and working days before going online.',
            );
          }

          const permission = await requestApproximateLocationPermission();
          if (permission !== 'granted') {
            setLocationNotice(
              `Using your saved locality (${
                profile.serviceAreas[0] || profile.city
              }) without live GPS.`,
            );
          } else {
            setLocationNotice(null);
          }
        }

        const { updated, activeSession } = await runWithSessionUpgrade(
          async (workingSession, gateway) => ({
            updated: await gateway.setOnlineAvailability(
              workingSession,
              desiredOnline,
              profile.serviceAreas[0],
            ),
            activeSession: workingSession,
          }),
        );
        if (updated.isOnline !== desiredOnline) {
          throw new PartnerApiError(
            'SERVER_ERROR',
            'The server did not confirm your availability change. Please retry.',
            { retryable: true },
          );
        }

        if (activeSession.mode === 'DEMO') {
          await localPreferenceStorage.savePartnerProfile(updated);
        }
        setProfile(updated);
        if (desiredOnline) {
          markLocalReturnOnline(activeNannyKey);
        }
        realtimeChannel.sendAvailabilityChanged?.({
          isOnline: desiredOnline,
          locality: profile.serviceAreas[0],
        });
        await loadWorkspaceForSession(activeSession, false);
        triggerHaptic('selection', reduceMotion);
        showBanner(
          'success',
          desiredOnline
            ? "You're Back Online! Parents can now discover you and send booking requests."
            : "You're Offline. You won't receive new booking requests.",
        );
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Could not update availability. Please try again.';
        setAvailabilityError({
          message,
          desiredOnline,
          retryable: err instanceof PartnerApiError ? err.retryable : true,
        });
        showBanner('error', message);
      } finally {
        availabilityUpdateInFlightRef.current = false;
        setIsUpdatingAvailability(false);
      }
    },
    [
      activeNannyKey,
      session,
      profile,
      connectionState,
      reduceMotion,
      showBanner,
      developmentPreviewEnabledState,
      markLocalReturnOnline,
      runWithSessionUpgrade,
      loadWorkspaceForSession,
    ],
  );

  const confirmGoOffline = useCallback(
    async (reason: OfflineReasonOption, note?: string) => {
      if (!profile) {
        return;
      }
      const nowIso = new Date().toISOString();
      const record: OfflineSessionRecord = {
        id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nannyId: profile.id,
        reason,
        note: note?.trim() ? note.trim() : undefined,
        offlineAtIso: nowIso,
        onlineAtIso: null,
      };
      setActiveOfflineSessionByNannyId(prev => ({
        ...prev,
        [activeNannyKey]: record,
      }));
      setOfflineHistoryByNannyId(prev => ({
        ...prev,
        [activeNannyKey]: [record, ...(prev[activeNannyKey] ?? [])],
      }));
      setPreviewAvailabilityByNannyId(prev => ({
        ...prev,
        [activeNannyKey]: false,
      }));
      await toggleOnlineStatus(false);
    },
    [activeNannyKey, profile, toggleOnlineStatus],
  );

  const updatePreferences = useCallback(
    async (
      updates: Parameters<PartnerContextValue['updatePreferences']>[0],
    ) => {
      if (
        developmentPreviewEnabledRef.current &&
        isDemoSwitcherActiveRef.current &&
        profile
      ) {
        setProfile(prev => (prev ? { ...prev, ...updates } : prev));
        triggerHaptic('success', reduceMotion);
        showBanner('success', 'Changes saved.');
        return;
      }
      if (!session) {
        return;
      }
      const updated = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.updatePreferences(activeSession, updates),
      );
      setProfile(updated);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Changes saved.');
    },
    [profile, session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const updateNotificationPrefs = useCallback(
    async (partial: Partial<NannyPreferences>) => {
      setNotificationPrefs(prev => {
        const next = { ...prev, ...partial };
        localPreferenceStorage.saveNotificationPrefs(JSON.stringify(next));
        return next;
      });
    },
    [],
  );

  const setEnquiryLock = (id: string, locked: boolean) => {
    if (locked) {
      lockSetRef.current.add(id);
    } else {
      lockSetRef.current.delete(id);
    }
    setInFlightEnquiryIds(prev => {
      if (locked) {
        return { ...prev, [id]: true };
      }
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const expressEnquiryInterest = useCallback(
    async (enquiryId: string, note?: string): Promise<CustomerEnquiry | null> => {
      if (!session) {
        return null;
      }
      if (connectionState === 'OFFLINE') {
        showBanner('error', 'Reconnect to respond to enquiries.');
        return null;
      }
      if (lockSetRef.current.has(enquiryId)) {
        return null;
      }

      setEnquiryLock(enquiryId, true);
      try {
        const updated = await runWithSessionUpgrade((activeSession, gateway) =>
          gateway.expressEnquiryInterest(activeSession, enquiryId, note),
        );
        setEnquiries(prev => prev.map(e => (e.id === enquiryId ? updated : e)));
        triggerHaptic('success', reduceMotion);
        showBanner('success', 'Interest shared with the family.');
        return updated;
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to send interest.',
        );
        return null;
      } finally {
        setEnquiryLock(enquiryId, false);
      }
    },
    [session, connectionState, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const respondToEnquiry = useCallback(
    async (enquiryId: string, note: string): Promise<CustomerEnquiry | null> => {
      if (!session) {
        return null;
      }
      if (connectionState === 'OFFLINE') {
        showBanner('error', 'Reconnect to send response.');
        return null;
      }
      if (lockSetRef.current.has(enquiryId)) {
        return null;
      }

      setEnquiryLock(enquiryId, true);
      try {
        const updated = await runWithSessionUpgrade((activeSession, gateway) =>
          gateway.respondToEnquiry(activeSession, enquiryId, note),
        );
        setEnquiries(prev => prev.map(e => (e.id === enquiryId ? updated : e)));
        triggerHaptic('success', reduceMotion);
        showBanner('success', 'Response sent to family.');
        return updated;
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to send response.',
        );
        return null;
      } finally {
        setEnquiryLock(enquiryId, false);
      }
    },
    [session, connectionState, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const declineEnquiry = useCallback(
    async (enquiryId: string, reason: string): Promise<boolean> => {
      if (!session) {
        return false;
      }
      setEnquiryLock(enquiryId, true);
      try {
        const updated = await runWithSessionUpgrade((activeSession, gateway) =>
          gateway.declineEnquiry(activeSession, enquiryId, reason),
        );
        setEnquiries(prev => prev.map(e => (e.id === enquiryId ? updated : e)));
        triggerHaptic('selection', reduceMotion);
        showBanner('info', 'Moved enquiry to Closed.');
        return true;
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Could not update enquiry.',
        );
        return false;
      } finally {
        setEnquiryLock(enquiryId, false);
      }
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const initiateSubscriptionCheckout = useCallback(
    async (method: PaymentMethodOption) => {
      if (!session) {
        throw new PartnerApiError('UNAUTHORIZED', 'Sign in first.');
      }
      if (connectionState === 'OFFLINE') {
        throw new PartnerApiError(
          'NETWORK_OFFLINE',
          'Reconnect to start subscription checkout.',
        );
      }
      return runWithSessionUpgrade((activeSession, gateway) =>
        gateway.initiateSubscriptionCheckout(activeSession, method),
      );
    },
    [session, connectionState, runWithSessionUpgrade],
  );

  const verifySubscriptionPayment = useCallback(
    async (params: {
      checkoutOrderId: string;
      method: PaymentMethodOption;
      simulateFailure?: boolean;
    }) => {
      if (!session) {
        throw new PartnerApiError('UNAUTHORIZED', 'Sign in first.');
      }
      const { res, activeSession } = await runWithSessionUpgrade(
        async (workingSession, gateway) => ({
          res: await gateway.verifySubscriptionPayment(workingSession, params),
          activeSession: workingSession,
        }),
      );
      setProfile(res.profile);
      await loadWorkspaceForSession(activeSession, false);
      triggerHaptic('success', reduceMotion);
      return res;
    },
    [session, runWithSessionUpgrade, reduceMotion, loadWorkspaceForSession],
  );

  const submitIncident = useCallback(
    async (
      incident: Omit<NannyIncident, 'id' | 'reportedBy' | 'status' | 'timestamp'>,
    ) => {
      if (!session) {
        return false;
      }
      const created = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.submitIncident(activeSession, incident),
      );
      setIncidents(prev => [created, ...prev]);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Support ticket submitted.');
      return true;
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const markNotificationRead = useCallback(
    async (id: string): Promise<void> => {
      let previouslyRead = false;
      setNotifications(prev => {
        const target = prev.find(n => n.id === id);
        previouslyRead = Boolean(target?.isRead);
        return prev.map(n => (n.id === id ? { ...n, isRead: true } : n));
      });
      if (!session || session.mode !== 'LIVE' || id.startsWith('enq-notif-')) {
        return;
      }
      const epochAtStart = sessionEpochRef.current;
      try {
        await runWithSessionUpgrade(async (activeSession, gateway) => {
          await gateway.markNotificationRead?.(activeSession, id);
        });
      } catch (err) {
        if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
          return;
        }
        if (!previouslyRead) {
          setNotifications(prev =>
            prev.map(n => (n.id === id ? { ...n, isRead: false } : n)),
          );
        }
        showBanner(
          'error',
          getSafeErrorMessage(
            err,
            'Could not mark notification as read. Please try again.',
          ),
        );
      }
    },
    [session, runWithSessionUpgrade, showBanner],
  );

  const markAllNotificationsRead = useCallback(
    async (ids?: string[]): Promise<void> => {
      const priorStates = new Map<string, boolean>();
      setNotifications(prev =>
        prev.map(n => {
          if (!ids || ids.includes(n.id)) {
            priorStates.set(n.id, Boolean(n.isRead));
            return { ...n, isRead: true };
          }
          return n;
        }),
      );
      if (!session || session.mode !== 'LIVE') {
        return;
      }
      const epochAtStart = sessionEpochRef.current;
      try {
        await runWithSessionUpgrade(async (activeSession, gateway) => {
          await gateway.markAllNotificationsRead?.(activeSession);
        });
      } catch (err) {
        if (sessionEpochRef.current !== epochAtStart || signingOutRef.current) {
          return;
        }
        setNotifications(prev =>
          prev.map(n =>
            priorStates.has(n.id) ? { ...n, isRead: Boolean(priorStates.get(n.id)) } : n,
          ),
        );
        showBanner(
          'error',
          getSafeErrorMessage(
            err,
            'Could not mark all notifications as read. Please try again.',
          ),
        );
      }
    },
    [session, runWithSessionUpgrade, showBanner],
  );

  const simulateDemoIncomingEnquiry = useCallback(() => {
    if (
      !session ||
      session.mode !== 'DEMO' ||
      !profile?.isOnline ||
      !isPartnerEligibleForEnquiries(profile)
    ) {
      return;
    }
    const added = demoSandboxGateway.injectSimulatedEnquiry();
    setEnquiries(prev => [added, ...prev]);
    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: `New Enquiry · ${added.careCategory}`,
        body: `${added.approximateLocality} · ${added.durationLabel}`,
        category: 'ENQUIRY',
        relatedEnquiryId: added.id,
        targetScreen: 'ENQUIRIES',
        createdAt: new Date().toISOString(),
        isRead: false,
      },
      ...prev,
    ]);
    triggerHaptic('success', reduceMotion);
    showBanner('info', `Simulated enquiry ${added.enquiryNumber} received.`);
  }, [session, profile, reduceMotion, showBanner]);

  const refreshPayments = useCallback(async () => {
    if (!session) {
      return;
    }
    try {
      const next = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.fetchPaymentsOverview(activeSession),
      );
      setPayments(next);
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Unable to refresh wallet.',
      );
    }
  }, [session, runWithSessionUpgrade, showBanner]);

  const settleDemoPendingEarning = useCallback(
    async (bookingId: string) => {
      if (!session || session.mode !== 'DEMO') {
        return;
      }
      const gateway = getPartnerGateway(session);
      const next = await gateway.settlePendingBookingEarning(session, bookingId);
      setPayments(next);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Pending earning verified and moved to Available.');
    },
    [session, reduceMotion, showBanner],
  );

  const addBankPayoutMethod = useCallback(
    async (params: {
      accountHolderName: string;
      accountNumber: string;
      confirmAccountNumber: string;
      ifscCode: string;
    }) => {
      if (!session) {
        throw new Error('Please sign in again.');
      }
      const next = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.addBankPayoutMethod(activeSession, params),
      );
      setPayments(next);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Bank account verified and saved.');
      return next;
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const addUpiPayoutMethod = useCallback(
    async (upiId: string) => {
      if (!session) {
        throw new Error('Please sign in again.');
      }
      const next = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.addUpiPayoutMethod(activeSession, { upiId }),
      );
      setPayments(next);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'UPI ID verified and saved.');
      return next;
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const requestWithdrawal = useCallback(
    async (params: {
      payoutMethodId: string;
      amountPaise: number;
      idempotencyKey: string;
    }) => {
      if (!session) {
        throw new Error('Please sign in again.');
      }
      const next = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.requestWithdrawal(activeSession, params),
      );
      setPayments(next);
      triggerHaptic('success', reduceMotion);
      return next;
    },
    [session, runWithSessionUpgrade, reduceMotion],
  );

  const confirmWithdrawalOutcome = useCallback(
    async (params: {
      withdrawalId: string;
      simulateFailure?: boolean;
      failureReason?: string;
    }) => {
      if (!session) {
        throw new Error('Please sign in again.');
      }
      const next = await runWithSessionUpgrade((activeSession, gateway) =>
        gateway.confirmWithdrawalOutcome(activeSession, params),
      );
      setPayments(next);
      triggerHaptic(params.simulateFailure ? 'warning' : 'success', reduceMotion);
      return next;
    },
    [session, runWithSessionUpgrade, reduceMotion],
  );

  const acceptBookingRequest = useCallback(
    async (enquiryId: string) => {
      if (!session || lockSetRef.current.has(enquiryId)) {
        return false;
      }
      if (!profile?.isOnline || !isPartnerEligibleForEnquiries(profile)) {
        showBanner(
          'error',
          'This request can’t be accepted while you’re offline or ineligible.',
        );
        return false;
      }
      lockSetRef.current.add(enquiryId);
      setInFlightEnquiryIds(prev => ({ ...prev, [enquiryId]: true }));
      try {
        const res = await runWithSessionUpgrade((activeSession, gateway) =>
          gateway.acceptBookingRequest(activeSession, {
            enquiryId,
            idempotencyKey: `accept-${enquiryId}-${Date.now()}`,
          }),
        );
        setEnquiries(prev =>
          prev.map(e => (e.id === enquiryId ? res.enquiry : e)),
        );
        setManagedBookings(prev => [res.booking, ...prev]);
        triggerHaptic('success', reduceMotion);
        showBanner(
          'success',
          `Booking confirmed (${res.booking.bookingReference}) and added to Upcoming.`,
        );
        return true;
      } catch (err) {
        triggerHaptic('warning', reduceMotion);
        showBanner(
          'error',
          err instanceof Error
            ? err.message
            : 'This request is no longer available.',
        );
        if (session) {
          loadWorkspaceForSession(session, false);
        }
        return false;
      } finally {
        lockSetRef.current.delete(enquiryId);
        setInFlightEnquiryIds(prev => {
          const next = { ...prev };
          delete next[enquiryId];
          return next;
        });
      }
    },
    [
      session,
      profile,
      runWithSessionUpgrade,
      reduceMotion,
      showBanner,
      loadWorkspaceForSession,
    ],
  );

  const rejectBookingRequest = useCallback(
    async (enquiryId: string, reason?: string) => {
      if (!session || lockSetRef.current.has(enquiryId)) {
        return false;
      }
      lockSetRef.current.add(enquiryId);
      setInFlightEnquiryIds(prev => ({ ...prev, [enquiryId]: true }));
      try {
        const updated = await runWithSessionUpgrade((activeSession, gateway) =>
          gateway.rejectBookingRequest(activeSession, {
            enquiryId,
            reason,
          }),
        );
        setEnquiries(prev =>
          prev.map(e => (e.id === enquiryId ? updated : e)),
        );
        triggerHaptic('selection', reduceMotion);
        showBanner('info', 'Request declined.');
        return true;
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to decline request.',
        );
        return false;
      } finally {
        lockSetRef.current.delete(enquiryId);
        setInFlightEnquiryIds(prev => {
          const next = { ...prev };
          delete next[enquiryId];
          return next;
        });
      }
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const startBookingWork = useCallback(
    async (bookingId: string) => {
      if (!session) {
        return false;
      }
      try {
        const updated = await runWithSessionUpgrade((activeSession, gateway) =>
          gateway.startBookingWork(activeSession, bookingId),
        );
        setManagedBookings(prev =>
          prev.map(b => (b.id === bookingId ? updated : b)),
        );
        triggerHaptic('success', reduceMotion);
        showBanner('success', 'Work started and attendance confirmed.');
        return true;
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to start work.',
        );
        return false;
      }
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const completeBookingWork = useCallback(
    async (bookingId: string, otpCode?: string) => {
      if (!session) {
        return false;
      }
      try {
        const res = await runWithSessionUpgrade((activeSession, gateway) =>
          gateway.completeBookingWork(activeSession, {
            bookingId,
            otpCode,
          }),
        );
        setManagedBookings(prev =>
          prev.map(b => (b.id === bookingId ? res.booking : b)),
        );
        setPayments(res.payments);
        triggerHaptic('success', reduceMotion);
        showBanner('success', 'Booking completed and earnings added to My Money.');
        return true;
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to complete booking.',
        );
        return false;
      }
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const sendBookingMessage = useCallback(
    async (bookingId: string, text: string) => {
      if (!session) {
        return false;
      }
      try {
        const updated = await runWithSessionUpgrade((activeSession, gateway) =>
          gateway.sendBookingMessage(activeSession, {
            bookingId,
            text,
          }),
        );
        setManagedBookings(prev =>
          prev.map(b => (b.id === bookingId ? updated : b)),
        );
        triggerHaptic('selection', reduceMotion);
        return true;
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to send message.',
        );
        return false;
      }
    },
    [session, runWithSessionUpgrade, reduceMotion, showBanner],
  );

  const retryApprovedSessionUpgrade = useCallback(async (): Promise<boolean> => {
    if (!session || session.mode !== 'LIVE') {
      return false;
    }
    if (!session.isOnboardingToken) {
      return isProfileVerified(profile);
    }
    if (consumedUpgradeTokensRef.current.has(session.accessToken)) {
      setSessionUpgradeState('relogin_required');
      setSessionUpgradeError(APPROVED_RELOGIN_MESSAGE);
      return false;
    }
    notApprovedTokensRef.current.delete(session.accessToken);
    try {
      const gateway = getPartnerGateway(session);
      const latestSnap = await gateway.fetchWorkspace(session);
      setProfile(latestSnap.profile);
      if (!isProfileVerified(latestSnap.profile)) {
        setSessionUpgradeState('not_approved');
        setSessionUpgradeError(NANNY_NOT_APPROVED_MESSAGE);
        return false;
      }
      const upgraded = await performSessionUpgrade(session);
      return Boolean(upgraded && !upgraded.isOnboardingToken);
    } catch {
      setSessionUpgradeState('relogin_required');
      setSessionUpgradeError(APPROVED_RELOGIN_MESSAGE);
      return false;
    }
  }, [session, profile, performSessionUpgrade]);

  const signOut = useCallback(async (): Promise<{
    serverRevoked: boolean;
    message: string;
  }> => {
    if (signOutInFlightRef.current) {
      return signOutInFlightRef.current;
    }

    const executeSignOut = async (): Promise<{
      serverRevoked: boolean;
      message: string;
    }> => {
      // Step 1: immediately lock out new authenticated requests/refreshes & bump epoch
      signingOutRef.current = true;
      bumpSessionEpochAndAbort();
      realtimeChannel.stop();

      // Step 2: capture credentials in memory only for current-device revocation
      const currentSession = session;
      let serverRevoked = currentSession?.mode !== 'LIVE';

      try {
        // Steps 3-4: await current-session backend revocation with bounded timeout
        if (currentSession?.mode === 'LIVE' && currentSession.accessToken) {
          try {
            const gateway = getPartnerGateway(currentSession);
            if (gateway.logoutSession) {
              const res = await gateway.logoutSession(currentSession);
              serverRevoked = Boolean(res?.serverRevoked);
            } else {
              const client = new PartnerHttpClient();
              const res = await client.request<{ success?: boolean } | null>(
                LIVE_API_PATHS.partnerAuth.logout,
                {
                  method: 'POST',
                  token: currentSession.accessToken,
                  body: currentSession.refreshToken
                    ? { refreshToken: currentSession.refreshToken }
                    : {},
                  timeoutMs: 2500,
                },
              );
              serverRevoked = res?.success !== false;
            }
          } catch {
            serverRevoked = false;
          }
        }
      } finally {
        // Steps 5-8: always clear local secrets, Google auth, private state & reset navigation
        try {
          await GoogleSignin.signOut().catch(() => {});
        } catch {
          // Ignore when Google Sign-In native module is unavailable
        }

        const logoutMessage = serverRevoked
          ? 'Signed out successfully.'
          : 'Signed out on this device. Server revocation could not be confirmed offline.';

        await clearLocalSessionState(currentSession, {
          tone: 'info',
          text: logoutMessage,
        });
        signingOutRef.current = false;
        signOutInFlightRef.current = null;
      }

      return {
        serverRevoked,
        message: serverRevoked
          ? 'Signed out successfully.'
          : 'Signed out on this device. Server revocation could not be confirmed offline.',
      };
    };

    const promise = executeSignOut();
    signOutInFlightRef.current = promise;
    return promise;
  }, [session, bumpSessionEpochAndAbort, clearLocalSessionState]);

  const homeState = useMemo(
    () =>
      canAccessApprovedHome(
        profile,
        developmentPreviewEnabledState,
        isDevelopmentPreviewAvailable,
      ) && profile?.verification?.overallState !== 'APPROVED'
        ? 'APPROVED_SUB_ACTIVE_OFFLINE'
        : computeHomeWorkspaceState(profile),
    [developmentPreviewEnabledState, profile],
  );

  const eligible = useMemo(
    () =>
      canAccessApprovedHome(
        profile,
        developmentPreviewEnabledState,
        isDevelopmentPreviewAvailable,
      )
        ? profile?.verification?.overallState === 'APPROVED'
          ? isPartnerEligibleForEnquiries(profile)
          : true
        : isPartnerEligibleForEnquiries(profile),
    [developmentPreviewEnabledState, profile],
  );

  const performanceMetrics = useMemo<PartnerPerformanceMetrics>(() => {
    const completed = managedBookings.filter(b => b.status === 'COMPLETED');
    const reviews = completed
      .map(b => b.review)
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    const avg =
      reviews.length > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
            ).toFixed(1),
          )
        : null;
    return {
      profileCompletionPercent: profile ? computeProfileCompletion(profile) : 0,
      averageRating: avg,
      completedBookingsCount: completed.length,
      reviewsCount: reviews.length,
    };
  }, [managedBookings, profile]);

  const isFullSessionReady = Boolean(
    developmentPreviewEnabledState ||
      (session && isProfileVerified(profile) && !session.isOnboardingToken),
  );

  const needsPostApprovalRelogin = Boolean(
    !developmentPreviewEnabledState &&
      session?.isOnboardingToken &&
      isProfileVerified(profile) &&
      sessionUpgradeState === 'relogin_required',
  );

  const value = useMemo<PartnerContextValue>(
    () => ({
      phase,
      authMode,
      setAuthMode,
      session,
      pendingSignup,
      needsPostApprovalRelogin,
      sessionUpgradeState,
      sessionUpgradeError,
      isFullSessionReady,
      retryApprovedSessionUpgrade,
      developmentPreviewEnabledState,
      setDevelopmentPreviewEnabledValue,
      developmentPreviewAvailable: isDevelopmentPreviewAvailable,
      developmentPreviewEnabled: developmentPreviewEnabledState,
      setDevelopmentPreviewEnabled: setDevelopmentPreviewEnabledValue,
      previewNannies: PREVIEW_NANNIES,
      selectedPreviewNannyId,
      selectPreviewNanny,
      resetPreviewNanny,
      profile,
      homeState,
      isEligibleForEnquiries: eligible,
      enquiries,
      upcomingSessions,
      managedBookings,
      performanceMetrics,
      incidents,
      notifications,
      notificationPrefs,
      connectionState,
      isLoadingWorkspace,
      isUpdatingAvailability,
      availabilityError,
      workspaceError,
      inFlightEnquiryIds,
      bannerMessage,
      locationNotice,
      verificationModalVisible,
      highlightedVerificationDocType,
      setHighlightedVerificationDocType,
      activeSessionBookingId,
      openActiveSession,
      closeActiveSession,
      pendingCheckInOtpBookingId,
      setPendingCheckInOtpBookingId,
      sessionRoom,
      sessionLocationUpdatedAt,
      updateSessionRoom,
      openVerificationCentre,
      closeVerificationCentre,
      notificationsModalVisible,
      openNotificationsCentre,
      closeNotificationsCentre,
      payments,
      paymentsModalVisible,
      paymentsInitialTab,
      openPaymentsModal,
      closePaymentsModal,
      refreshPayments,
      settleDemoPendingEarning,
      addBankPayoutMethod,
      addUpiPayoutMethod,
      requestWithdrawal,
      confirmWithdrawalOutcome,
      subscriptionModalVisible,
      openSubscriptionModal,
      closeSubscriptionModal,
      availabilityModalVisible,
      openAvailabilityModal,
      closeAvailabilityModal,
      reviewsModalVisible,
      openReviewsModal,
      closeReviewsModal,
      acceptBookingRequest,
      rejectBookingRequest,
      startBookingWork,
      completeBookingWork,
      sendBookingMessage,
      selectedEnquiryIdFromNav,
      setSelectedEnquiryIdFromNav,
      clearBanner,
      clearLocationNotice,
      completeOnboarding,
      checkRegistrationAvailability,
      requestOtp,
      verifyOtp,
      reverifySignupPhoneOtp,
      submitFullRegistration,
      cancelPendingSignup,
      loginWithPassword,
      loginWithGoogle,
      enterDemoSandbox,
      approveCurrentDemoAccount,
      saveProfileDraft,
      saveWizardStep,
      uploadWizardKycDoc,
      submitNannyApplication,
      requestAndRegisterPushNotifications,
      submitProfile,
      openProfileWizard,
      uploadProfilePhoto,
      patchNannyProfile,
      submitProfileChangeRequest,
      submitScreeningDocument,
      saveEmployerReferences,
      submitBackgroundConsent,
      submitFitnessVerification,
      submitVerificationForReview,
      refreshWorkspace,
      toggleOnlineStatus,
      confirmGoOffline,
      activeOfflineSession,
      offlineHistory,
      updatePreferences,
      updateNotificationPrefs,
      expressEnquiryInterest,
      respondToEnquiry,
      declineEnquiry,
      initiateSubscriptionCheckout,
      verifySubscriptionPayment,
      submitIncident,
      markNotificationRead,
      markAllNotificationsRead,
      simulateDemoIncomingEnquiry,
      signOut,
    }),
    [
      phase,
      authMode,
      session,
      pendingSignup,
      needsPostApprovalRelogin,
      sessionUpgradeState,
      sessionUpgradeError,
      isFullSessionReady,
      retryApprovedSessionUpgrade,
      profile,
      homeState,
      eligible,
      enquiries,
      upcomingSessions,
      managedBookings,
      performanceMetrics,
      incidents,
      notifications,
      notificationPrefs,
      connectionState,
      isLoadingWorkspace,
      isUpdatingAvailability,
      availabilityError,
      workspaceError,
      inFlightEnquiryIds,
      bannerMessage,
      locationNotice,
      verificationModalVisible,
      highlightedVerificationDocType,
      setHighlightedVerificationDocType,
      activeSessionBookingId,
      openActiveSession,
      closeActiveSession,
      pendingCheckInOtpBookingId,
      setPendingCheckInOtpBookingId,
      sessionRoom,
      sessionLocationUpdatedAt,
      updateSessionRoom,
      openVerificationCentre,
      closeVerificationCentre,
      notificationsModalVisible,
      openNotificationsCentre,
      closeNotificationsCentre,
      payments,
      paymentsModalVisible,
      paymentsInitialTab,
      openPaymentsModal,
      closePaymentsModal,
      refreshPayments,
      settleDemoPendingEarning,
      addBankPayoutMethod,
      addUpiPayoutMethod,
      requestWithdrawal,
      confirmWithdrawalOutcome,
      subscriptionModalVisible,
      openSubscriptionModal,
      closeSubscriptionModal,
      availabilityModalVisible,
      openAvailabilityModal,
      closeAvailabilityModal,
      reviewsModalVisible,
      openReviewsModal,
      closeReviewsModal,
      acceptBookingRequest,
      rejectBookingRequest,
      startBookingWork,
      completeBookingWork,
      sendBookingMessage,
      selectedEnquiryIdFromNav,
      clearBanner,
      clearLocationNotice,
      completeOnboarding,
      checkRegistrationAvailability,
      requestOtp,
      verifyOtp,
      reverifySignupPhoneOtp,
      submitFullRegistration,
      cancelPendingSignup,
      loginWithPassword,
      loginWithGoogle,
      enterDemoSandbox,
      approveCurrentDemoAccount,
      saveProfileDraft,
      saveWizardStep,
      uploadWizardKycDoc,
      submitNannyApplication,
      requestAndRegisterPushNotifications,
      submitProfile,
      openProfileWizard,
      uploadProfilePhoto,
      patchNannyProfile,
      submitProfileChangeRequest,
      submitScreeningDocument,
      saveEmployerReferences,
      submitBackgroundConsent,
      submitFitnessVerification,
      submitVerificationForReview,
      refreshWorkspace,
      toggleOnlineStatus,
      confirmGoOffline,
      activeOfflineSession,
      offlineHistory,
      updatePreferences,
      updateNotificationPrefs,
      expressEnquiryInterest,
      respondToEnquiry,
      declineEnquiry,
      initiateSubscriptionCheckout,
      verifySubscriptionPayment,
      submitIncident,
      markNotificationRead,
      markAllNotificationsRead,
      simulateDemoIncomingEnquiry,
      signOut,
    ],
  );

  return (
    <PartnerContext.Provider value={value}>{children}</PartnerContext.Provider>
  );
};

export function usePartner(): PartnerContextValue {
  const ctx = useContext(PartnerContext);
  if (!ctx) {
    throw new Error('usePartner must be used within a PartnerProvider');
  }
  return ctx;
}
