import {
  BackgroundConsentRecord,
  BookingEarningRecord,
  BroadcastCustomerRequestInput,
  BroadcastDispatchResult,
  CommissionRule,
  CommissionRuleAuditItem,
  CustomerEnquiry,
  EmployerReference,
  ExpectedRatesConfig,
  FitnessVerificationRecord,
  ManagedBooking,
  NannyIncident,
  PartnerNotification,
  PartnerProfile,
  PartnerRegistrationDraft,
  PartnerSession,
  PaymentMethodOption,
  PaymentsOverviewSnapshot,
  RequestDispatchRecord,
  SavedPayoutMethod,
  ScreeningDocumentSlot,
  SubscriptionTransaction,
  UpcomingCareSession,
  WalletLedgerEntry,
  WithdrawalRequestRecord,
  WorkingHoursConfig,
  isChildcareBooking,
  isPartnerEligibleForEnquiries,
} from '../../types/domain';
import { PartnerApiError } from './errors';
import { PartnerHttpClient } from './httpClient';
import { LIVE_API_PATHS } from './liveApiEndpoints';
import { isRemoteBackendConfigured, PARTNER_ENV_CONFIG } from './config';
import {
  DEMO_INFO_REQUIRED_PARTNER,
  DEMO_INCOMPLETE_PARTNER,
  DEMO_PENDING_PARTNER,
  DEMO_UNSUBSCRIBED_PARTNER,
  DEMO_VERIFIED_PARTNER,
  DemoSandboxPreset,
  INITIAL_COMMISSION_HISTORY,
  INITIAL_COMMISSION_RULE,
  INITIAL_DEMO_INCIDENTS,
  INITIAL_DEMO_NOTIFICATIONS,
  INITIAL_UPCOMING_SESSIONS,
  createInitialDemoBookingEarnings,
  createInitialDemoEnquiries,
  createInitialDemoLedgerEntries,
  createInitialDemoManagedBookings,
  deriveWalletSummaryFromLedger,
} from '../../data/demoFixtures';
import {
  calculateNetEarningsPaise,
  computeProfileCompletion,
} from '../../utils/formatting';

export interface PartnerWorkspaceSnapshot {
  profile: PartnerProfile;
  enquiries: CustomerEnquiry[];
  upcomingSessions: UpcomingCareSession[];
  managedBookings: ManagedBooking[];
  incidents: NannyIncident[];
  notifications: PartnerNotification[];
  payments: PaymentsOverviewSnapshot;
}

export interface OtpRequestResult {
  challengeId: string;
  demoHint?: string;
  demoMode?: boolean;
  demoOtp?: string;
  expiresInSeconds?: number;
  phone?: string;
}

export interface VerifyOtpParams {
  phone: string;
  otp: string;
  challengeId: string;
  mode?: 'login' | 'signup';
  name?: string;
  city?: string;
  locality?: string;
}

export type BackendApplicationStatus =
  | 'verified'
  | 'pending'
  | 'rejected'
  | 'incomplete';

export interface VerifyOtpResult {
  session: PartnerSession;
  isNewPartner: boolean;
  profile: PartnerProfile | null;
  applicationStatus?: BackendApplicationStatus;
}

export interface PartnerBackendGateway {
  requestOtp(phone: string): Promise<OtpRequestResult>;
  verifyOtp(params: VerifyOtpParams): Promise<VerifyOtpResult>;
  enterDemoSandbox(preset: DemoSandboxPreset): Promise<{
    session: PartnerSession;
    profile: PartnerProfile;
  }>;
  fetchWorkspace(session: PartnerSession): Promise<PartnerWorkspaceSnapshot>;
  saveProfileDraft(
    session: PartnerSession,
    draft: PartnerRegistrationDraft,
  ): Promise<PartnerProfile>;
  submitProfile(
    session: PartnerSession,
    draft: PartnerRegistrationDraft,
  ): Promise<PartnerProfile>;
  uploadProfilePhoto(
    session: PartnerSession,
    asset: {
      uri: string;
      type?: string;
      fileName?: string;
      documentType?: 'PROFILE_PHOTO' | 'VERIFICATION_PHOTO' | 'IDENTITY_PROOF' | 'ADDRESS_PROOF' | 'FITNESS_DOCUMENT';
    },
  ): Promise<{ photoUrl: string }>;
  patchNannyProfile(
    session: PartnerSession,
    payload: Record<string, unknown>,
  ): Promise<PartnerProfile>;
  submitScreeningDocument(
    session: PartnerSession,
    kind: 'identity' | 'address',
    slot: ScreeningDocumentSlot,
  ): Promise<PartnerProfile>;
  saveEmployerReferences(
    session: PartnerSession,
    payload: { notApplicable: boolean; items: EmployerReference[] },
  ): Promise<PartnerProfile>;
  submitBackgroundConsent(
    session: PartnerSession,
    consentSubmitted: boolean,
  ): Promise<PartnerProfile>;
  submitFitnessVerification(
    session: PartnerSession,
    payload: {
      generalFitnessDeclared: boolean;
      immunizationReady: boolean;
      hasFitnessNote: boolean;
    },
  ): Promise<PartnerProfile>;
  submitVerificationForReview(session: PartnerSession): Promise<PartnerProfile>;
  setOnlineAvailability(
    session: PartnerSession,
    isOnline: boolean,
    approxLocality?: string,
  ): Promise<PartnerProfile>;
  updatePreferences(
    session: PartnerSession,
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
  ): Promise<PartnerProfile>;
  expressEnquiryInterest(
    session: PartnerSession,
    enquiryId: string,
    note?: string,
  ): Promise<CustomerEnquiry>;
  respondToEnquiry(
    session: PartnerSession,
    enquiryId: string,
    note: string,
  ): Promise<CustomerEnquiry>;
  declineEnquiry(
    session: PartnerSession,
    enquiryId: string,
    reason: string,
  ): Promise<CustomerEnquiry>;
  initiateSubscriptionCheckout(
    session: PartnerSession,
    method: PaymentMethodOption,
  ): Promise<{ checkoutOrderId: string; amountInr: number; providerName: string }>;
  verifySubscriptionPayment(
    session: PartnerSession,
    params: {
      checkoutOrderId: string;
      method: PaymentMethodOption;
      simulateFailure?: boolean;
    },
  ): Promise<{ profile: PartnerProfile; transaction: SubscriptionTransaction }>;
  submitIncident(
    session: PartnerSession,
    incident: Omit<NannyIncident, 'id' | 'reportedBy' | 'status' | 'timestamp'>,
  ): Promise<NannyIncident>;
  fetchPaymentsOverview(session: PartnerSession): Promise<PaymentsOverviewSnapshot>;
  processCompletedBookingCredit(
    session: PartnerSession,
    params: {
      bookingId: string;
      bookingReference: string;
      bookingTitle: string;
      bookingDateLabel: string;
      eligibleBookingAmountPaise: number;
      deductionsPaise?: number;
      deductionsReason?: string;
      idempotencyKey: string;
    },
  ): Promise<PaymentsOverviewSnapshot>;
  settlePendingBookingEarning(
    session: PartnerSession,
    bookingId: string,
  ): Promise<PaymentsOverviewSnapshot>;
  updateAdminCommissionRule(
    session: PartnerSession,
    params: {
      newPercent: number;
      effectiveFromIso: string;
      reason: string;
      adminAuthToken: string;
    },
  ): Promise<{
    activeRule: CommissionRule;
    history: CommissionRuleAuditItem[];
  }>;
  addBankPayoutMethod(
    session: PartnerSession,
    params: {
      accountHolderName: string;
      accountNumber: string;
      confirmAccountNumber: string;
      ifscCode: string;
    },
  ): Promise<PaymentsOverviewSnapshot>;
  addUpiPayoutMethod(
    session: PartnerSession,
    params: { upiId: string },
  ): Promise<PaymentsOverviewSnapshot>;
  requestWithdrawal(
    session: PartnerSession,
    params: {
      payoutMethodId: string;
      amountPaise: number;
      idempotencyKey: string;
    },
  ): Promise<PaymentsOverviewSnapshot>;
  confirmWithdrawalOutcome(
    session: PartnerSession,
    params: {
      withdrawalId: string;
      simulateFailure?: boolean;
      failureReason?: string;
    },
  ): Promise<PaymentsOverviewSnapshot>;
  acceptBookingRequest(
    session: PartnerSession,
    params: { enquiryId: string; idempotencyKey: string },
  ): Promise<{ enquiry: CustomerEnquiry; booking: ManagedBooking }>;
  rejectBookingRequest(
    session: PartnerSession,
    params: { enquiryId: string; reason?: string },
  ): Promise<CustomerEnquiry>;
  startBookingWork(
    session: PartnerSession,
    bookingId: string,
  ): Promise<ManagedBooking>;
  completeBookingWork(
    session: PartnerSession,
    params: { bookingId: string; otpCode?: string },
  ): Promise<{ booking: ManagedBooking; payments: PaymentsOverviewSnapshot }>;
  sendBookingMessage(
    session: PartnerSession,
    params: { bookingId: string; text: string },
  ): Promise<ManagedBooking>;
}

interface BackendOtpRequestResponse {
  success?: boolean;
  challengeId: string;
  phone?: string;
  role?: string;
  provider?: string;
  expiresInSeconds?: number;
  expiresAt?: string;
  message?: string;
  demoMode?: boolean;
  demoOtp?: string;
}

interface BackendOtpVerifyResponse {
  success?: boolean;
  isNewUser?: boolean;
  token?: string;
  refreshToken?: string;
  user?: {
    id: string;
    name?: string;
    email?: string;
    phone?: string;
    username?: string;
    role: string;
    location?: string;
  };
  location?: {
    city?: string | null;
    locality?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  };
  message?: string;
  // Backward-compatible nested session shape
  session?: PartnerSession;
  isNewPartner?: boolean;
  profile?: PartnerProfile | null;
}

interface BackendNannyMeResponse {
  user?: BackendOtpVerifyResponse['user'];
  application?: {
    id?: string;
    status?: string;
    fullName?: string;
    city?: string;
    locality?: string;
    serviceAreas?: string[];
    onboardingCompleted?: boolean;
    kycCompleted?: boolean;
    profileSubmitted?: boolean;
  } | null;
  profile?: PartnerProfile | null;
}

function getDevicePlatform(): 'ios' | 'android' {
  try {
    const rn = require('react-native');
    return rn?.Platform?.OS === 'android' ? 'android' : 'ios';
  } catch {
    return 'ios';
  }
}

function mapApplicationStatus(
  rawStatus?: string | null,
): BackendApplicationStatus {
  const normalized = (rawStatus || '').toLowerCase();
  if (normalized === 'verified' || normalized === 'approved') {
    return 'verified';
  }
  if (
    normalized === 'pending' ||
    normalized === 'submitted' ||
    normalized === 'under_review'
  ) {
    return 'pending';
  }
  if (normalized === 'rejected') {
    return 'rejected';
  }
  return 'incomplete';
}

function buildFallbackPartnerProfile(
  session: PartnerSession,
  overrides?: {
    name?: string;
    city?: string;
    locality?: string;
    applicationStatus?: BackendApplicationStatus;
  },
): PartnerProfile {
  const appStatus = overrides?.applicationStatus ?? 'incomplete';
  const verificationState =
    appStatus === 'verified'
      ? 'APPROVED'
      : appStatus === 'pending'
        ? 'UNDER_REVIEW'
        : appStatus === 'rejected'
          ? 'REJECTED'
          : 'NOT_STARTED';

  const resolvedCity =
    overrides?.city ||
    session.location?.city ||
    DEMO_INCOMPLETE_PARTNER.city;
  const resolvedLocality =
    overrides?.locality ||
    session.location?.locality ||
    session.user?.location ||
    '';

  return {
    ...deepClone(DEMO_INCOMPLETE_PARTNER),
    id: session.partnerId,
    phone: session.phone,
    email: session.user?.email,
    fullName:
      overrides?.name ||
      session.user?.name ||
      'Appuge Partner',
    city: resolvedCity,
    serviceAreas: resolvedLocality ? [resolvedLocality] : [],
    profileSubmitted: appStatus === 'verified' || appStatus === 'pending',
    verification: {
      ...deepClone(DEMO_INCOMPLETE_PARTNER.verification),
      overallState: verificationState,
      statusHeadline:
        appStatus === 'verified'
          ? 'Verified & Approved'
          : appStatus === 'pending'
            ? 'Verification Under Review'
            : appStatus === 'rejected'
              ? 'Verification Not Approved'
              : 'Complete Your Screening',
      statusMessage:
        appStatus === 'verified'
          ? 'Your profile is approved and ready for bookings.'
          : appStatus === 'pending'
            ? 'Under Super Admin verification — your profile stays hidden from parents until approved.'
            : 'Complete your onboarding profile and KYC screening.',
    },
  };
}

function buildProfileFromDraft(
  session: PartnerSession,
  draft: PartnerRegistrationDraft,
  submitted: boolean,
  existing?: PartnerProfile,
): PartnerProfile {
  const base = existing || deepClone(DEMO_INCOMPLETE_PARTNER);

  const nextVerification = deepClone(base.verification);
  if (submitted && nextVerification.overallState === 'NOT_STARTED') {
    nextVerification.statusHeadline = 'Complete Security Verification';
    nextVerification.statusMessage =
      'Upload your 5 verification items so Appuge Trust & Safety can verify your profile.';
  }

  return {
    ...base,
    id: session.partnerId,
    phone: session.phone,
    photoUri: draft.photoUri ?? base.photoUri,
    fullName: draft.fullName.trim() || base.fullName,
    city: draft.city || base.city,
    eligibilityConfirmed: draft.eligibilityConfirmed,
    profileCompletionPct: submitted ? 100 : computeProfileCompletion(draft),
    profileSubmitted: submitted,
    headline:
      draft.preferredCare.length > 0
        ? `${draft.preferredCare.slice(0, 2).join(' · ')} Specialist`
        : base.headline,
    bio: draft.bio.trim(),
    experienceYears: draft.experienceYears,
    experienceDuration: draft.experienceDuration,
    skills: draft.skills,
    languages: draft.languages,
    preferredCare: draft.preferredCare,
    serviceAreas: draft.serviceAreas,
    isOnline: false,
    verification: nextVerification,
  };
}

/**
 * Live HTTP Gateway used whenever `PARTNER_ENV_CONFIG.apiBaseUrl` is configured.
 */
class HttpPartnerGateway implements PartnerBackendGateway {
  private readonly http = new PartnerHttpClient();
  private readonly cachedProfilesById = new Map<string, PartnerProfile>();

  public async requestOtp(phone: string): Promise<OtpRequestResult> {
    const res = await this.http.request<BackendOtpRequestResponse>(
      LIVE_API_PATHS.partnerAuth.otpRequest,
      {
        method: 'POST',
        body: { phone, role: 'partner' },
      },
    );

    const demoOtp = res.demoOtp;
    return {
      challengeId: res.challengeId,
      demoMode: Boolean(res.demoMode),
      demoOtp,
      demoHint: res.demoMode && demoOtp ? demoOtp : demoOtp,
      expiresInSeconds: res.expiresInSeconds,
      phone: res.phone,
    };
  }

  public async verifyOtp(params: VerifyOtpParams): Promise<VerifyOtpResult> {
    const body: Record<string, unknown> = {
      phone: params.phone,
      otp: params.otp,
      challengeId: params.challengeId,
      role: 'partner',
    };

    if (params.mode === 'signup') {
      if (params.name?.trim()) {
        body.name = params.name.trim();
      }
      if (params.city?.trim()) {
        body.city = params.city.trim();
      }
      if (params.locality?.trim()) {
        body.locality = params.locality.trim();
      }
    }

    const res = await this.http.request<BackendOtpVerifyResponse>(
      LIVE_API_PATHS.partnerAuth.otpVerify,
      {
        method: 'POST',
        body,
      },
    );

    if (res.session) {
      if (res.session.role !== 'PARTNER_NANNY') {
        throw new PartnerApiError(
          'FORBIDDEN_ROLE',
          'This phone number is registered as a customer account. Sign in with a Partner account.',
        );
      }
      return {
        session: res.session,
        isNewPartner: Boolean(res.isNewPartner),
        profile: res.profile ?? null,
      };
    }

    if (!res.token || !res.user) {
      throw new PartnerApiError(
        'SERVER_ERROR',
        res.message || 'Unexpected verification response from server.',
      );
    }

    const backendRole = (res.user.role || '').toLowerCase();
    if (backendRole !== 'nanny' && backendRole !== 'partner') {
      throw new PartnerApiError(
        'FORBIDDEN_ROLE',
        'This phone number is registered under a different account role. Sign in with a Nanny Partner account.',
      );
    }

    const session: PartnerSession = {
      accessToken: res.token,
      refreshToken: res.refreshToken || '',
      partnerId: res.user.id,
      phone: res.user.phone || params.phone,
      role: 'PARTNER_NANNY',
      mode: 'LIVE',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      isNewUser: Boolean(res.isNewUser),
      user: res.user,
      location: res.location,
    };

    // Register device push token (non-blocking)
    await this.registerPushTokenBestEffort(session);

    // Fetch nanny profile / application state
    const meState = await this.fetchNannyMeBestEffort(session, {
      name: params.name,
      city: params.city,
      locality: params.locality,
    });

    const isNewPartner =
      Boolean(res.isNewUser) || meState.applicationStatus === 'incomplete';

    return {
      session,
      isNewPartner,
      profile: meState.profile,
      applicationStatus: meState.applicationStatus,
    };
  }

  private async registerPushTokenBestEffort(
    session: PartnerSession,
  ): Promise<void> {
    try {
      await this.http.request(LIVE_API_PATHS.nannyAuth.pushTokens, {
        method: 'POST',
        token: session.accessToken,
        body: {
          platform: getDevicePlatform(),
          token: `device-${session.partnerId}`,
          app: 'AppugeNannyPartner',
        },
      });
    } catch {
      // Push token registration is best-effort and must not block login
    }
  }

  private async fetchNannyMeBestEffort(
    session: PartnerSession,
    signupHints?: { name?: string; city?: string; locality?: string },
  ): Promise<{
    profile: PartnerProfile;
    applicationStatus: BackendApplicationStatus;
  }> {
    try {
      const me = await this.http.request<BackendNannyMeResponse>(
        LIVE_API_PATHS.nanny.me,
        { token: session.accessToken },
      );

      if (me?.profile) {
        const mapped = mapApplicationStatus(
          me.application?.status ||
            (me.profile.verification?.overallState === 'APPROVED'
              ? 'verified'
              : me.profile.verification?.overallState === 'UNDER_REVIEW'
                ? 'pending'
                : 'incomplete'),
        );
        return { profile: me.profile, applicationStatus: mapped };
      }

      const appStatus = mapApplicationStatus(me?.application?.status);
      const profile = buildFallbackPartnerProfile(session, {
        name: me?.application?.fullName || me?.user?.name || signupHints?.name,
        city: me?.application?.city || signupHints?.city,
        locality:
          me?.application?.locality ||
          me?.application?.serviceAreas?.[0] ||
          signupHints?.locality,
        applicationStatus: appStatus,
      });
      return { profile, applicationStatus: appStatus };
    } catch {
      const fallback =
        this.cachedProfilesById.get(session.partnerId) ||
        buildFallbackPartnerProfile(session, {
          name: signupHints?.name,
          city: signupHints?.city,
          locality: signupHints?.locality,
          applicationStatus: 'incomplete',
        });
      return {
        profile: fallback,
        applicationStatus:
          fallback.verification.overallState === 'APPROVED'
            ? 'verified'
            : fallback.verification.overallState === 'UNDER_REVIEW'
              ? 'pending'
              : 'incomplete',
      };
    }
  }

  public async enterDemoSandbox(): Promise<never> {
    throw new PartnerApiError(
      'FORBIDDEN_ROLE',
      'Demo mode is disabled when connected to a live Appuge server.',
    );
  }

  public async fetchWorkspace(
    session: PartnerSession,
  ): Promise<PartnerWorkspaceSnapshot> {
    try {
      const data = await this.http.request<PartnerWorkspaceSnapshot>(
        '/api/v1/partner/workspace',
        { token: session.accessToken },
      );

      return {
        ...data,
        enquiries: (data.enquiries || []).filter(isChildcareBooking),
        upcomingSessions: (data.upcomingSessions || []).filter(isChildcareBooking),
      };
    } catch (err) {
      if (err instanceof PartnerApiError && err.code === 'UNAUTHORIZED') {
        throw err;
      }
      const meState = await this.fetchNannyMeBestEffort(session);
      return {
        profile: meState.profile,
        enquiries: [],
        upcomingSessions: [],
        managedBookings: [],
        incidents: [],
        notifications: [],
        payments: {
          wallet: {
            nannyId: session.partnerId,
            currency: 'INR',
            totalEarningsPaise: 0,
            pendingEarningsPaise: 0,
            availableBalancePaise: 0,
            withdrawalProcessingPaise: 0,
            totalWithdrawnPaise: 0,
            withdrawalStage2Enabled: true,
            lastSyncedAtIso: new Date().toISOString(),
            isDemoLedger: false,
          },
          earnings: [],
          transactions: [],
          payoutMethods: [],
          activeWithdrawal: null,
          activeCommissionRule: deepClone(INITIAL_COMMISSION_RULE),
          commissionHistory: [],
        },
      };
    }
  }

  public async saveProfileDraft(
    session: PartnerSession,
    draft: PartnerRegistrationDraft,
  ) {
    const localUpdated = buildProfileFromDraft(
      session,
      draft,
      false,
      this.cachedProfilesById.get(session.partnerId),
    );
    this.cachedProfilesById.set(session.partnerId, localUpdated);
    return deepClone(localUpdated);
  }

  public async submitProfile(
    session: PartnerSession,
    draft: PartnerRegistrationDraft,
  ) {
    const localSubmitted = buildProfileFromDraft(
      session,
      draft,
      true,
      this.cachedProfilesById.get(session.partnerId),
    );
    try {
      const res = await this.http.request<PartnerProfile | { profile?: PartnerProfile }>(
        LIVE_API_PATHS.nanny.applications,
        {
          method: 'POST',
          token: session.accessToken,
          body: {
            fullName: draft.fullName.trim(),
            phone: session.phone,
            city: draft.city,
            locality: draft.serviceAreas[0] || session.location?.locality || '',
            serviceAreas: draft.serviceAreas,
            skills: draft.skills,
            languages: draft.languages,
            preferredCare: draft.preferredCare,
            experienceYears: draft.experienceYears,
            experienceDuration: draft.experienceDuration,
            bio: draft.bio.trim(),
            eligibilityConfirmed: draft.eligibilityConfirmed,
          },
        },
      );
      const resolved =
        res && 'profile' in res && res.profile
          ? res.profile
          : res && 'id' in res
            ? (res as PartnerProfile)
            : localSubmitted;
      this.cachedProfilesById.set(session.partnerId, resolved);
      return deepClone(resolved);
    } catch (err) {
      if (
        err instanceof PartnerApiError &&
        (err.code === 'UNAUTHORIZED' ||
          err.code === 'FORBIDDEN_ROLE' ||
          err.code === 'VALIDATION_ERROR')
      ) {
        throw err;
      }
      this.cachedProfilesById.set(session.partnerId, localSubmitted);
      return deepClone(localSubmitted);
    }
  }

  public async uploadProfilePhoto(
    session: PartnerSession,
    asset: {
      uri: string;
      type?: string;
      fileName?: string;
      documentType?: 'PROFILE_PHOTO' | 'VERIFICATION_PHOTO' | 'IDENTITY_PROOF' | 'ADDRESS_PROOF' | 'FITNESS_DOCUMENT';
    },
  ): Promise<{ photoUrl: string }> {
    const docTypeMap: Record<string, string> = {
      PROFILE_PHOTO: 'profile_photo',
      VERIFICATION_PHOTO: 'profile_photo',
      IDENTITY_PROOF: 'identity_proof',
      ADDRESS_PROOF: 'address_proof',
      FITNESS_DOCUMENT: 'medical_fitness',
    };
    const docType = docTypeMap[asset.documentType || 'PROFILE_PHOTO'] || 'profile_photo';

    const formData = new FormData();
    formData.append('docType', docType);
    formData.append('file', {
      uri: asset.uri,
      type: asset.type || 'image/jpeg',
      name: asset.fileName || `photo-${Date.now()}.jpg`,
    } as unknown as Blob);

    const res = await this.http.uploadFormData<{
      url?: string;
      photoUrl?: string;
      photoUri?: string;
      fileUrl?: string;
    }>(LIVE_API_PATHS.nanny.kycUpload, formData, {
      token: session.accessToken,
    });

    const photoUrl =
      res.photoUrl || res.url || res.photoUri || res.fileUrl || asset.uri;
    return { photoUrl };
  }

  public async patchNannyProfile(
    session: PartnerSession,
    payload: Record<string, unknown>,
  ): Promise<PartnerProfile> {
    return await this.http.request<PartnerProfile>(LIVE_API_PATHS.nanny.profile, {
      method: 'PATCH',
      token: session.accessToken,
      body: payload,
    });
  }

  public async submitScreeningDocument(
    session: PartnerSession,
    kind: 'identity' | 'address',
    slot: ScreeningDocumentSlot,
  ) {
    try {
      return await this.http.request<PartnerProfile>(
        LIVE_API_PATHS.nanny.kycUpload,
        {
          method: 'POST',
          token: session.accessToken,
          body: { kind, ...slot },
        },
      );
    } catch (err) {
      if (
        err instanceof PartnerApiError &&
        (err.code === 'UNAUTHORIZED' || err.code === 'FORBIDDEN_ROLE')
      ) {
        throw err;
      }
      const existing =
        this.cachedProfilesById.get(session.partnerId) ||
        buildFallbackPartnerProfile(session);
      const next = deepClone(existing);
      if (kind === 'identity') {
        next.verification.identityProof = { ...slot, status: 'SUBMITTED' };
      } else {
        next.verification.addressProof = { ...slot, status: 'SUBMITTED' };
      }
      this.cachedProfilesById.set(session.partnerId, next);
      return deepClone(next);
    }
  }

  public async saveEmployerReferences(
    session: PartnerSession,
    payload: { notApplicable: boolean; items: EmployerReference[] },
  ) {
    try {
      return await this.http.request<PartnerProfile>(
        LIVE_API_PATHS.nanny.verificationReferences,
        {
          method: 'POST',
          token: session.accessToken,
          body: payload,
        },
      );
    } catch (err) {
      if (
        err instanceof PartnerApiError &&
        (err.code === 'UNAUTHORIZED' || err.code === 'FORBIDDEN_ROLE')
      ) {
        throw err;
      }
      const existing =
        this.cachedProfilesById.get(session.partnerId) ||
        buildFallbackPartnerProfile(session);
      const next = deepClone(existing);
      next.verification.employerReferences = {
        ...next.verification.employerReferences,
        status: payload.notApplicable ? 'NOT_APPLICABLE' : 'SUBMITTED',
        notApplicable: payload.notApplicable,
        items: payload.items,
      };
      this.cachedProfilesById.set(session.partnerId, next);
      return deepClone(next);
    }
  }

  public async submitBackgroundConsent(
    session: PartnerSession,
    consentSubmitted: boolean,
  ) {
    try {
      return await this.http.request<PartnerProfile>(
        LIVE_API_PATHS.nanny.verificationConsent,
        {
          method: 'POST',
          token: session.accessToken,
          body: { consentSubmitted },
        },
      );
    } catch (err) {
      if (
        err instanceof PartnerApiError &&
        (err.code === 'UNAUTHORIZED' || err.code === 'FORBIDDEN_ROLE')
      ) {
        throw err;
      }
      const existing =
        this.cachedProfilesById.get(session.partnerId) ||
        buildFallbackPartnerProfile(session);
      const next = deepClone(existing);
      next.verification.backgroundConsent = {
        ...next.verification.backgroundConsent,
        status: consentSubmitted ? 'SUBMITTED' : 'NOT_STARTED',
        consentSubmitted,
      };
      this.cachedProfilesById.set(session.partnerId, next);
      return deepClone(next);
    }
  }

  public async submitFitnessVerification(
    session: PartnerSession,
    payload: {
      generalFitnessDeclared: boolean;
      immunizationReady: boolean;
      hasFitnessNote: boolean;
    },
  ) {
    return this.http.request<PartnerProfile>(
      '/api/v1/partner/verification/fitness',
      {
        method: 'POST',
        token: session.accessToken,
        body: payload,
      },
    );
  }

  public async submitVerificationForReview(session: PartnerSession) {
    return this.http.request<PartnerProfile>(
      '/api/v1/partner/verification/submit',
      {
        method: 'POST',
        token: session.accessToken,
      },
    );
  }

  public async setOnlineAvailability(
    session: PartnerSession,
    isOnline: boolean,
    approxLocality?: string,
  ) {
    return this.http.request<PartnerProfile>(
      '/api/v1/partner/availability/status',
      {
        method: 'PATCH',
        token: session.accessToken,
        body: { isOnline, approxLocality },
      },
    );
  }

  public async updatePreferences(
    session: PartnerSession,
    updates: Record<string, unknown>,
  ) {
    return this.http.request<PartnerProfile>(
      '/api/v1/partner/profile/preferences',
      {
        method: 'PATCH',
        token: session.accessToken,
        body: updates,
      },
    );
  }

  public async expressEnquiryInterest(
    session: PartnerSession,
    enquiryId: string,
    note?: string,
  ) {
    return this.http.request<CustomerEnquiry>(
      `/api/v1/partner/enquiries/${encodeURIComponent(enquiryId)}/interest`,
      {
        method: 'POST',
        token: session.accessToken,
        idempotencyKey: `interest-${enquiryId}`,
        body: { note },
      },
    );
  }

  public async respondToEnquiry(
    session: PartnerSession,
    enquiryId: string,
    note: string,
  ) {
    return this.http.request<CustomerEnquiry>(
      `/api/v1/partner/enquiries/${encodeURIComponent(enquiryId)}/respond`,
      {
        method: 'POST',
        token: session.accessToken,
        idempotencyKey: `respond-${enquiryId}`,
        body: { note },
      },
    );
  }

  public async declineEnquiry(
    session: PartnerSession,
    enquiryId: string,
    reason: string,
  ) {
    return this.http.request<CustomerEnquiry>(
      `/api/v1/partner/enquiries/${encodeURIComponent(enquiryId)}/not-interested`,
      {
        method: 'POST',
        token: session.accessToken,
        idempotencyKey: `decline-enq-${enquiryId}`,
        body: { reason },
      },
    );
  }

  public async initiateSubscriptionCheckout(
    session: PartnerSession,
    method: PaymentMethodOption,
  ) {
    return this.http.request<{
      checkoutOrderId: string;
      amountInr: number;
      providerName: string;
    }>('/api/v1/partner/subscription/checkout', {
      method: 'POST',
      token: session.accessToken,
      idempotencyKey: `sub-checkout-${Date.now()}`,
      body: { plan: 'PARTNER_MONTHLY_29', method },
    });
  }

  public async verifySubscriptionPayment(
    session: PartnerSession,
    params: {
      checkoutOrderId: string;
      method: PaymentMethodOption;
      simulateFailure?: boolean;
    },
  ) {
    return this.http.request<{
      profile: PartnerProfile;
      transaction: SubscriptionTransaction;
    }>('/api/v1/partner/subscription/verify', {
      method: 'POST',
      token: session.accessToken,
      body: params,
    });
  }

  public async submitIncident(
    session: PartnerSession,
    incident: Omit<NannyIncident, 'id' | 'reportedBy' | 'status' | 'timestamp'>,
  ) {
    return this.http.request<NannyIncident>('/api/v1/partner/incidents', {
      method: 'POST',
      token: session.accessToken,
      body: incident,
    });
  }

  public async fetchPaymentsOverview(
    session: PartnerSession,
  ): Promise<PaymentsOverviewSnapshot> {
    return this.http.request<PaymentsOverviewSnapshot>(
      '/api/v1/partner/payments/overview',
      { token: session.accessToken },
    );
  }

  public async processCompletedBookingCredit(
    session: PartnerSession,
    params: {
      bookingId: string;
      bookingReference: string;
      bookingTitle: string;
      bookingDateLabel: string;
      eligibleBookingAmountPaise: number;
      deductionsPaise?: number;
      deductionsReason?: string;
      idempotencyKey: string;
    },
  ): Promise<PaymentsOverviewSnapshot> {
    return this.http.request<PaymentsOverviewSnapshot>(
      '/api/v1/partner/payments/booking-credits',
      {
        method: 'POST',
        token: session.accessToken,
        idempotencyKey: params.idempotencyKey,
        body: params,
      },
    );
  }

  public async settlePendingBookingEarning(
    session: PartnerSession,
    bookingId: string,
  ): Promise<PaymentsOverviewSnapshot> {
    return this.http.request<PaymentsOverviewSnapshot>(
      `/api/v1/partner/payments/settlements/${encodeURIComponent(bookingId)}`,
      {
        method: 'POST',
        token: session.accessToken,
        idempotencyKey: `settle-${bookingId}`,
      },
    );
  }

  public async updateAdminCommissionRule(
    session: PartnerSession,
    params: {
      newPercent: number;
      effectiveFromIso: string;
      reason: string;
      adminAuthToken: string;
    },
  ) {
    return this.http.request<{
      activeRule: CommissionRule;
      history: CommissionRuleAuditItem[];
    }>('/api/v1/admin/commission-rules', {
      method: 'POST',
      token: params.adminAuthToken || session.accessToken,
      body: {
        commissionPercent: params.newPercent,
        effectiveFromIso: params.effectiveFromIso,
        reason: params.reason,
      },
    });
  }

  public async addBankPayoutMethod(
    session: PartnerSession,
    params: {
      accountHolderName: string;
      accountNumber: string;
      confirmAccountNumber: string;
      ifscCode: string;
    },
  ): Promise<PaymentsOverviewSnapshot> {
    return this.http.request<PaymentsOverviewSnapshot>(
      '/api/v1/partner/payments/payout-methods/bank',
      {
        method: 'POST',
        token: session.accessToken,
        body: params,
      },
    );
  }

  public async addUpiPayoutMethod(
    session: PartnerSession,
    params: { upiId: string },
  ): Promise<PaymentsOverviewSnapshot> {
    return this.http.request<PaymentsOverviewSnapshot>(
      '/api/v1/partner/payments/payout-methods/upi',
      {
        method: 'POST',
        token: session.accessToken,
        body: params,
      },
    );
  }

  public async requestWithdrawal(
    session: PartnerSession,
    params: {
      payoutMethodId: string;
      amountPaise: number;
      idempotencyKey: string;
    },
  ): Promise<PaymentsOverviewSnapshot> {
    return this.http.request<PaymentsOverviewSnapshot>(
      '/api/v1/partner/payments/withdrawals',
      {
        method: 'POST',
        token: session.accessToken,
        idempotencyKey: params.idempotencyKey,
        body: {
          payoutMethodId: params.payoutMethodId,
          amountPaise: params.amountPaise,
        },
      },
    );
  }

  public async confirmWithdrawalOutcome(
    session: PartnerSession,
    params: {
      withdrawalId: string;
      simulateFailure?: boolean;
      failureReason?: string;
    },
  ): Promise<PaymentsOverviewSnapshot> {
    return this.http.request<PaymentsOverviewSnapshot>(
      `/api/v1/partner/payments/withdrawals/${encodeURIComponent(params.withdrawalId)}/confirm`,
      {
        method: 'POST',
        token: session.accessToken,
        body: {
          simulateFailure: params.simulateFailure,
          failureReason: params.failureReason,
        },
      },
    );
  }

  public async acceptBookingRequest(
    session: PartnerSession,
    params: { enquiryId: string; idempotencyKey: string },
  ): Promise<{ enquiry: CustomerEnquiry; booking: ManagedBooking }> {
    return this.http.request<{
      enquiry: CustomerEnquiry;
      booking: ManagedBooking;
    }>(
      `/api/v1/partner/requests/${encodeURIComponent(params.enquiryId)}/accept`,
      {
        method: 'POST',
        token: session.accessToken,
        idempotencyKey: params.idempotencyKey,
      },
    );
  }

  public async rejectBookingRequest(
    session: PartnerSession,
    params: { enquiryId: string; reason?: string },
  ): Promise<CustomerEnquiry> {
    return this.http.request<CustomerEnquiry>(
      `/api/v1/partner/requests/${encodeURIComponent(params.enquiryId)}/reject`,
      {
        method: 'POST',
        token: session.accessToken,
        body: { reason: params.reason },
      },
    );
  }

  public async startBookingWork(
    session: PartnerSession,
    bookingId: string,
  ): Promise<ManagedBooking> {
    return this.http.request<ManagedBooking>(
      `/api/v1/partner/bookings/${encodeURIComponent(bookingId)}/start`,
      {
        method: 'POST',
        token: session.accessToken,
      },
    );
  }

  public async completeBookingWork(
    session: PartnerSession,
    params: { bookingId: string; otpCode?: string },
  ): Promise<{ booking: ManagedBooking; payments: PaymentsOverviewSnapshot }> {
    return this.http.request<{
      booking: ManagedBooking;
      payments: PaymentsOverviewSnapshot;
    }>(
      `/api/v1/partner/bookings/${encodeURIComponent(params.bookingId)}/complete`,
      {
        method: 'POST',
        token: session.accessToken,
        body: { otpCode: params.otpCode },
      },
    );
  }

  public async sendBookingMessage(
    session: PartnerSession,
    params: { bookingId: string; text: string },
  ): Promise<ManagedBooking> {
    return this.http.request<ManagedBooking>(
      `/api/v1/partner/bookings/${encodeURIComponent(params.bookingId)}/messages`,
      {
        method: 'POST',
        token: session.accessToken,
        body: { text: params.text },
      },
    );
  }
}

/**
 * Explicit Development Demo Sandbox Gateway (__DEV__-gated).
 * Enforces every backend rule:
 * - Client cannot self-approve verification (`SUBMITTED` / `UNDER_REVIEW` only).
 * - Client cannot mark ₹29 payment Paid without gateway verification call.
 * - Online status requires both `APPROVED` verification AND `ACTIVE` subscription.
 */
class DemoSandboxGateway implements PartnerBackendGateway {
  private profilesById = new Map<string, PartnerProfile>();
  private enquiries: CustomerEnquiry[] = createInitialDemoEnquiries();
  private upcomingSessions: UpcomingCareSession[] = [...INITIAL_UPCOMING_SESSIONS];
  private incidents: NannyIncident[] = [...INITIAL_DEMO_INCIDENTS];
  private notifications: PartnerNotification[] = [...INITIAL_DEMO_NOTIFICATIONS];
  private activeOtpChallenges = new Map<string, { phone: string; code: string }>();

  // Stage 1 Auditable Financial Ledger & Commission State
  private activeCommissionRule: CommissionRule = deepClone(INITIAL_COMMISSION_RULE);
  private commissionHistory: CommissionRuleAuditItem[] = deepClone(
    INITIAL_COMMISSION_HISTORY,
  );
  private bookingEarningsByPartner = new Map<string, BookingEarningRecord[]>();
  private ledgerEntriesByPartner = new Map<string, WalletLedgerEntry[]>();
  private processedCreditKeys = new Set<string>();
  private payoutMethodsByPartner = new Map<string, SavedPayoutMethod[]>();
  private withdrawalsByPartner = new Map<string, WithdrawalRequestRecord[]>();
  private processedWithdrawalKeys = new Set<string>();
  private managedBookingsByPartner = new Map<string, ManagedBooking[]>();
  private acceptedEnquiryIds = new Set<string>();
  private assignedNannyByRequestId = new Map<string, string>();
  private dispatchesByRequestId = new Map<string, RequestDispatchRecord[]>();
  private sentNotificationKeys = new Set<string>();
  private notificationsByPartner = new Map<string, PartnerNotification[]>();
  private customerNotificationsByRequestId = new Map<string, string[]>();
  private expiredRequestIds = new Set<string>();

  constructor() {
    this.seedDefaults();
  }

  private seedPartnerLedger(partnerId: string, withSampleHistory: boolean) {
    if (!withSampleHistory) {
      this.bookingEarningsByPartner.set(partnerId, []);
      this.ledgerEntriesByPartner.set(partnerId, []);
      this.payoutMethodsByPartner.set(partnerId, []);
      this.withdrawalsByPartner.set(partnerId, []);
      this.managedBookingsByPartner.set(partnerId, []);
      return;
    }
    const earnings = createInitialDemoBookingEarnings(partnerId);
    const entries = createInitialDemoLedgerEntries(partnerId, earnings);
    this.bookingEarningsByPartner.set(partnerId, earnings);
    this.ledgerEntriesByPartner.set(partnerId, entries);
    this.managedBookingsByPartner.set(
      partnerId,
      createInitialDemoManagedBookings(),
    );
    for (const entry of entries) {
      this.processedCreditKeys.add(entry.idempotencyKey);
    }
    if (partnerId === DEMO_VERIFIED_PARTNER.id) {
      this.payoutMethodsByPartner.set(partnerId, [
        {
          id: 'pm-upi-demo-1',
          kind: 'UPI',
          label: 'UPI ID',
          maskedDetail: 'la***@okaxis',
          isVerified: true,
          isDefault: true,
          addedAtIso: '2026-11-15T10:00:00.000Z',
        },
        {
          id: 'pm-bank-demo-1',
          kind: 'BANK_ACCOUNT',
          label: 'HDFC Bank',
          maskedDetail: '•••• 4821 · HDFC0001234',
          accountHolderName: 'Lakshmi Rao',
          ifscCode: 'HDFC0001234',
          isVerified: true,
          isDefault: false,
          addedAtIso: '2026-11-10T10:00:00.000Z',
        },
      ]);
    } else {
      this.payoutMethodsByPartner.set(partnerId, []);
    }
    this.withdrawalsByPartner.set(partnerId, []);
  }

  private seedDefaults() {
    this.profilesById.set(DEMO_VERIFIED_PARTNER.id, deepClone(DEMO_VERIFIED_PARTNER));
    this.profilesById.set(DEMO_PENDING_PARTNER.id, deepClone(DEMO_PENDING_PARTNER));
    this.profilesById.set(
      DEMO_INFO_REQUIRED_PARTNER.id,
      deepClone(DEMO_INFO_REQUIRED_PARTNER),
    );
    this.profilesById.set(
      DEMO_UNSUBSCRIBED_PARTNER.id,
      deepClone(DEMO_UNSUBSCRIBED_PARTNER),
    );
    this.profilesById.set(
      DEMO_INCOMPLETE_PARTNER.id,
      deepClone(DEMO_INCOMPLETE_PARTNER),
    );

    this.seedPartnerLedger(DEMO_VERIFIED_PARTNER.id, true);
    this.seedPartnerLedger(DEMO_UNSUBSCRIBED_PARTNER.id, true);
    this.seedPartnerLedger(DEMO_PENDING_PARTNER.id, false);
    this.seedPartnerLedger(DEMO_INFO_REQUIRED_PARTNER.id, false);
    this.seedPartnerLedger(DEMO_INCOMPLETE_PARTNER.id, false);
  }

  private assertDemoAllowed() {
    if (!PARTNER_ENV_CONFIG.allowDemoSandbox) {
      throw new PartnerApiError(
        'BACKEND_NOT_CONFIGURED',
        'Demo mode is only available when no live API URL is configured.',
      );
    }
  }

  public async requestOtp(phone: string): Promise<OtpRequestResult> {
    this.assertDemoAllowed();
    await delay(280);
    const challengeId = `demo-otp-${Date.now()}`;
    this.activeOtpChallenges.set(challengeId, { phone, code: '123456' });
    return {
      challengeId,
      demoHint: '123456',
      demoMode: true,
      demoOtp: '123456',
      expiresInSeconds: 300,
    };
  }

  public async verifyOtp(params: VerifyOtpParams): Promise<VerifyOtpResult> {
    this.assertDemoAllowed();
    await delay(320);
    const challenge = this.activeOtpChallenges.get(params.challengeId);
    if (!challenge || params.otp !== challenge.code) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Incorrect 6-digit code. In Demo Sandbox, enter 123456.',
      );
    }

    const normalized = params.phone.replace(/\D/g, '').slice(-10);
    const existing = Array.from(this.profilesById.values()).find(
      p => p.phone.replace(/\D/g, '').slice(-10) === normalized,
    );

    const partnerId = existing?.id || `nan-${normalized || Date.now()}`;
    const session: PartnerSession = {
      accessToken: `demo-token-${partnerId}`,
      refreshToken: `demo-refresh-${partnerId}`,
      partnerId,
      phone: params.phone,
      role: 'PARTNER_NANNY',
      mode: 'DEMO',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };

    return {
      session,
      isNewPartner: !existing,
      profile: existing ? deepClone(existing) : null,
    };
  }

  public async enterDemoSandbox(preset: DemoSandboxPreset) {
    this.assertDemoAllowed();
    await delay(220);

    const presetMap: Record<DemoSandboxPreset, PartnerProfile> = {
      verified: DEMO_VERIFIED_PARTNER,
      pending: DEMO_PENDING_PARTNER,
      info_required: DEMO_INFO_REQUIRED_PARTNER,
      unsubscribed: DEMO_UNSUBSCRIBED_PARTNER,
      incomplete: DEMO_INCOMPLETE_PARTNER,
    };

    const base = presetMap[preset];
    if (!this.profilesById.has(base.id)) {
      this.profilesById.set(base.id, deepClone(base));
    }
    const profile = deepClone(this.profilesById.get(base.id)!);
    const session: PartnerSession = {
      accessToken: `demo-token-${profile.id}`,
      refreshToken: `demo-refresh-${profile.id}`,
      partnerId: profile.id,
      phone: profile.phone,
      role: 'PARTNER_NANNY',
      mode: 'DEMO',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
    return { session, profile };
  }

  public hydrateProfile(profile: PartnerProfile) {
    this.profilesById.set(profile.id, deepClone(profile));
    if (!this.ledgerEntriesByPartner.has(profile.id)) {
      this.seedPartnerLedger(profile.id, false);
    }
  }

  public async approveCurrentDemoAccount(
    session: PartnerSession,
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(220);
    const current =
      this.profilesById.get(session.partnerId) ||
      deepClone({
        ...DEMO_INCOMPLETE_PARTNER,
        id: session.partnerId,
        phone: session.phone,
      });

    const approvedProfile: PartnerProfile = {
      ...current,
      isOnline: true,
      verification: {
        ...current.verification,
        overallState: 'APPROVED',
        statusHeadline: 'Security Verification Approved',
        statusMessage:
          'Your profile is verified. You can now receive matching customer booking requests.',
        identityProof: { ...current.verification.identityProof, status: 'VERIFIED' },
        addressProof: { ...current.verification.addressProof, status: 'VERIFIED' },
        employerReferences: {
          ...current.verification.employerReferences,
          status: 'VERIFIED',
        },
        backgroundConsent: {
          ...current.verification.backgroundConsent,
          status: 'VERIFIED',
          consentSubmitted: true,
        },
        fitnessVerification: {
          ...current.verification.fitnessVerification,
          status: 'VERIFIED',
          generalFitnessDeclared: true,
          immunizationReady: true,
        },
      },
      subscription: {
        ...current.subscription,
        status: 'ACTIVE',
      },
    };
    this.profilesById.set(session.partnerId, approvedProfile);
    if (!this.ledgerEntriesByPartner.has(session.partnerId)) {
      this.seedPartnerLedger(session.partnerId, false);
    }
    return deepClone(approvedProfile);
  }

  public async fetchWorkspace(
    session: PartnerSession,
  ): Promise<PartnerWorkspaceSnapshot> {
    this.assertDemoAllowed();
    await delay(240);

    const profile =
      this.profilesById.get(session.partnerId) ||
      deepClone({
        ...DEMO_INCOMPLETE_PARTNER,
        id: session.partnerId,
        phone: session.phone,
        fullName: 'Appuge Partner',
      });

    const eligible = isPartnerEligibleForEnquiries(profile);
    this.expireStaleRequests(Date.now());

    const visibleEnquiries = eligible
      ? this.enquiries.filter(enq => {
          if (
            !isChildcareBooking(enq) ||
            (enq.status === 'NEW' && !profile.isOnline)
          ) {
            return false;
          }
          const dispatches = this.dispatchesByRequestId.get(enq.id);
          if (!dispatches) {
            return true;
          }
          const mine = dispatches.find(d => d.nannyId === profile.id);
          return Boolean(
            mine &&
              (mine.dispatchStatus === 'NOTIFIED' ||
                mine.dispatchStatus === 'ACCEPTED'),
          );
        })
      : [];

    const presetIds = new Set([
      'nan-lakshmi',
      'nan-anita',
      'nan-meera',
      'nan-kavya',
      'nan-pooja',
    ]);
    const isPresetAccount = presetIds.has(profile.id);
    const partnerNotifs = isPresetAccount
      ? [...(this.notificationsByPartner.get(profile.id) || []), ...this.notifications]
      : [...(this.notificationsByPartner.get(profile.id) || [])];

    return {
      profile: deepClone(profile),
      enquiries: deepClone(visibleEnquiries),
      upcomingSessions:
        eligible && isPresetAccount
          ? deepClone(this.upcomingSessions.filter(isChildcareBooking))
          : [],
      managedBookings: eligible
        ? deepClone(this.managedBookingsByPartner.get(profile.id) || [])
        : [],
      incidents: isPresetAccount ? deepClone(this.incidents) : [],
      notifications: deepClone(partnerNotifs),
      payments: this.buildPaymentsSnapshot(session.partnerId),
    };
  }

  private buildPaymentsSnapshot(partnerId: string): PaymentsOverviewSnapshot {
    const earnings = this.bookingEarningsByPartner.get(partnerId) || [];
    const entries = this.ledgerEntriesByPartner.get(partnerId) || [];
    const payoutMethods = this.payoutMethodsByPartner.get(partnerId) || [];
    const withdrawals = this.withdrawalsByPartner.get(partnerId) || [];
    return {
      wallet: deriveWalletSummaryFromLedger(partnerId, entries, true),
      earnings: deepClone(earnings),
      transactions: deepClone(entries),
      payoutMethods: deepClone(payoutMethods),
      activeWithdrawal: withdrawals[0] ? deepClone(withdrawals[0]) : null,
      activeCommissionRule: deepClone(this.activeCommissionRule),
      commissionHistory: deepClone(this.commissionHistory),
    };
  }

  private buildProfileFromDraft(
    session: PartnerSession,
    draft: PartnerRegistrationDraft,
    submitted: boolean,
  ): PartnerProfile {
    return buildProfileFromDraft(
      session,
      draft,
      submitted,
      this.profilesById.get(session.partnerId),
    );
  }

  public async saveProfileDraft(
    session: PartnerSession,
    draft: PartnerRegistrationDraft,
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(200);
    const updated = this.buildProfileFromDraft(session, draft, false);
    this.profilesById.set(session.partnerId, updated);
    return deepClone(updated);
  }

  public async submitProfile(
    session: PartnerSession,
    draft: PartnerRegistrationDraft,
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(320);
    const updated = this.buildProfileFromDraft(session, draft, true);
    this.profilesById.set(session.partnerId, updated);
    return deepClone(updated);
  }

  private requireProfile(session: PartnerSession): PartnerProfile {
    const profile = this.profilesById.get(session.partnerId);
    if (!profile) {
      throw new PartnerApiError('UNAUTHORIZED', 'Partner profile not found.');
    }
    return deepClone(profile);
  }

  public async uploadProfilePhoto(
    _session: PartnerSession,
    asset: {
      uri: string;
      type?: string;
      fileName?: string;
      documentType?: 'PROFILE_PHOTO' | 'VERIFICATION_PHOTO' | 'IDENTITY_PROOF' | 'ADDRESS_PROOF' | 'FITNESS_DOCUMENT';
    },
  ): Promise<{ photoUrl: string }> {
    this.assertDemoAllowed();
    await delay(300);
    return { photoUrl: asset.uri };
  }

  public async patchNannyProfile(
    session: PartnerSession,
    payload: Record<string, unknown>,
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(300);
    const existing =
      this.profilesById.get(session.partnerId) ||
      buildFallbackPartnerProfile(session);
    const next = { ...deepClone(existing), ...payload } as PartnerProfile;
    this.profilesById.set(session.partnerId, next);
    return deepClone(next);
  }

  public async submitScreeningDocument(
    session: PartnerSession,
    kind: 'identity' | 'address',
    slot: ScreeningDocumentSlot,
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(350);
    const profile = this.requireProfile(session);

    const updatedSlot: ScreeningDocumentSlot = {
      ...slot,
      status: 'SUBMITTED',
      updatedAtLabel: 'Just now',
      reviewerNote: undefined,
    };

    if (kind === 'identity') {
      profile.verification.identityProof = updatedSlot;
    } else {
      profile.verification.addressProof = updatedSlot;
    }

    if (profile.verification.overallState === 'NOT_STARTED') {
      profile.verification.overallState = 'IN_PROGRESS';
      profile.verification.statusHeadline = 'Verification In Progress';
      profile.verification.statusMessage =
        'Complete all remaining checklist items and submit for Appuge Safety review.';
    } else if (
      profile.verification.overallState === 'ADDITIONAL_INFO_REQUIRED' &&
      profile.verification.actionRequiredItemKey === kind
    ) {
      profile.verification.overallState = 'UNDER_REVIEW';
      profile.verification.actionRequiredItemKey = undefined;
      profile.verification.actionRequiredReason = undefined;
      profile.verification.statusHeadline = 'Updated Document Under Review';
      profile.verification.statusMessage =
        'Thank you for re-uploading. Our verification team is reviewing your document.';
    }

    this.profilesById.set(session.partnerId, profile);
    return deepClone(profile);
  }

  public async saveEmployerReferences(
    session: PartnerSession,
    payload: { notApplicable: boolean; items: EmployerReference[] },
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(240);
    const profile = this.requireProfile(session);
    profile.verification.employerReferences = {
      notApplicable: payload.notApplicable,
      items: payload.notApplicable ? [] : payload.items,
      status: payload.notApplicable ? 'NOT_APPLICABLE' : 'SUBMITTED',
    };
    if (profile.verification.overallState === 'NOT_STARTED') {
      profile.verification.overallState = 'IN_PROGRESS';
      profile.verification.statusHeadline = 'Verification In Progress';
    }
    this.profilesById.set(session.partnerId, profile);
    return deepClone(profile);
  }

  public async submitBackgroundConsent(
    session: PartnerSession,
    consentSubmitted: boolean,
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(240);
    if (!consentSubmitted) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please confirm background screening consent to proceed.',
      );
    }
    const profile = this.requireProfile(session);
    const nextConsent: BackgroundConsentRecord = {
      status: 'SUBMITTED',
      consentSubmitted: true,
      consentSubmittedAt: 'Just now',
      // Important: Admin confirms completion, never frontend!
      backgroundCheckCompleted: false,
    };
    profile.verification.backgroundConsent = nextConsent;
    if (profile.verification.overallState === 'NOT_STARTED') {
      profile.verification.overallState = 'IN_PROGRESS';
      profile.verification.statusHeadline = 'Verification In Progress';
    }
    this.profilesById.set(session.partnerId, profile);
    return deepClone(profile);
  }

  public async submitFitnessVerification(
    session: PartnerSession,
    payload: {
      generalFitnessDeclared: boolean;
      immunizationReady: boolean;
      hasFitnessNote: boolean;
    },
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(240);
    if (!payload.generalFitnessDeclared || !payload.immunizationReady) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Confirm both general fitness and immunization readiness.',
      );
    }
    const profile = this.requireProfile(session);
    const nextFitness: FitnessVerificationRecord = {
      ...payload,
      status: 'SUBMITTED',
      updatedAtLabel: 'Just now',
    };
    profile.verification.fitnessVerification = nextFitness;
    if (profile.verification.overallState === 'NOT_STARTED') {
      profile.verification.overallState = 'IN_PROGRESS';
      profile.verification.statusHeadline = 'Verification In Progress';
    }
    this.profilesById.set(session.partnerId, profile);
    return deepClone(profile);
  }

  public async submitVerificationForReview(
    session: PartnerSession,
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(380);
    const profile = this.requireProfile(session);
    const v = profile.verification;

    if (
      !v.identityProof.hasFront ||
      !v.addressProof.hasFront ||
      (!v.employerReferences.notApplicable && v.employerReferences.items.length === 0) ||
      !v.backgroundConsent.consentSubmitted ||
      !v.fitnessVerification.generalFitnessDeclared
    ) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Complete all 5 checklist steps before submitting for review.',
      );
    }

    // Strict business rule: submission transitions to UNDER_REVIEW, NEVER APPROVED.
    v.overallState = 'UNDER_REVIEW';
    v.submittedAtLabel = 'Just now';
    v.statusHeadline = 'Verification Under Review';
    v.statusMessage =
      'Our Trust & Safety Operations team is reviewing your application. Super Admin confirms final approval.';
    if (v.identityProof.status !== 'VERIFIED') {
      v.identityProof.status = 'UNDER_REVIEW';
    }
    if (v.addressProof.status !== 'VERIFIED') {
      v.addressProof.status = 'UNDER_REVIEW';
    }
    if (v.fitnessVerification.status !== 'VERIFIED') {
      v.fitnessVerification.status = 'UNDER_REVIEW';
    }

    this.profilesById.set(session.partnerId, profile);
    return deepClone(profile);
  }

  public async setOnlineAvailability(
    session: PartnerSession,
    isOnline: boolean,
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(200);
    const profile = this.requireProfile(session);

    if (isOnline && !profile.profileSubmitted) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Complete and submit your profile before going online.',
      );
    }
    if (isOnline && profile.verification.overallState !== 'APPROVED') {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Complete security verification approval before going Online.',
      );
    }
    if (isOnline && profile.subscription.status !== 'ACTIVE') {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Activate your ₹29/month Partner Membership to go Online and receive enquiries.',
      );
    }
    if (
      isOnline &&
      (      profile.serviceAreas.length === 0 ||
      profile.preferredCare.length === 0 ||
      profile.workingHours.activeDays.length === 0)
    ) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please set your service areas, care preferences, and working days before going Available for Work.',
      );
    }

    profile.isOnline = isOnline;
    this.profilesById.set(session.partnerId, profile);
    return deepClone(profile);
  }

  public async updatePreferences(
    session: PartnerSession,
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
  ): Promise<PartnerProfile> {
    this.assertDemoAllowed();
    await delay(240);
    const profile = this.requireProfile(session);
    const updated: PartnerProfile = {
      ...profile,
      ...updates,
      workingHours: updates.workingHours || profile.workingHours,
      expectedRates: updates.expectedRates || profile.expectedRates,
    };
    this.profilesById.set(session.partnerId, updated);
    return deepClone(updated);
  }

  public async expressEnquiryInterest(
    session: PartnerSession,
    enquiryId: string,
    note?: string,
  ): Promise<CustomerEnquiry> {
    this.assertDemoAllowed();
    await delay(260);
    const profile = this.requireProfile(session);
    if (!isPartnerEligibleForEnquiries(profile)) {
      throw new PartnerApiError(
        'FORBIDDEN_ROLE',
        'Approved verification and an active ₹29 membership are required to express interest.',
      );
    }

    const idx = this.enquiries.findIndex(e => e.id === enquiryId);
    if (idx === -1) {
      throw new PartnerApiError('STALE_BOOKING_CONFLICT', 'Enquiry not found.');
    }

    const current = this.enquiries[idx];
    const updated: CustomerEnquiry = {
      ...current,
      version: current.version + 1,
      status: 'INTERESTED',
      partnerResponseNote: note?.trim() || 'Interested in assisting this family.',
      respondedAtLabel: 'Just now',
    };
    this.enquiries[idx] = updated;
    return deepClone(updated);
  }

  public async respondToEnquiry(
    session: PartnerSession,
    enquiryId: string,
    note: string,
  ): Promise<CustomerEnquiry> {
    this.assertDemoAllowed();
    await delay(280);
    const profile = this.requireProfile(session);
    if (!isPartnerEligibleForEnquiries(profile)) {
      throw new PartnerApiError(
        'FORBIDDEN_ROLE',
        'Approved verification and an active ₹29 membership are required to respond.',
      );
    }

    const idx = this.enquiries.findIndex(e => e.id === enquiryId);
    if (idx === -1) {
      throw new PartnerApiError('STALE_BOOKING_CONFLICT', 'Enquiry not found.');
    }

    const current = this.enquiries[idx];
    const updated: CustomerEnquiry = {
      ...current,
      version: current.version + 1,
      status: 'RESPONDED',
      partnerResponseNote: note.trim() || 'Available to assist as scheduled.',
      respondedAtLabel: 'Just now',
    };
    this.enquiries[idx] = updated;
    return deepClone(updated);
  }

  public async declineEnquiry(
    _session: PartnerSession,
    enquiryId: string,
    reason: string,
  ): Promise<CustomerEnquiry> {
    this.assertDemoAllowed();
    await delay(220);
    const idx = this.enquiries.findIndex(e => e.id === enquiryId);
    if (idx === -1) {
      throw new PartnerApiError('STALE_BOOKING_CONFLICT', 'Enquiry not found.');
    }

    const updated: CustomerEnquiry = {
      ...this.enquiries[idx],
      version: this.enquiries[idx].version + 1,
      status: 'CLOSED',
      closedReason: reason || 'Not interested',
    };
    this.enquiries[idx] = updated;
    return deepClone(updated);
  }

  public async initiateSubscriptionCheckout(
    session: PartnerSession,
    _method: PaymentMethodOption,
  ) {
    this.assertDemoAllowed();
    this.requireProfile(session);
    await delay(300);
    return {
      checkoutOrderId: `APG-ORD-${Date.now().toString().slice(-6)}`,
      amountInr: 29,
      providerName: 'Appuge Secure Checkout',
    };
  }

  public async verifySubscriptionPayment(
    session: PartnerSession,
    params: {
      checkoutOrderId: string;
      method: PaymentMethodOption;
      simulateFailure?: boolean;
    },
  ): Promise<{ profile: PartnerProfile; transaction: SubscriptionTransaction }> {
    this.assertDemoAllowed();
    await delay(650);
    const profile = this.requireProfile(session);
    const todayLabel = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    if (params.simulateFailure) {
      const failedTx: SubscriptionTransaction = {
        id: `subtx-${Date.now()}`,
        reference: params.checkoutOrderId,
        planName: 'Appuge Partner Membership',
        amountInr: 29,
        methodLabel: params.method,
        dateLabel: todayLabel,
        status: 'FAILED',
        failureReason: 'Payment verification could not complete with bank.',
      };
      profile.subscription.transactions = [
        failedTx,
        ...profile.subscription.transactions,
      ];
      this.profilesById.set(session.partnerId, profile);
      throw new PartnerApiError(
        'SERVER_ERROR',
        'Payment was not confirmed by the gateway. No amount debited; please retry.',
        { retryable: true },
      );
    }

    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + 1);
    const expiryLabel = expiryDate.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const paidTx: SubscriptionTransaction = {
      id: `subtx-${Date.now()}`,
      reference: params.checkoutOrderId,
      planName: 'Appuge Partner Membership',
      amountInr: 29,
      methodLabel: params.method,
      dateLabel: todayLabel,
      status: 'PAID',
    };

    profile.subscription = {
      ...profile.subscription,
      status: 'ACTIVE',
      startedAtLabel: todayLabel,
      expiresAtLabel: expiryLabel,
      nextRenewalLabel: expiryLabel,
      transactions: [paidTx, ...profile.subscription.transactions],
    };

    this.profilesById.set(session.partnerId, profile);
    return { profile: deepClone(profile), transaction: paidTx };
  }

  public async submitIncident(
    _session: PartnerSession,
    incident: Omit<NannyIncident, 'id' | 'reportedBy' | 'status' | 'timestamp'>,
  ): Promise<NannyIncident> {
    this.assertDemoAllowed();
    await delay(250);
    const created: NannyIncident = {
      ...incident,
      id: `inc-${Date.now()}`,
      reportedBy: 'Nanny',
      status: 'Open',
      timestamp: 'Just now',
    };
    this.incidents = [created, ...this.incidents];
    return deepClone(created);
  }

  public async fetchPaymentsOverview(
    session: PartnerSession,
  ): Promise<PaymentsOverviewSnapshot> {
    this.assertDemoAllowed();
    await delay(200);
    return this.buildPaymentsSnapshot(session.partnerId);
  }

  public async processCompletedBookingCredit(
    session: PartnerSession,
    params: {
      bookingId: string;
      bookingReference: string;
      bookingTitle: string;
      bookingDateLabel: string;
      eligibleBookingAmountPaise: number;
      deductionsPaise?: number;
      deductionsReason?: string;
      idempotencyKey: string;
    },
  ): Promise<PaymentsOverviewSnapshot> {
    this.assertDemoAllowed();
    await delay(220);

    // Idempotent guard: prevent duplicate credit for the same event or booking
    const existingEarnings =
      this.bookingEarningsByPartner.get(session.partnerId) || [];
    if (
      this.processedCreditKeys.has(params.idempotencyKey) ||
      existingEarnings.some(e => e.bookingId === params.bookingId)
    ) {
      return this.buildPaymentsSnapshot(session.partnerId);
    }

    const rule = this.activeCommissionRule;
    const calc = calculateNetEarningsPaise(
      params.eligibleBookingAmountPaise,
      rule.commissionPercent,
      params.deductionsPaise || 0,
    );
    const nowIso = new Date().toISOString();

    const snapshot = {
      bookingId: params.bookingId,
      bookingReference: params.bookingReference,
      nannyId: session.partnerId,
      eligibleBookingAmountPaise: params.eligibleBookingAmountPaise,
      commissionRuleId: rule.id,
      appliedCommissionPercent: rule.commissionPercent,
      commissionAmountPaise: calc.commissionAmountPaise,
      deductionsPaise: calc.deductionsPaise,
      deductionsReason: params.deductionsReason,
      netNannyEarningsPaise: calc.netNannyEarningsPaise,
      calculatedAtIso: nowIso,
    };

    const earningRecord: BookingEarningRecord = {
      id: `earn-${params.bookingId}`,
      recordKind: 'CHILDCARE_BOOKING',
      bookingId: params.bookingId,
      bookingReference: params.bookingReference,
      bookingTitle: params.bookingTitle,
      bookingDateLabel: params.bookingDateLabel,
      completedAtLabel: 'Just now',
      customerPaymentStatus: 'PAID',
      walletCreditStatus: 'PENDING',
      settlementEligibilityNote:
        'Completing settlement verification window before moving to Available.',
      snapshot,
    };

    const ledgerEntry: WalletLedgerEntry = {
      id: `led-${params.bookingId}`,
      transactionId: `TXN-APG-${Math.floor(9100 + Math.random() * 890)}`,
      idempotencyKey: params.idempotencyKey,
      nannyId: session.partnerId,
      bookingId: params.bookingId,
      bookingReference: params.bookingReference,
      type: 'BOOKING_CREDIT',
      bucket: 'PENDING',
      direction: 'CREDIT',
      amountPaise: calc.netNannyEarningsPaise,
      title: params.bookingTitle,
      subtitle: `${params.bookingReference} · ${rule.commissionPercent}% platform fee applied`,
      dateLabel: params.bookingDateLabel,
      createdAtIso: nowIso,
      status: 'PENDING',
      commissionSnapshot: snapshot,
      note: earningRecord.settlementEligibilityNote,
    };

    this.processedCreditKeys.add(params.idempotencyKey);
    this.bookingEarningsByPartner.set(session.partnerId, [
      earningRecord,
      ...existingEarnings,
    ]);
    const existingLedger =
      this.ledgerEntriesByPartner.get(session.partnerId) || [];
    this.ledgerEntriesByPartner.set(session.partnerId, [
      ledgerEntry,
      ...existingLedger,
    ]);

    return this.buildPaymentsSnapshot(session.partnerId);
  }

  public async settlePendingBookingEarning(
    session: PartnerSession,
    bookingId: string,
  ): Promise<PaymentsOverviewSnapshot> {
    this.assertDemoAllowed();
    await delay(200);

    const existingEarnings =
      this.bookingEarningsByPartner.get(session.partnerId) || [];
    const existingLedger =
      this.ledgerEntriesByPartner.get(session.partnerId) || [];

    const updatedEarnings = existingEarnings.map(item =>
      item.bookingId === bookingId && item.walletCreditStatus === 'PENDING'
        ? {
            ...item,
            walletCreditStatus: 'AVAILABLE' as const,
            settlementEligibilityNote:
              'Settlement verified and moved to Available Balance.',
          }
        : item,
    );

    const updatedLedger = existingLedger.map(entry =>
      entry.bookingId === bookingId && entry.bucket === 'PENDING'
        ? {
            ...entry,
            bucket: 'AVAILABLE' as const,
            status: 'AVAILABLE' as const,
            note: 'Settlement verified and moved to Available Balance.',
          }
        : entry,
    );

    this.bookingEarningsByPartner.set(session.partnerId, updatedEarnings);
    this.ledgerEntriesByPartner.set(session.partnerId, updatedLedger);

    return this.buildPaymentsSnapshot(session.partnerId);
  }

  public async updateAdminCommissionRule(
    _session: PartnerSession,
    params: {
      newPercent: number;
      effectiveFromIso: string;
      reason: string;
      adminAuthToken: string;
    },
  ) {
    this.assertDemoAllowed();
    await delay(220);

    if (!params.adminAuthToken || !params.adminAuthToken.startsWith('admin-')) {
      throw new PartnerApiError(
        'FORBIDDEN_ROLE',
        'Only authorised Appuge Admin users can modify platform commission rules.',
      );
    }

    if (
      !Number.isFinite(params.newPercent) ||
      params.newPercent < 0 ||
      params.newPercent > 40
    ) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Commission percentage must be between 0% and 40%.',
      );
    }

    if (params.reason.trim().length < 4) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Provide a clear reason for changing the commission rate.',
      );
    }

    const prevPercent = this.activeCommissionRule.commissionPercent;
    const nowIso = new Date().toISOString();
    const effectiveDateLabel = new Date(params.effectiveFromIso).toLocaleDateString(
      'en-IN',
      { day: '2-digit', month: 'short', year: 'numeric' },
    );

    const nextRuleId = `comm-rule-v${this.commissionHistory.length + 1}`;
    const nextRule: CommissionRule = {
      id: nextRuleId,
      commissionPercent: params.newPercent,
      effectiveFromIso: params.effectiveFromIso,
      effectiveDateLabel,
      reason: params.reason.trim(),
      updatedByAdminId: 'admin-ops-01',
      updatedAtIso: nowIso,
      isActive: true,
    };

    const auditEntry: CommissionRuleAuditItem = {
      id: `audit-comm-${this.commissionHistory.length + 1}`,
      ruleId: nextRuleId,
      previousPercent: prevPercent,
      newPercent: params.newPercent,
      effectiveFromIso: params.effectiveFromIso,
      effectiveDateLabel,
      reason: params.reason.trim(),
      changedByAdminId: 'admin-ops-01',
      changedAtIso: nowIso,
    };

    this.activeCommissionRule = nextRule;
    this.commissionHistory = [auditEntry, ...this.commissionHistory];

    // Crucial invariant: Existing historical BookingCommissionSnapshots are untouched.
    return {
      activeRule: deepClone(nextRule),
      history: deepClone(this.commissionHistory),
    };
  }

  public async addBankPayoutMethod(
    session: PartnerSession,
    params: {
      accountHolderName: string;
      accountNumber: string;
      confirmAccountNumber: string;
      ifscCode: string;
    },
  ): Promise<PaymentsOverviewSnapshot> {
    this.assertDemoAllowed();
    await delay(260);

    const holder = params.accountHolderName.trim();
    const acct = params.accountNumber.replace(/\s+/g, '');
    const confirmAcct = params.confirmAccountNumber.replace(/\s+/g, '');
    const ifsc = params.ifscCode.trim().toUpperCase();

    if (holder.length < 2) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please enter the account holder name as shown on your bank passbook.',
      );
    }
    if (!/^\d{9,18}$/.test(acct)) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please enter a valid 9 to 18 digit bank account number.',
      );
    }
    if (acct !== confirmAcct) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Both account numbers do not match. Please check and try again.',
      );
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please enter a valid 11-character IFSC code (for example, HDFC0001234).',
      );
    }

    const last4 = acct.slice(-4);
    const existing = this.payoutMethodsByPartner.get(session.partnerId) || [];
    const created: SavedPayoutMethod = {
      id: `pm-bank-${Date.now()}`,
      kind: 'BANK_ACCOUNT',
      label: 'Bank Account',
      maskedDetail: `•••• ${last4} · ${ifsc}`,
      accountHolderName: holder,
      ifscCode: ifsc,
      isVerified: true,
      isDefault: existing.length === 0,
      addedAtIso: new Date().toISOString(),
    };

    this.payoutMethodsByPartner.set(session.partnerId, [created, ...existing]);
    return this.buildPaymentsSnapshot(session.partnerId);
  }

  public async addUpiPayoutMethod(
    session: PartnerSession,
    params: { upiId: string },
  ): Promise<PaymentsOverviewSnapshot> {
    this.assertDemoAllowed();
    await delay(240);

    const raw = params.upiId.trim().toLowerCase();
    if (!/^[a-z0-9.\-_]{2,}@[a-z]{2,}$/i.test(raw)) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please enter a valid UPI ID (for example, lakshmi@okaxis).',
      );
    }

    const [handle, domain] = raw.split('@');
    const maskedHandle =
      handle.length <= 2 ? `${handle[0] || '*'}***` : `${handle.slice(0, 2)}***`;
    const existing = this.payoutMethodsByPartner.get(session.partnerId) || [];
    const created: SavedPayoutMethod = {
      id: `pm-upi-${Date.now()}`,
      kind: 'UPI',
      label: 'UPI ID',
      maskedDetail: `${maskedHandle}@${domain}`,
      isVerified: true,
      isDefault: existing.length === 0,
      addedAtIso: new Date().toISOString(),
    };

    this.payoutMethodsByPartner.set(session.partnerId, [created, ...existing]);
    return this.buildPaymentsSnapshot(session.partnerId);
  }

  public async requestWithdrawal(
    session: PartnerSession,
    params: {
      payoutMethodId: string;
      amountPaise: number;
      idempotencyKey: string;
    },
  ): Promise<PaymentsOverviewSnapshot> {
    this.assertDemoAllowed();
    await delay(280);

    if (this.processedWithdrawalKeys.has(params.idempotencyKey)) {
      return this.buildPaymentsSnapshot(session.partnerId);
    }

    const existingEntries =
      this.ledgerEntriesByPartner.get(session.partnerId) || [];
    const wallet = deriveWalletSummaryFromLedger(
      session.partnerId,
      existingEntries,
      true,
    );

    if (!Number.isInteger(params.amountPaise) || params.amountPaise <= 0) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please enter an amount greater than ₹0.',
      );
    }
    if (params.amountPaise > wallet.availableBalancePaise) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'You cannot withdraw more than your available balance.',
      );
    }

    const methods = this.payoutMethodsByPartner.get(session.partnerId) || [];
    const method = methods.find(m => m.id === params.payoutMethodId);
    if (!method || !method.isVerified) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please select a verified bank account or UPI ID.',
      );
    }

    const nowIso = new Date().toISOString();
    const withdrawalId = `wd-${Date.now()}`;
    const withdrawal: WithdrawalRequestRecord = {
      id: withdrawalId,
      idempotencyKey: params.idempotencyKey,
      nannyId: session.partnerId,
      payoutMethodId: method.id,
      destinationLabel: method.label,
      destinationMasked: method.maskedDetail,
      requestedAmountPaise: params.amountPaise,
      chargesPaise: 0,
      finalAmountPaise: params.amountPaise,
      status: 'PROCESSING',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    const ledgerEntry: WalletLedgerEntry = {
      id: `led-${withdrawalId}`,
      transactionId: `WD-${Math.floor(1000 + Math.random() * 8999)}`,
      idempotencyKey: params.idempotencyKey,
      nannyId: session.partnerId,
      type: 'WITHDRAWAL',
      bucket: 'WITHDRAWAL_PROCESSING',
      direction: 'DEBIT',
      amountPaise: params.amountPaise,
      title: `Transfer to ${method.label}`,
      subtitle: `${method.maskedDetail}`,
      dateLabel: 'Today',
      createdAtIso: nowIso,
      status: 'PROCESSING',
      note: 'Your money is on its way to your selected account.',
    };

    this.processedWithdrawalKeys.add(params.idempotencyKey);
    const existingWithdrawals =
      this.withdrawalsByPartner.get(session.partnerId) || [];
    this.withdrawalsByPartner.set(session.partnerId, [
      withdrawal,
      ...existingWithdrawals,
    ]);
    this.ledgerEntriesByPartner.set(session.partnerId, [
      ledgerEntry,
      ...existingEntries,
    ]);

    return this.buildPaymentsSnapshot(session.partnerId);
  }

  public async confirmWithdrawalOutcome(
    session: PartnerSession,
    params: {
      withdrawalId: string;
      simulateFailure?: boolean;
      failureReason?: string;
    },
  ): Promise<PaymentsOverviewSnapshot> {
    this.assertDemoAllowed();
    await delay(260);

    const withdrawals = this.withdrawalsByPartner.get(session.partnerId) || [];
    const target = withdrawals.find(w => w.id === params.withdrawalId);
    if (!target) {
      throw new PartnerApiError(
        'STALE_BOOKING_CONFLICT',
        'We could not find this transfer request.',
      );
    }

    const nowIso = new Date().toISOString();
    const updatedWithdrawals = withdrawals.map(w =>
      w.id === params.withdrawalId
        ? {
            ...w,
            status: (params.simulateFailure
              ? 'FAILED'
              : 'TRANSFERRED') as WithdrawalRequestRecord['status'],
            failureReason: params.simulateFailure
              ? params.failureReason ||
                'Your bank could not accept this transfer right now. The money has been returned to your Appuge Wallet.'
              : undefined,
            updatedAtIso: nowIso,
          }
        : w,
    );

    const existingEntries =
      this.ledgerEntriesByPartner.get(session.partnerId) || [];
    const updatedEntries = existingEntries.map(entry => {
      if (entry.idempotencyKey !== target.idempotencyKey) {
        return entry;
      }
      if (params.simulateFailure) {
        return {
          ...entry,
          status: 'FAILED' as const,
          note:
            params.failureReason ||
            'Transfer could not be completed. Your money was safely returned to your wallet.',
        };
      }
      return {
        ...entry,
        bucket: 'WITHDRAWN' as const,
        status: 'COMPLETED' as const,
        note: `Money transferred successfully to ${target.destinationMasked}.`,
      };
    });

    this.withdrawalsByPartner.set(session.partnerId, updatedWithdrawals);
    this.ledgerEntriesByPartner.set(session.partnerId, updatedEntries);

    return this.buildPaymentsSnapshot(session.partnerId);
  }

  public async acceptBookingRequest(
    session: PartnerSession,
    params: { enquiryId: string; idempotencyKey: string },
  ): Promise<{ enquiry: CustomerEnquiry; booking: ManagedBooking }> {
    this.assertDemoAllowed();
    await delay(260);

    const profile = this.requireProfile(session);
    if (!isPartnerEligibleForEnquiries(profile)) {
      throw new PartnerApiError(
        'FORBIDDEN_ROLE',
        'Approved verification and active membership are required to accept requests.',
      );
    }
    if (!profile.isOnline) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Turn on Available for Work before accepting a booking request.',
      );
    }

    const idx = this.enquiries.findIndex(e => e.id === params.enquiryId);
    if (idx === -1) {
      throw new PartnerApiError(
        'STALE_BOOKING_CONFLICT',
        'This request is no longer available.',
      );
    }

    const current = this.enquiries[idx];
    if (
      current.expiresAtIso &&
      Date.now() > Date.parse(current.expiresAtIso)
    ) {
      this.expireStaleRequests(Date.now());
      throw new PartnerApiError(
        'STALE_BOOKING_CONFLICT',
        'This request has expired and is no longer available.',
      );
    }

    // Atomic critical section: check-and-claim synchronously (no `await` between check & write)
    if (
      current.status !== 'NEW' ||
      this.acceptedEnquiryIds.has(params.enquiryId) ||
      this.assignedNannyByRequestId.has(params.enquiryId) ||
      this.expiredRequestIds.has(params.enquiryId)
    ) {
      throw new PartnerApiError(
        'STALE_BOOKING_CONFLICT',
        'This request is no longer available.',
      );
    }

    const dispatches = this.dispatchesByRequestId.get(params.enquiryId);
    if (dispatches) {
      const myDispatch = dispatches.find(d => d.nannyId === session.partnerId);
      if (!myDispatch || myDispatch.dispatchStatus !== 'NOTIFIED') {
        throw new PartnerApiError(
          'STALE_BOOKING_CONFLICT',
          'This request is no longer available.',
        );
      }
    }

    // Revalidate location, skills & schedule conflict synchronously before locking
    const existingBookings =
      this.managedBookingsByPartner.get(session.partnerId) || [];
    const hasConflict = existingBookings.some(
      b =>
        (b.status === 'UPCOMING' || b.status === 'ONGOING') &&
        b.dateLabel === current.dateText &&
        b.timeLabel === current.timeText,
    );
    if (hasConflict) {
      throw new PartnerApiError(
        'STALE_BOOKING_CONFLICT',
        'You already have a confirmed booking at this date and time.',
      );
    }

    // Claim booking atomically
    this.acceptedEnquiryIds.add(params.enquiryId);
    this.assignedNannyByRequestId.set(params.enquiryId, session.partnerId);

    const updatedEnquiry: CustomerEnquiry = {
      ...current,
      version: current.version + 1,
      status: 'RESPONDED',
      addressAuthorized: true,
      familyFirstNames: current.familyFirstNames || 'Priya & Arjun',
      exactAddress:
        current.exactAddress ||
        `Verified home in ${current.approximateLocality}`,
      customerPhoneMasked: '+91 98450 ••••2',
      partnerResponseNote: 'Accepted request.',
      respondedAtLabel: 'Just now',
    } as CustomerEnquiry & { customerPhoneMasked?: string };

    const bookingRef = `APG-CARE-${Math.floor(8850 + Math.random() * 140)}`;
    const newBooking: ManagedBooking = {
      id: `mbk-${Date.now()}`,
      recordKind: 'CHILDCARE_BOOKING',
      bookingReference: bookingRef,
      enquiryId: current.id,
      status: 'UPCOMING',
      serviceType: current.careCategory,
      childAgeGroup: current.childAgeGroup,
      dateLabel: current.dateText,
      timeLabel: current.timeText,
      durationLabel: current.durationLabel,
      serviceArea: current.approximateLocality,
      exactAddress: updatedEnquiry.exactAddress,
      customerFirstName: 'Priya',
      customerPhoneMasked: '+91 98450 ••••2',
      callAuthorized: true,
      careRequirements: current.requirementTags,
      customerInstructions: current.notes || current.shortSummary,
      proposedEarningsPaise: current.proposedEarningsPaise ?? 180000,
      attendance: { completionOtpRequired: false },
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'SYSTEM',
          text: 'Booking confirmed. You can now message the family here.',
          timestampLabel: 'Just now',
        },
      ],
    };

    this.acceptedEnquiryIds.add(params.enquiryId);
    this.enquiries[idx] = updatedEnquiry;
    this.managedBookingsByPartner.set(session.partnerId, [
      newBooking,
      ...existingBookings,
    ]);

    // Invalidate request for all other notified nannies and notify both parties
    const nowIso = new Date().toISOString();
    if (dispatches) {
      const updatedDispatches = dispatches.map(d => {
        if (d.nannyId === session.partnerId) {
          return {
            ...d,
            dispatchStatus: 'ACCEPTED' as const,
            respondedAtIso: nowIso,
          };
        }
        if (d.dispatchStatus === 'NOTIFIED') {
          this.pushPartnerNotification(d.nannyId, {
            id: `notif-inv-${params.enquiryId}-${d.nannyId}`,
            title: 'Booking no longer available',
            body: `${current.careCategory} in ${current.approximateLocality} was assigned to another nanny.`,
            category: 'ENQUIRY',
            targetScreen: 'REQUESTS' as never,
            createdAt: nowIso,
            isRead: false,
          });
          return {
            ...d,
            dispatchStatus: 'INVALIDATED' as const,
            respondedAtIso: nowIso,
          };
        }
        return d;
      });
      this.dispatchesByRequestId.set(params.enquiryId, updatedDispatches);
    }

    this.pushCustomerNotification(
      params.enquiryId,
      `Nanny ${profile.fullName} accepted your booking (${bookingRef}).`,
    );

    return {
      enquiry: deepClone(updatedEnquiry),
      booking: deepClone(newBooking),
    };
  }

  public async rejectBookingRequest(
    session: PartnerSession,
    params: { enquiryId: string; reason?: string },
  ): Promise<CustomerEnquiry> {
    this.assertDemoAllowed();
    await delay(200);
    const idx = this.enquiries.findIndex(e => e.id === params.enquiryId);
    if (idx === -1) {
      throw new PartnerApiError(
        'STALE_BOOKING_CONFLICT',
        'This request is no longer available.',
      );
    }

    const dispatches = this.dispatchesByRequestId.get(params.enquiryId);
    if (dispatches) {
      const updatedDispatches = dispatches.map(d =>
        d.nannyId === session.partnerId
          ? {
              ...d,
              dispatchStatus: 'REJECTED' as const,
              respondedAtIso: new Date().toISOString(),
              rejectReason: params.reason?.trim(),
            }
          : d,
      );
      this.dispatchesByRequestId.set(params.enquiryId, updatedDispatches);
      // Do not close the request globally if other nannies still hold NOTIFIED dispatches
      return deepClone({
        ...this.enquiries[idx],
        status: 'CLOSED',
        closedReason: params.reason?.trim() || 'Declined by nanny partner',
      });
    }

    const updated: CustomerEnquiry = {
      ...this.enquiries[idx],
      version: this.enquiries[idx].version + 1,
      status: 'CLOSED',
      closedReason: params.reason?.trim() || 'Declined by nanny partner',
    };
    this.enquiries[idx] = updated;
    return deepClone(updated);
  }

  public async startBookingWork(
    session: PartnerSession,
    bookingId: string,
  ): Promise<ManagedBooking> {
    this.assertDemoAllowed();
    await delay(220);
    const list = this.managedBookingsByPartner.get(session.partnerId) || [];
    const target = list.find(b => b.id === bookingId);
    if (!target || target.status !== 'UPCOMING') {
      throw new PartnerApiError(
        'STALE_BOOKING_CONFLICT',
        'This booking cannot be started right now.',
      );
    }
    const nowIso = new Date().toISOString();
    const updated: ManagedBooking = {
      ...target,
      status: 'ONGOING',
      attendance: {
        ...target.attendance,
        checkedInAtIso: nowIso,
        startedAtIso: nowIso,
      },
      messages: [
        ...target.messages,
        {
          id: `msg-${Date.now()}`,
          sender: 'SYSTEM',
          text: 'Work started & attendance checked in.',
          timestampLabel: 'Just now',
        },
      ],
    };
    this.managedBookingsByPartner.set(
      session.partnerId,
      list.map(b => (b.id === bookingId ? updated : b)),
    );
    return deepClone(updated);
  }

  public async completeBookingWork(
    session: PartnerSession,
    params: { bookingId: string; otpCode?: string },
  ): Promise<{ booking: ManagedBooking; payments: PaymentsOverviewSnapshot }> {
    this.assertDemoAllowed();
    await delay(260);
    const list = this.managedBookingsByPartner.get(session.partnerId) || [];
    const target = list.find(b => b.id === params.bookingId);
    if (!target || target.status !== 'ONGOING') {
      throw new PartnerApiError(
        'STALE_BOOKING_CONFLICT',
        'Only an ongoing booking can be marked completed.',
      );
    }
    if (
      target.attendance.completionOtpRequired &&
      params.otpCode?.trim() !== '1234'
    ) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please enter the 4-digit completion code from the family.',
      );
    }

    const grossPaise = target.proposedEarningsPaise || 180000;
    const updatedPayments = await this.processCompletedBookingCredit(session, {
      bookingId: target.id,
      bookingReference: target.bookingReference,
      bookingTitle: target.serviceType,
      bookingDateLabel: target.dateLabel,
      eligibleBookingAmountPaise: grossPaise,
      idempotencyKey: `idem-${target.id}`,
    });

    const earning = updatedPayments.earnings.find(
      e => e.bookingId === target.id,
    );
    const nowIso = new Date().toISOString();
    const updatedBooking: ManagedBooking = {
      ...target,
      status: 'COMPLETED',
      finalEarningsPaise: earning?.snapshot.netNannyEarningsPaise ?? grossPaise,
      commissionPercent: earning?.snapshot.appliedCommissionPercent,
      commissionAmountPaise: earning?.snapshot.commissionAmountPaise,
      walletCreditStatus: earning?.walletCreditStatus ?? 'PENDING',
      attendance: {
        ...target.attendance,
        completedAtIso: nowIso,
        completionOtpVerified: Boolean(target.attendance.completionOtpRequired),
      },
      messages: [
        ...target.messages,
        {
          id: `msg-${Date.now()}`,
          sender: 'SYSTEM',
          text: 'Booking completed. Earnings added to your wallet.',
          timestampLabel: 'Just now',
        },
      ],
    };

    this.managedBookingsByPartner.set(
      session.partnerId,
      list.map(b => (b.id === params.bookingId ? updatedBooking : b)),
    );

    return {
      booking: deepClone(updatedBooking),
      payments: updatedPayments,
    };
  }

  public async sendBookingMessage(
    session: PartnerSession,
    params: { bookingId: string; text: string },
  ): Promise<ManagedBooking> {
    this.assertDemoAllowed();
    await delay(180);
    const trimmed = params.text.trim();
    if (!trimmed) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please type a message before sending.',
      );
    }
    const list = this.managedBookingsByPartner.get(session.partnerId) || [];
    const target = list.find(b => b.id === params.bookingId);
    if (!target || (target.status !== 'UPCOMING' && target.status !== 'ONGOING')) {
      throw new PartnerApiError(
        'FORBIDDEN_ROLE',
        'Messaging is only available for confirmed upcoming or ongoing bookings.',
      );
    }
    const updated: ManagedBooking = {
      ...target,
      messages: [
        ...target.messages,
        {
          id: `msg-${Date.now()}`,
          sender: 'NANNY',
          text: trimmed,
          timestampLabel: 'Just now',
        },
      ],
    };
    this.managedBookingsByPartner.set(
      session.partnerId,
      list.map(b => (b.id === params.bookingId ? updated : b)),
    );
    return deepClone(updated);
  }

  private pushPartnerNotification(
    partnerId: string,
    notif: PartnerNotification,
  ) {
    const existing = this.notificationsByPartner.get(partnerId) || [];
    this.notificationsByPartner.set(partnerId, [notif, ...existing]);
  }

  private pushCustomerNotification(requestId: string, message: string) {
    const existing = this.customerNotificationsByRequestId.get(requestId) || [];
    this.customerNotificationsByRequestId.set(requestId, [
      ...existing,
      message,
    ]);
  }

  public registerDemoPartnerProfile(
    profile: PartnerProfile,
    bookings: ManagedBooking[] = [],
  ): PartnerSession {
    this.profilesById.set(profile.id, deepClone(profile));
    if (!this.managedBookingsByPartner.has(profile.id)) {
      this.managedBookingsByPartner.set(profile.id, deepClone(bookings));
    }
    return {
      accessToken: `demo-token-${profile.id}`,
      refreshToken: `demo-refresh-${profile.id}`,
      partnerId: profile.id,
      phone: profile.phone,
      role: 'PARTNER_NANNY',
      mode: 'DEMO',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
  }

  public isNannyEligibleForRequest(
    profile: PartnerProfile,
    req: BroadcastCustomerRequestInput,
    bookings: ManagedBooking[],
  ): boolean {
    // 1. Approved & verified profile + active account + eligible subscription
    if (!isPartnerEligibleForEnquiries(profile)) {
      return false;
    }
    // 2. Available schedule / online status
    if (!profile.isOnline || profile.workingHours.activeDays.length === 0) {
      return false;
    }
    // 3. Matching service location
    const reqArea = req.serviceArea.trim().toLowerCase();
    const areaMatch = profile.serviceAreas.some(area => {
      const a = area.trim().toLowerCase();
      return reqArea.includes(a) || a.includes(reqArea);
    });
    if (!areaMatch) {
      return false;
    }
    // 4. Matching care type & required skills
    const careMatch =
      req.preferredCareTags.length === 0 ||
      req.preferredCareTags.some(tag => profile.preferredCare.includes(tag));
    if (!careMatch) {
      return false;
    }
    const skillMatch =
      req.requiredSkills.length === 0 ||
      req.requiredSkills.some(skill =>
        profile.skills.some(
          ps => ps.toLowerCase() === skill.toLowerCase(),
        ),
      );
    if (!skillMatch) {
      return false;
    }
    // 5. Matching language preferences, where applicable
    if (req.preferredLanguage && req.preferredLanguage.trim().length > 0) {
      const prefLangLower = req.preferredLanguage.toLowerCase();
      const langMatch = profile.languages.some(l =>
        prefLangLower.includes(l.trim().toLowerCase()),
      );
      if (!langMatch) {
        return false;
      }
    }
    // 6. No conflicting confirmed booking
    const hasConflict = bookings.some(
      b =>
        (b.status === 'UPCOMING' || b.status === 'ONGOING') &&
        b.dateLabel === req.dateText &&
        b.timeLabel === req.timeText,
    );
    if (hasConflict) {
      return false;
    }
    return true;
  }

  /**
   * Simultaneous broadcast: notifies ALL eligible nannies in the service area at once.
   */
  public distributeCustomerBookingRequest(
    input: BroadcastCustomerRequestInput,
  ): BroadcastDispatchResult {
    const nowIso = new Date().toISOString();
    const requestItem: CustomerEnquiry = {
      id: input.requestId,
      recordKind: 'CHILDCARE_BOOKING',
      enquiryNumber: input.enquiryNumber,
      version: 1,
      careCategory: input.careCategory,
      preferredCareTags: input.preferredCareTags,
      childAgeGroup: input.childAgeGroup,
      dateText: input.dateText,
      timeText: input.timeText,
      durationLabel: input.durationLabel,
      approximateLocality: input.serviceArea,
      distanceKm: input.distanceKm ?? 1.8,
      requirementTags: input.requiredSkills,
      shortSummary: input.shortSummary,
      customerPreferences: input.customerPreferences,
      verifiedFamily: true,
      status: 'NEW',
      addressAuthorized: false,
      createdAt: 'Just now',
      expiresAtLabel: 'Closes soon',
      expiresAtIso: input.expiresAtIso,
      preferredLanguage: input.preferredLanguage,
      proposedEarningsPaise: input.proposedEarningsPaise,
    };

    if (!this.enquiries.some(e => e.id === input.requestId)) {
      this.enquiries = [requestItem, ...this.enquiries];
    }

    const eligibleNannyIds: string[] = [];
    const dispatches: RequestDispatchRecord[] =
      this.dispatchesByRequestId.get(input.requestId) || [];
    let notifiedCount = 0;

    for (const profile of this.profilesById.values()) {
      const bookings = this.managedBookingsByPartner.get(profile.id) || [];
      if (!this.isNannyEligibleForRequest(profile, input, bookings)) {
        continue;
      }
      eligibleNannyIds.push(profile.id);
      const dedupeKey = `${input.requestId}:${profile.id}`;
      if (this.sentNotificationKeys.has(dedupeKey)) {
        continue;
      }
      this.sentNotificationKeys.add(dedupeKey);
      dispatches.push({
        requestId: input.requestId,
        nannyId: profile.id,
        notificationKey: dedupeKey,
        dispatchStatus: 'NOTIFIED',
        notifiedAtIso: nowIso,
      });
      this.pushPartnerNotification(profile.id, {
        id: `notif-${dedupeKey}`,
        title: `New Booking Request · ${input.careCategory}`,
        body: `${input.serviceArea} · ${input.dateText} · ${input.timeText}`,
        category: 'ENQUIRY',
        relatedEnquiryId: input.requestId,
        targetScreen: 'ENQUIRIES',
        createdAt: nowIso,
        isRead: false,
      });
      notifiedCount += 1;
    }

    this.dispatchesByRequestId.set(input.requestId, dispatches);

    return {
      requestId: input.requestId,
      eligibleNannyIds,
      notifiedCount,
      customerNotified: false,
    };
  }

  public expireStaleRequests(nowMs: number = Date.now()): string[] {
    const expiredNow: string[] = [];
    const nowIso = new Date(nowMs).toISOString();

    this.enquiries = this.enquiries.map(enq => {
      if (
        enq.status === 'NEW' &&
        enq.expiresAtIso &&
        nowMs > Date.parse(enq.expiresAtIso) &&
        !this.assignedNannyByRequestId.has(enq.id)
      ) {
        this.expiredRequestIds.add(enq.id);
        expiredNow.push(enq.id);
        const dispatches = this.dispatchesByRequestId.get(enq.id);
        if (dispatches) {
          this.dispatchesByRequestId.set(
            enq.id,
            dispatches.map(d =>
              d.dispatchStatus === 'NOTIFIED'
                ? {
                    ...d,
                    dispatchStatus: 'EXPIRED' as const,
                    respondedAtIso: nowIso,
                  }
                : d,
            ),
          );
        }
        this.pushCustomerNotification(
          enq.id,
          `Your booking request (${enq.enquiryNumber}) expired without an assigned nanny.`,
        );
        return {
          ...enq,
          status: 'CLOSED' as const,
          closedReason: 'Request expired before acceptance',
        };
      }
      return enq;
    });

    return expiredNow;
  }

  public getDispatchesForRequest(requestId: string): RequestDispatchRecord[] {
    return deepClone(this.dispatchesByRequestId.get(requestId) || []);
  }

  public getCustomerNotifications(requestId: string): string[] {
    return deepClone(this.customerNotificationsByRequestId.get(requestId) || []);
  }

  /** Demo helper to simulate receiving a new live matching enquiry */
  public injectSimulatedEnquiry(): CustomerEnquiry {
    const num = Math.floor(4900 + Math.random() * 90);
    const item: CustomerEnquiry = {
      id: `enq-${Date.now()}`,
      recordKind: 'CHILDCARE_BOOKING',
      enquiryNumber: `ENQ-${num}`,
      version: 1,
      careCategory: 'Newborn Morning Support',
      additionalServices: [
        {
          type: 'COOKING_ASSISTANCE',
          label: 'Cooking Assistance',
          tasks: ['Basic family meal prep', 'Baby puree'],
          chargePaise: 25000,
          nannyEarningsPaise: 20000,
        },
        {
          type: 'LIGHT_HOUSEKEEPING',
          label: 'Light Housekeeping',
          tasks: ['Tidying play area', 'Washing baby bottles'],
          chargePaise: 15000,
          nannyEarningsPaise: 12000,
        },
      ],
      preferredCareTags: ['Newborn', 'Daytime'],
      childAgeGroup: 'Newborn (0 - 3 months)',
      dateText: 'Starts Tomorrow',
      timeText: '08:30 AM – 01:30 PM',
      durationLabel: '5 hrs / day',
      approximateLocality: 'Indiranagar · HAL 2nd Stage',
      distanceKm: 1.5,
      requirementTags: ['Newborn care', 'Sleep routines', 'First aid'],
      shortSummary: 'New enquiry for gentle morning newborn routine support.',
      customerPreferences: ['English or Kannada speaking', 'Warm caregiver style'],
      verifiedFamily: true,
      status: 'NEW',
      addressAuthorized: false,
      createdAt: 'Just now',
      expiresAtLabel: 'Closes in 24h',
    };
    this.enquiries = [item, ...this.enquiries];
    return deepClone(item);
  }
}

function delay(ms: number) {
  return new Promise<void>(resolve => setTimeout(resolve, ms));
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

const httpGateway = new HttpPartnerGateway();
export const demoSandboxGateway = new DemoSandboxGateway();

export function getPartnerGateway(
  session?: PartnerSession | null,
): PartnerBackendGateway {
  if (session?.mode === 'DEMO') {
    return demoSandboxGateway;
  }
  if (isRemoteBackendConfigured()) {
    return httpGateway;
  }
  return demoSandboxGateway;
}
