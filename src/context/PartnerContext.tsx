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
import { ConnectionState } from '../components/ui/ConnectivityBanner';
import {
  CustomerEnquiry,
  EmployerReference,
  ExpectedRatesConfig,
  HomeWorkspaceState,
  ManagedBooking,
  NannyIncident,
  NannyPreferences,
  PartnerNotification,
  PartnerPerformanceMetrics,
  PartnerProfile,
  PartnerRegistrationDraft,
  PartnerSession,
  PaymentMethodOption,
  PaymentsOverviewSnapshot,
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
  demoSandboxGateway,
  getPartnerGateway,
} from '../services/api/partnerGateway';
import { DemoSandboxPreset } from '../data/demoFixtures';
import { PartnerApiError } from '../services/api/errors';
import { realtimeChannel } from '../services/realtimeClient';
import { triggerHaptic, useReducedMotion } from '../utils/motion';
import { requestApproximateLocationPermission } from '../services/permissionsService';
import { computeProfileCompletion } from '../utils/formatting';

const DEFAULT_NOTIFICATION_PREFS: NannyPreferences = {
  pushNotificationsEnabled: true,
  permissionStatus: 'not_determined',
  enquiryAlerts: true,
  verificationAlerts: true,
  subscriptionAlerts: true,
  accountUpdates: true,
};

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
  requestOtp: (phone: string) => Promise<OtpRequestResult>;
  verifyOtp: (
    phone: string,
    otp: string,
    challengeId: string,
    options?: {
      mode?: 'login' | 'signup';
      name?: string;
      city?: string;
      locality?: string;
    },
  ) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  enterDemoSandbox: (preset: DemoSandboxPreset) => Promise<void>;
  approveCurrentDemoAccount: () => Promise<void>;

  saveProfileDraft: (draft: PartnerRegistrationDraft) => Promise<void>;
  submitProfile: (draft: PartnerRegistrationDraft) => Promise<void>;
  openProfileWizard: () => void;

  uploadProfilePhoto: (asset: {
    uri: string;
    type?: string;
    fileName?: string;
    documentType?: 'PROFILE_PHOTO' | 'VERIFICATION_PHOTO' | 'IDENTITY_PROOF' | 'ADDRESS_PROOF' | 'FITNESS_DOCUMENT';
  }) => Promise<string>;
  patchNannyProfile: (payload: Record<string, unknown>) => Promise<void>;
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
  markNotificationRead: (id: string) => void;
  simulateDemoIncomingEnquiry: () => void;
  signOut: () => Promise<void>;
}

const PartnerContext = createContext<PartnerContextValue | null>(null);

export const PartnerProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<AppPhase>('BOOTING');
  const [authMode, setAuthMode] = useState<AuthMode>('LOGIN');
  const [session, setSession] = useState<PartnerSession | null>(null);
  const [profile, setProfile] = useState<PartnerProfile | null>(null);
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
  }, []);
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

  const lockSetRef = useRef<Set<string>>(new Set());
  const availabilityUpdateInFlightRef = useRef(false);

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

  const loadWorkspaceForSession = useCallback(
    async (activeSession: PartnerSession, autoEnterMain = false) => {
      setIsLoadingWorkspace(true);
      setWorkspaceError(null);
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
        const gateway = getPartnerGateway(activeSession);
        const snap = await gateway.fetchWorkspace(activeSession);
        setProfile(snap.profile);
        setEnquiries(snap.enquiries);
        setUpcomingSessions(snap.upcomingSessions);
        setManagedBookings(snap.managedBookings || []);
        setIncidents(snap.incidents);
        setNotifications(snap.notifications);
        setPayments(snap.payments);

        if (autoEnterMain) {
          setPhase('MAIN');
        }
      } catch (err) {
        const message =
          err instanceof PartnerApiError
            ? err.message
            : 'Unable to load workspace right now.';
        setWorkspaceError(message);
        if (err instanceof PartnerApiError && err.code === 'UNAUTHORIZED') {
          await secureAuthStorage.clearSession();
          setSession(null);
          setPhase('AUTH');
        } else if (autoEnterMain) {
          setPhase('MAIN');
        }
      } finally {
        setIsLoadingWorkspace(false);
      }
    },
    [],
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

  useEffect(() => {
    if (!session) {
      realtimeChannel.stop();
      return;
    }

    const unsubState = realtimeChannel.subscribeState(setConnectionState);
    const unsubEvents = realtimeChannel.subscribeEvents(() => {
      loadWorkspaceForSession(session, false);
    });
    realtimeChannel.start(session);

    return () => {
      unsubState();
      unsubEvents();
      realtimeChannel.stop();
    };
  }, [session, loadWorkspaceForSession]);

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

  const requestOtp = useCallback(async (phone: string) => {
    const gateway = getPartnerGateway(null);
    return gateway.requestOtp(phone);
  }, []);

  const loginWithGoogle = useCallback(
    async (idToken: string) => {
      const { PartnerHttpClient } = await import('../services/api/httpClient');
      const client = new PartnerHttpClient();
      const res = await client.request<{
        token?: string;
        accessToken?: string;
        refreshToken?: string;
        user?: { id?: string; phone?: string; fullName?: string; name?: string };
      }>('/api/nanny-auth/google/id-token', {
        method: 'POST',
        body: { credential: idToken },
      });

      const token = res.token || res.accessToken;
      if (!token) {
        throw new Error('Google login failed: no access token returned.');
      }

      const nextSession: PartnerSession = {
        partnerId: res.user?.id || `google-${Date.now()}`,
        phone: res.user?.phone || '',
        accessToken: token,
        refreshToken: '',
        role: 'PARTNER_NANNY',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        mode: 'LIVE',
      };
      await secureAuthStorage.saveSession(nextSession);
      setSession(nextSession);
      await loadWorkspaceForSession(nextSession, true);
    },
    [loadWorkspaceForSession],
  );

  const verifyOtp = useCallback(
    async (
      phone: string,
      otp: string,
      challengeId: string,
      options?: {
        mode?: 'login' | 'signup';
        name?: string;
        city?: string;
        locality?: string;
      },
    ) => {
      const gateway = getPartnerGateway(null);
      const res = await gateway.verifyOtp({
        phone,
        otp,
        challengeId,
        mode: options?.mode,
        name: options?.name,
        city: options?.city,
        locality: options?.locality,
      });
      await secureAuthStorage.saveSession(res.session);
      setSession(res.session);

      if (res.profile) {
        setProfile(res.profile);
      }

      if (res.applicationStatus === 'verified') {
        await loadWorkspaceForSession(res.session, true);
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

      if (res.isNewPartner || !res.profile) {
        const savedProfile = await localPreferenceStorage.loadPartnerProfile(
          res.session.partnerId,
        );
        if (savedProfile && savedProfile.profileSubmitted) {
          demoSandboxGateway.hydrateProfile(savedProfile);
          await loadWorkspaceForSession(res.session, true);
          return;
        }
        await loadWorkspaceForSession(res.session, false);
        if (res.profile) {
          setProfile(res.profile);
        }
        setPhase('REGISTRATION');
      } else {
        await loadWorkspaceForSession(res.session, true);
      }
    },
    [loadWorkspaceForSession, showBanner],
  );

  const enterDemoSandbox = useCallback(
    async (preset: DemoSandboxPreset) => {
      const res = await demoSandboxGateway.enterDemoSandbox(preset);
      await secureAuthStorage.saveSession(res.session);
      setSession(res.session);
      await loadWorkspaceForSession(res.session, true);
    },
    [loadWorkspaceForSession],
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
    [session, showBanner],
  );

  const submitProfile = useCallback(
    async (draft: PartnerRegistrationDraft) => {
      if (!session) {
        return;
      }
      const gateway = getPartnerGateway(session);
      const updated = await gateway.submitProfile(session, draft);
      await localPreferenceStorage.savePartnerProfile(updated);
      await localPreferenceStorage.clearRegistrationDraft(session.phone);
      setProfile(updated);
      setPhase('MAIN');
      setVerificationModalVisible(true);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Profile submitted! Next, complete Your Verification.');
    },
    [session, reduceMotion, showBanner],
  );

  const openProfileWizard = useCallback(() => {
    setPhase('REGISTRATION');
  }, []);

  const uploadProfilePhoto = useCallback(
    async (asset: {
      uri: string;
      type?: string;
      fileName?: string;
      documentType?: 'PROFILE_PHOTO' | 'VERIFICATION_PHOTO' | 'IDENTITY_PROOF' | 'ADDRESS_PROOF' | 'FITNESS_DOCUMENT';
    }) => {
      if (!session) {
        return asset.uri;
      }
      const gateway = getPartnerGateway(session);
      const { photoUrl } = await gateway.uploadProfilePhoto(session, asset);
      await loadWorkspaceForSession(session, false);
      return photoUrl;
    },
    [session, loadWorkspaceForSession],
  );

  const patchNannyProfile = useCallback(
    async (payload: Record<string, unknown>) => {
      if (!session) {
        return;
      }
      const gateway = getPartnerGateway(session);
      const updated = await gateway.patchNannyProfile(session, payload);
      setProfile(prev => (prev ? { ...prev, ...updated } : updated));
      showBanner('success', 'Profile updated.');
    },
    [session, showBanner],
  );

  const submitScreeningDocument = useCallback(
    async (kind: 'identity' | 'address', slot: ScreeningDocumentSlot) => {
      if (!session) {
        return;
      }
      const gateway = getPartnerGateway(session);
      const updated = await gateway.submitScreeningDocument(session, kind, slot);
      setProfile(updated);
      triggerHaptic('success', reduceMotion);
      showBanner(
        'success',
        `${kind === 'identity' ? 'Identity proof' : 'Address proof'} uploaded cleanly.`,
      );
    },
    [session, reduceMotion, showBanner],
  );

  const saveEmployerReferences = useCallback(
    async (payload: { notApplicable: boolean; items: EmployerReference[] }) => {
      if (!session) {
        return;
      }
      const gateway = getPartnerGateway(session);
      const updated = await gateway.saveEmployerReferences(session, payload);
      setProfile(updated);
      triggerHaptic('selection', reduceMotion);
      showBanner(
        'success',
        payload.notApplicable
          ? 'Marked references as not applicable.'
          : 'Employer references saved.',
      );
    },
    [session, reduceMotion, showBanner],
  );

  const submitBackgroundConsent = useCallback(
    async (consentSubmitted: boolean) => {
      if (!session) {
        return;
      }
      const gateway = getPartnerGateway(session);
      const updated = await gateway.submitBackgroundConsent(
        session,
        consentSubmitted,
      );
      setProfile(updated);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Background consent recorded.');
    },
    [session, reduceMotion, showBanner],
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
      const gateway = getPartnerGateway(session);
      const updated = await gateway.submitFitnessVerification(session, payload);
      setProfile(updated);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Fitness confirmation saved.');
    },
    [session, reduceMotion, showBanner],
  );

  const submitVerificationForReview = useCallback(async () => {
    if (!session) {
      return false;
    }
    try {
      const gateway = getPartnerGateway(session);
      const updated = await gateway.submitVerificationForReview(session);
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
  }, [session, reduceMotion, showBanner]);

  const refreshWorkspace = useCallback(async () => {
    if (!session) {
      return;
    }
    realtimeChannel.retry();
    await loadWorkspaceForSession(session, false);
  }, [session, loadWorkspaceForSession]);

  const toggleOnlineStatus = useCallback(
    async (desiredOnline: boolean) => {
      if (!session || !profile) {
        return;
      }
      if (
        availabilityUpdateInFlightRef.current ||
        profile.isOnline === desiredOnline
      ) {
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

        const gateway = getPartnerGateway(session);
        const updated = await gateway.setOnlineAvailability(
          session,
          desiredOnline,
          profile.serviceAreas[0],
        );
        if (updated.isOnline !== desiredOnline) {
          throw new PartnerApiError(
            'SERVER_ERROR',
            'The server did not confirm your availability change. Please retry.',
            { retryable: true },
          );
        }

        if (session.mode === 'DEMO') {
          await localPreferenceStorage.savePartnerProfile(updated);
        }
        setProfile(updated);
        await loadWorkspaceForSession(session, false);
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
      session,
      profile,
      connectionState,
      reduceMotion,
      showBanner,
      loadWorkspaceForSession,
    ],
  );

  const updatePreferences = useCallback(
    async (
      updates: Parameters<PartnerContextValue['updatePreferences']>[0],
    ) => {
      if (!session) {
        return;
      }
      const gateway = getPartnerGateway(session);
      const updated = await gateway.updatePreferences(session, updates);
      setProfile(updated);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Changes saved.');
    },
    [session, reduceMotion, showBanner],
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
        const gateway = getPartnerGateway(session);
        const updated = await gateway.expressEnquiryInterest(
          session,
          enquiryId,
          note,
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
    [session, connectionState, reduceMotion, showBanner],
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
        const gateway = getPartnerGateway(session);
        const updated = await gateway.respondToEnquiry(session, enquiryId, note);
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
    [session, connectionState, reduceMotion, showBanner],
  );

  const declineEnquiry = useCallback(
    async (enquiryId: string, reason: string): Promise<boolean> => {
      if (!session) {
        return false;
      }
      setEnquiryLock(enquiryId, true);
      try {
        const gateway = getPartnerGateway(session);
        const updated = await gateway.declineEnquiry(session, enquiryId, reason);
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
    [session, reduceMotion, showBanner],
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
      const gateway = getPartnerGateway(session);
      return gateway.initiateSubscriptionCheckout(session, method);
    },
    [session, connectionState],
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
      const gateway = getPartnerGateway(session);
      const res = await gateway.verifySubscriptionPayment(session, params);
      setProfile(res.profile);
      await loadWorkspaceForSession(session, false);
      triggerHaptic('success', reduceMotion);
      return res;
    },
    [session, reduceMotion, loadWorkspaceForSession],
  );

  const submitIncident = useCallback(
    async (
      incident: Omit<NannyIncident, 'id' | 'reportedBy' | 'status' | 'timestamp'>,
    ) => {
      if (!session) {
        return false;
      }
      const gateway = getPartnerGateway(session);
      const created = await gateway.submitIncident(session, incident);
      setIncidents(prev => [created, ...prev]);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Support ticket submitted.');
      return true;
    },
    [session, reduceMotion, showBanner],
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, isRead: true } : n)),
    );
  }, []);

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
      const gateway = getPartnerGateway(session);
      const next = await gateway.fetchPaymentsOverview(session);
      setPayments(next);
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Unable to refresh wallet.',
      );
    }
  }, [session, showBanner]);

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
      const gateway = getPartnerGateway(session);
      const next = await gateway.addBankPayoutMethod(session, params);
      setPayments(next);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'Bank account verified and saved.');
      return next;
    },
    [session, reduceMotion, showBanner],
  );

  const addUpiPayoutMethod = useCallback(
    async (upiId: string) => {
      if (!session) {
        throw new Error('Please sign in again.');
      }
      const gateway = getPartnerGateway(session);
      const next = await gateway.addUpiPayoutMethod(session, { upiId });
      setPayments(next);
      triggerHaptic('success', reduceMotion);
      showBanner('success', 'UPI ID verified and saved.');
      return next;
    },
    [session, reduceMotion, showBanner],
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
      const gateway = getPartnerGateway(session);
      const next = await gateway.requestWithdrawal(session, params);
      setPayments(next);
      triggerHaptic('success', reduceMotion);
      return next;
    },
    [session, reduceMotion],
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
      const gateway = getPartnerGateway(session);
      const next = await gateway.confirmWithdrawalOutcome(session, params);
      setPayments(next);
      triggerHaptic(params.simulateFailure ? 'warning' : 'success', reduceMotion);
      return next;
    },
    [session, reduceMotion],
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
        const gateway = getPartnerGateway(session);
        const res = await gateway.acceptBookingRequest(session, {
          enquiryId,
          idempotencyKey: `accept-${enquiryId}-${Date.now()}`,
        });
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
    [session, profile, reduceMotion, showBanner, loadWorkspaceForSession],
  );

  const rejectBookingRequest = useCallback(
    async (enquiryId: string, reason?: string) => {
      if (!session || lockSetRef.current.has(enquiryId)) {
        return false;
      }
      lockSetRef.current.add(enquiryId);
      setInFlightEnquiryIds(prev => ({ ...prev, [enquiryId]: true }));
      try {
        const gateway = getPartnerGateway(session);
        const updated = await gateway.rejectBookingRequest(session, {
          enquiryId,
          reason,
        });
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
    [session, reduceMotion, showBanner],
  );

  const startBookingWork = useCallback(
    async (bookingId: string) => {
      if (!session) {
        return false;
      }
      try {
        const gateway = getPartnerGateway(session);
        const updated = await gateway.startBookingWork(session, bookingId);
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
    [session, reduceMotion, showBanner],
  );

  const completeBookingWork = useCallback(
    async (bookingId: string, otpCode?: string) => {
      if (!session) {
        return false;
      }
      try {
        const gateway = getPartnerGateway(session);
        const res = await gateway.completeBookingWork(session, {
          bookingId,
          otpCode,
        });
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
    [session, reduceMotion, showBanner],
  );

  const sendBookingMessage = useCallback(
    async (bookingId: string, text: string) => {
      if (!session) {
        return false;
      }
      try {
        const gateway = getPartnerGateway(session);
        const updated = await gateway.sendBookingMessage(session, {
          bookingId,
          text,
        });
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
    [session, reduceMotion, showBanner],
  );

  const signOut = useCallback(async () => {
    await secureAuthStorage.clearSession();
    realtimeChannel.stop();
    setSession(null);
    setProfile(null);
    setEnquiries([]);
    setUpcomingSessions([]);
    setManagedBookings([]);
    setPayments(null);
    setVerificationModalVisible(false);
    setNotificationsModalVisible(false);
    setPaymentsModalVisible(false);
    setSubscriptionModalVisible(false);
    setAvailabilityModalVisible(false);
    setReviewsModalVisible(false);
    setAuthMode('LOGIN');
    setPhase('AUTH');
  }, []);

  const homeState = useMemo(
    () => computeHomeWorkspaceState(profile),
    [profile],
  );

  const eligible = useMemo(
    () => isPartnerEligibleForEnquiries(profile),
    [profile],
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

  const value = useMemo<PartnerContextValue>(
    () => ({
      phase,
      authMode,
      setAuthMode,
      session,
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
      requestOtp,
      verifyOtp,
      loginWithGoogle,
      enterDemoSandbox,
      approveCurrentDemoAccount,
      saveProfileDraft,
      submitProfile,
      openProfileWizard,
      uploadProfilePhoto,
      patchNannyProfile,
      submitScreeningDocument,
      saveEmployerReferences,
      submitBackgroundConsent,
      submitFitnessVerification,
      submitVerificationForReview,
      refreshWorkspace,
      toggleOnlineStatus,
      updatePreferences,
      updateNotificationPrefs,
      expressEnquiryInterest,
      respondToEnquiry,
      declineEnquiry,
      initiateSubscriptionCheckout,
      verifySubscriptionPayment,
      submitIncident,
      markNotificationRead,
      simulateDemoIncomingEnquiry,
      signOut,
    }),
    [
      phase,
      authMode,
      session,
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
      requestOtp,
      verifyOtp,
      loginWithGoogle,
      enterDemoSandbox,
      approveCurrentDemoAccount,
      saveProfileDraft,
      submitProfile,
      openProfileWizard,
      uploadProfilePhoto,
      patchNannyProfile,
      submitScreeningDocument,
      saveEmployerReferences,
      submitBackgroundConsent,
      submitFitnessVerification,
      submitVerificationForReview,
      refreshWorkspace,
      toggleOnlineStatus,
      updatePreferences,
      updateNotificationPrefs,
      expressEnquiryInterest,
      respondToEnquiry,
      declineEnquiry,
      initiateSubscriptionCheckout,
      verifySubscriptionPayment,
      submitIncident,
      markNotificationRead,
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
