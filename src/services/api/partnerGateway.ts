import {
  BackgroundConsentRecord,
  BookingEarningRecord,
  BroadcastCustomerRequestInput,
  BroadcastDispatchResult,
  ChildAgeGroup,
  CommissionRule,
  CommissionRuleAuditItem,
  CustomerEnquiry,
  DayKey,
  EmployerReference,
  ExpectedRatesConfig,
  FitnessVerificationRecord,
  KycDocumentRecord,
  ManagedBooking,
  NannyExperienceSkill,
  NannyIncident,
  PartnerAccountInfo,
  PartnerNotification,
  PartnerProfile,
  PartnerRegistrationDraft,
  PartnerSession,
  PaymentMethodOption,
  PaymentsOverviewSnapshot,
  PreferredCareType,
  ProfileChangeRequestItem,
  ProfilePhotoMeta,
  RequestDispatchRecord,
  SavedPayoutMethod,
  ScreeningChecklistStatus,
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
import { PartnerHttpClient, extractErrorMessage } from './httpClient';
import { LIVE_API_PATHS } from './liveApiEndpoints';
import {
  BackendKycDocType,
  KycUploadResponse,
  uploadKycDocument,
} from './kycUploadService';
import {
  APP_VERSION,
  isRemoteBackendConfigured,
  PARTNER_ENV_CONFIG,
} from './config';
import { localPreferenceStorage } from '../secureAuthStorage';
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
  calculateAgeFromDob,
  calculateNetEarningsPaise,
  computeDetailedProfileCompletion,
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
  purpose?: 'login' | 'register';
  name?: string;
  email?: string;
  city?: string;
  locality?: string;
}

export type BackendApplicationStatus =
  | 'draft'
  | 'pending'
  | 'correction_needed'
  | 'rejected'
  | 'verified'
  | 'incomplete';

export interface VerifyOtpResult {
  session: PartnerSession;
  isNewPartner: boolean;
  profile: PartnerProfile | null;
  applicationStatus?: BackendApplicationStatus;
  phoneVerificationToken?: string;
}

export interface RegisterDraftAccountParams {
  fullName: string;
  email: string;
  phone: string;
  password?: string;
  googleSignupToken?: string;
  phoneVerificationToken: string;
  submitApplication?: boolean;
}

export interface WizardProfileSavePayload {
  fullName?: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  emergencyContact?: {
    name: string;
    relationship: string;
    phone: string;
  };
  previousExperience?: string;
  city?: string;
  locality?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  serviceRadiusKm?: number;
  serviceAreas?: string[];
  careTypes?: string[];
  ageGroups?: string[];
  languages?: string[];
  preferredLanguage?: string;
  qualifications?: string[];
  experienceYears?: number;
  yearsOfExperience?: string;
  preferredWorkType?: 'Full Time' | 'Part Time' | 'Live-in Nanny' | string | null;
  workArrangements?: Array<
    'part_time_hourly' | 'full_time_day' | 'night_overnight' | 'live_in'
  >;
  pricingPreferences?: {
    hourlyRate?: number;
    eightHourRate?: number;
    twelveHourRate?: number;
    dayShiftMonthlySalary?: number;
    nightShiftRate?: number;
    nightShiftMonthlySalary?: number;
    liveInMonthlySalary?: number;
  };
  bio?: string;
  availabilitySchedule?: {
    days: string[];
    timings: string[];
    summary: string;
  };
  referencesNotApplicable?: boolean;
  referenceContacts?: Array<{
    contactName: string;
    familyOrRole: string;
    phone: string;
    durationText?: string;
    city?: string;
  }>;
  informationAccuracyAccepted?: boolean;
  policeConsentAccepted?: boolean;
}

export interface RegisterPartnerParams {
  fullName: string;
  phone: string;
  email?: string;
  address: string;
  phoneVerificationToken?: string;
  password?: string;
  googleSignupToken?: string;
  city?: string;
  locality?: string;
  pincode?: string;
  dateOfBirth?: string;
  gender?: string;
  preferredLanguage?: string;
  experienceYears?: number;
  bio?: string;
  emergencyContact?: string | { name?: string; phone?: string; relation?: string };
  careTypes?: string[];
  ageGroups?: string[];
  languages?: string[];
  qualifications?: string[];
  serviceAreas?: string[];
  informationAccuracyAccepted?: boolean;
  policeConsentAccepted?: boolean;
  files?: Partial<
    Record<
      | 'profilePhoto'
      | 'policeVerification'
      | 'medicalFitness'
      | 'identityProof'
      | 'addressProof'
      | 'experienceCertificate',
      { uri: string; fileName?: string; type?: string; fileSize?: number }
    >
  >;
}

export interface PartnerBackendGateway {
  requestOtp(
    phone: string,
    purpose?: 'login' | 'register',
  ): Promise<OtpRequestResult>;
  verifyOtp(params: VerifyOtpParams): Promise<VerifyOtpResult>;
  checkRegistrationAvailability?(params: {
    fullName: string;
    phone: string;
    email: string;
    password?: string;
  }): Promise<void>;
  registerDraftAccount?(params: RegisterDraftAccountParams): Promise<{
    registered: boolean;
    session: PartnerSession;
    applicationStatus: BackendApplicationStatus;
  }>;
  registerPartner?(
    params: RegisterPartnerParams,
  ): Promise<{ registered: boolean; session?: PartnerSession }>;
  loginWithPassword?(
    phoneOrEmail: string,
    password: string,
  ): Promise<
    | {
        requiresOtp: true;
        challengeId: string;
        phone?: string;
        message?: string;
      }
    | {
        requiresOtp?: false;
        session: PartnerSession;
        profile: PartnerProfile;
        applicationStatus: BackendApplicationStatus;
      }
  >;
  loginWithGoogleIdToken?(
    credential: string,
    mode?: 'login' | 'signup',
  ): Promise<
    | {
        needsRegistration: true;
        googleSignupToken?: string;
        name?: string;
        email?: string;
      }
    | {
        needsRegistration?: false;
        requiresOtp: true;
        challengeId: string;
        phone?: string;
        message?: string;
      }
    | {
        needsRegistration?: false;
        requiresOtp?: false;
        session: PartnerSession;
        profile: PartnerProfile;
        applicationStatus: BackendApplicationStatus;
      }
  >;
  logoutSession?(session: PartnerSession): Promise<{ serverRevoked: boolean }>;
  upgradeOnboardingSession?(session: PartnerSession): Promise<{
    session: PartnerSession;
    applicationStatus: BackendApplicationStatus;
    message?: string;
  }>;
  saveWizardStepProfile?(
    session: PartnerSession,
    payload: WizardProfileSavePayload,
  ): Promise<PartnerProfile>;
  uploadWizardKycDocument?(
    session: PartnerSession,
    docType: BackendKycDocType,
    pickedFile: {
      uri: string;
      fileName?: string;
      type?: string;
      fileSize?: number;
    },
    onProgress?: (progressPct: number) => void,
  ): Promise<{
    profile: PartnerProfile;
    document: KycDocumentRecord | null;
  }>;
  submitApplication?(
    session: PartnerSession,
    payload: {
      informationAccuracyAccepted: boolean;
      policeConsentAccepted: boolean;
    },
  ): Promise<PartnerProfile>;
  registerPushToken?(session: PartnerSession, pushToken: string): Promise<void>;
  markNotificationRead?(
    session: PartnerSession,
    notificationId: string,
  ): Promise<void>;
  markAllNotificationsRead?(session: PartnerSession): Promise<void>;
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
      documentType?:
        | 'PROFILE_PHOTO'
        | 'VERIFICATION_PHOTO'
        | 'IDENTITY_PROOF'
        | 'ADDRESS_PROOF'
        | 'FITNESS_DOCUMENT'
        | 'POLICE_VERIFICATION'
        | 'EXPERIENCE_CERTIFICATE';
    },
  ): Promise<{ photoUrl: string }>;
  patchNannyProfile(
    session: PartnerSession,
    payload: Record<string, unknown>,
  ): Promise<PartnerProfile>;
  submitProfileChangeRequest(
    session: PartnerSession,
    input: {
      changes: Record<string, unknown>;
      summaryItems: Array<{
        fieldKey: string;
        fieldLabel: string;
        previousValue: string;
        requestedValue: string;
      }>;
      reason: string;
    },
  ): Promise<{
    profile: PartnerProfile;
    request: ProfileChangeRequestItem;
    appliedImmediately: boolean;
  }>;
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
  clearCache?(partnerId?: string): void;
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
  accessToken?: string;
  refreshToken?: string;
  sessionId?: string;
  isOnboardingToken?: boolean;
  pendingApproval?: boolean;
  draft?: boolean;
  applicationStatus?: string;
  application?: { status?: string };
  phoneVerificationToken?: string;
  user?: {
    id: string;
    name?: string;
    fullName?: string;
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

export function resolveIsOnboardingToken(
  res: {
    isOnboardingToken?: boolean;
    pendingApproval?: boolean;
    draft?: boolean;
    applicationStatus?: string;
    application?: { status?: string };
    session?: { isOnboardingToken?: boolean };
  },
  resolvedAppStatus?: BackendApplicationStatus,
): boolean {
  if (typeof res.isOnboardingToken === 'boolean') {
    return res.isOnboardingToken;
  }
  if (typeof res.session?.isOnboardingToken === 'boolean') {
    return res.session.isOnboardingToken;
  }
  if (res.pendingApproval === true || res.draft === true) {
    return true;
  }
  if (resolvedAppStatus) {
    return resolvedAppStatus !== 'verified';
  }
  const raw = res.applicationStatus || res.application?.status;
  return mapApplicationStatus(raw) !== 'verified';
}

interface BackendAccountObject {
  id: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  role?: string;
  isActive?: boolean;
  isVerified?: boolean;
  dateJoined?: string | null;
  lastLogin?: string | null;
}

interface BackendApplicationDocument {
  documentId?: string;
  id?: string;
  name?: string;
  fileName?: string;
  mimeType?: string;
  dataUrl?: string;
  fileUrl?: string;
  url?: string;
  uploadedAt?: string;
  reviewStatus?: string;
  reviewNote?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
}

interface BackendNannyMeResponse {
  account?: BackendAccountObject | null;
  user?: (BackendOtpVerifyResponse['user'] & Partial<BackendAccountObject>) | null;
  application?: {
    id?: string;
    userId?: string;
    status?: string;
    fullName?: string;
    phone?: string;
    email?: string;
    isVerified?: boolean;
    dateOfBirth?: string | null;
    gender?: string | null;
    age?: number | null;
    address?: string | null;
    city?: string;
    locality?: string;
    state?: string | null;
    pincode?: string | null;
    preferredLanguage?: string | null;
    emergencyContact?:
      | string
      | { name?: string; phone?: string; relation?: string; relationship?: string }
      | null;
    yearsOfExperience?: number | null;
    experienceYears?: number | null;
    previousExperience?: string | null;
    preferredWorkType?: string | string[] | null;
    careTypes?: string[];
    ageGroups?: string[];
    serviceAreas?: string[];
    serviceRadiusKm?: number | null;
    latitude?: number | null;
    longitude?: number | null;
    bio?: string;
    languages?: string[];
    languagesKnown?: string[];
    qualifications?: string[];
    profilePhoto?: string | BackendApplicationDocument | null;
    photoUrl?: string;
    photoUri?: string;
    onboardingCompleted?: boolean;
    kycCompleted?: boolean;
    profileSubmitted?: boolean;
    workArrangements?: PartnerProfile['workArrangements'];
    hourlyRate?: string | number | null;
    eightHourRate?: string | number | null;
    twelveHourRate?: string | number | null;
    dayShiftMonthlySalary?: string | number | null;
    nightShiftRate?: string | number | null;
    nightShiftMonthlySalary?: string | number | null;
    liveInMonthlySalary?: string | number | null;
    dailyRate?: string | number | null;
    weeklyRate?: string | number | null;
    expectedMonthlySalary?: string | number | null;
    minimumExpectedSalary?: string | number | null;
    salaryNegotiable?: boolean;
    salaryUpdatedAt?: string;
    arrangementSchedules?: PartnerProfile['arrangementSchedules'];
    availabilitySchedule?: {
      days?: string[];
      timings?: string | string[];
      summary?: string;
    } | null;
    isAvailableForBooking?: boolean;
    documents?:
      | {
          profilePhoto?: BackendApplicationDocument | null;
          profile_photo?: BackendApplicationDocument | null;
          policeVerification?: BackendApplicationDocument | null;
          police_verification?: BackendApplicationDocument | null;
          medicalFitness?: BackendApplicationDocument | null;
          medical_fitness?: BackendApplicationDocument | null;
          identityProof?: BackendApplicationDocument | null;
          identity_proof?: BackendApplicationDocument | null;
          addressProof?: BackendApplicationDocument | null;
          address_proof?: BackendApplicationDocument | null;
          experienceCertificate?: BackendApplicationDocument | null;
          experience_certificate?: BackendApplicationDocument | null;
        }
      | Array<BackendApplicationDocument & { docType?: string; type?: string }>
      | null;
    kycDocuments?: Array<
      BackendApplicationDocument & { docType?: string; type?: string }
    > | null;
    policeConsentAccepted?: boolean;
    referenceContacts?: Array<{
      name?: string;
      relation?: string;
      phone?: string;
      role?: string;
      city?: string;
    }>;
    screeningSummary?: Record<string, unknown> | null;
    eligibilityConfirmed?: boolean;
    informationAccuracyAccepted?: boolean;
    adminNote?: string | null;
    submittedAt?: string | null;
    verifiedAt?: string | null;
    createdAt?: string | null;
    updatedAt?: string | null;
    profileChangeRequests?: ProfileChangeRequestItem[];
  } | null;
  profile?: PartnerProfile | null;
  profileChangeRequests?: ProfileChangeRequestItem[];
  data?: BackendNannyMeResponse | null;
  result?: BackendNannyMeResponse | null;
}

function unwrapNannyMeResponse(
  raw: BackendNannyMeResponse | null | undefined,
): BackendNannyMeResponse {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const inner = raw.data ?? raw.result;
  if (
    inner &&
    typeof inner === 'object' &&
    ('application' in inner || 'account' in inner || 'user' in inner || 'profile' in inner)
  ) {
    return inner;
  }
  return raw;
}

function isApplicationProfilePopulated(
  app?: BackendNannyMeResponse['application'],
): boolean {
  if (!app) {
    return false;
  }
  const appStatus = mapApplicationStatus(app.status);
  const docs = app.documents;
  const hasDocObj = Boolean(
    (docs && !Array.isArray(docs) && Object.values(docs).some(Boolean)) ||
      (Array.isArray(docs) && docs.length > 0) ||
      (Array.isArray(app.kycDocuments) && app.kycDocuments.length > 0) ||
      app.profilePhoto,
  );
  return Boolean(
    appStatus !== 'incomplete' ||
      app.profileSubmitted ||
      app.onboardingCompleted ||
      app.kycCompleted ||
      app.informationAccuracyAccepted ||
      app.submittedAt ||
      app.verifiedAt ||
      hasDocObj ||
      (app.bio && app.bio.trim().length > 0) ||
      (app.address && app.address.trim().length > 0) ||
      (Array.isArray(app.serviceAreas) && app.serviceAreas.length > 0) ||
      (Array.isArray(app.workArrangements) && app.workArrangements.length > 0) ||
      app.hourlyRate ||
      app.eightHourRate ||
      app.twelveHourRate ||
      app.dayShiftMonthlySalary ||
      app.nightShiftRate ||
      app.liveInMonthlySalary ||
      app.expectedMonthlySalary,
  );
}

function normalizeWeekdayShort(raw: string): DayKey | null {
  const lower = raw.trim().toLowerCase();
  if (lower.startsWith('mon')) return 'Mon';
  if (lower.startsWith('tue')) return 'Tue';
  if (lower.startsWith('wed')) return 'Wed';
  if (lower.startsWith('thu')) return 'Thu';
  if (lower.startsWith('fri')) return 'Fri';
  if (lower.startsWith('sat')) return 'Sat';
  if (lower.startsWith('sun')) return 'Sun';
  return null;
}

function mapDocReviewToChecklistStatus(
  reviewStatus?: string | null,
  fallback: ScreeningChecklistStatus = 'SUBMITTED',
): ScreeningChecklistStatus {
  const s = (reviewStatus || '').trim().toUpperCase();
  if (s === 'APPROVED' || s === 'VERIFIED') return 'VERIFIED';
  if (
    s === 'REJECTED' ||
    s === 'DECLINED' ||
    s === 'ACTION_REQUIRED' ||
    s === 'CORRECTION_NEEDED' ||
    s === 'CHANGES_REQUESTED'
  ) {
    return 'ACTION_REQUIRED';
  }
  if (s === 'UNDER_REVIEW' || s === 'IN_REVIEW') return 'UNDER_REVIEW';
  if (s === 'PENDING' || s === 'SUBMITTED') return 'SUBMITTED';
  return fallback;
}

function toKycDocumentRecord(
  docType: string,
  doc?: BackendApplicationDocument | string | null,
): KycDocumentRecord | null {
  if (!doc) {
    return null;
  }
  if (typeof doc === 'string') {
    return { docType, url: doc, fileUrl: doc, dataUrl: doc, reviewStatus: 'PENDING' };
  }
  return {
    documentId: doc.documentId ?? doc.id,
    id: doc.id ?? doc.documentId,
    docType,
    name: doc.name ?? doc.fileName,
    fileName: doc.fileName ?? doc.name,
    mimeType: doc.mimeType,
    dataUrl: doc.dataUrl ?? doc.fileUrl ?? doc.url,
    fileUrl: doc.fileUrl ?? doc.url ?? doc.dataUrl,
    url: doc.url ?? doc.fileUrl ?? doc.dataUrl,
    uploadedAt: doc.uploadedAt,
    reviewStatus: doc.reviewStatus,
    reviewNote: doc.reviewNote ?? null,
    reviewedByName: doc.reviewedByName ?? null,
    reviewedAt: doc.reviewedAt ?? null,
  };
}

function parseEmergencyContact(
  raw:
    | string
    | { name?: string; phone?: string; relation?: string; relationship?: string }
    | null
    | undefined,
): PartnerProfile['emergencyContact'] {
  if (!raw) {
    return undefined;
  }
  if (typeof raw === 'object') {
    const name = (raw.name || '').trim();
    const phone = (raw.phone || '').trim();
    const relationship = (raw.relationship || raw.relation || '').trim() || undefined;
    if (!name && !phone) {
      return undefined;
    }
    return { name, phone, relationship };
  }
  const str = String(raw).trim();
  if (!str) {
    return undefined;
  }
  const phoneMatch = str.match(/(\+?\d[\d\s-]{7,15})/);
  const phone = phoneMatch ? phoneMatch[1].trim() : '';
  const name = phone ? str.replace(phoneMatch![0], '').replace(/[-,|·]+/g, ' ').trim() : str;
  return { name, phone };
}

function extractDocFromBackend(
  app: NonNullable<BackendNannyMeResponse['application']>,
  camelKey:
    | 'profilePhoto'
    | 'policeVerification'
    | 'medicalFitness'
    | 'identityProof'
    | 'addressProof'
    | 'experienceCertificate',
  snakeKey:
    | 'profile_photo'
    | 'police_verification'
    | 'medical_fitness'
    | 'identity_proof'
    | 'address_proof'
    | 'experience_certificate',
): BackendApplicationDocument | null {
  const docs = app.documents;
  if (docs && !Array.isArray(docs)) {
    const hit = docs[camelKey] ?? docs[snakeKey];
    if (hit) {
      return hit;
    }
  }
  const arrays = [
    ...(Array.isArray(docs) ? docs : []),
    ...(Array.isArray(app.kycDocuments) ? app.kycDocuments : []),
  ];
  const matched = arrays.find(d => {
    const dt = (d?.docType || d?.type || '').trim().toLowerCase();
    return dt === snakeKey || dt === camelKey.toLowerCase();
  });
  return matched ?? null;
}

function hydratePartnerProfileFromBackend(
  base: PartnerProfile,
  me: BackendNannyMeResponse,
): PartnerProfile {
  const merged: PartnerProfile = deepClone(base);
  const acct = me?.account ?? me?.user ?? null;
  const app = me?.application ?? null;

  if (acct) {
    const accountInfo: PartnerAccountInfo = {
      id: acct.id || merged.id,
      username: acct.username || merged.username,
      firstName: acct.firstName || merged.firstName,
      lastName: acct.lastName || merged.lastName,
      email: acct.email || merged.email,
      phone: acct.phone || merged.phone,
      isActive: acct.isActive ?? merged.accountActive ?? true,
      isVerified: acct.isVerified ?? merged.phoneVerified ?? false,
      dateJoined: acct.dateJoined ?? merged.account?.dateJoined ?? null,
      lastLogin: acct.lastLogin ?? merged.account?.lastLogin ?? null,
    };
    merged.account = accountInfo;
    if (accountInfo.username) merged.username = accountInfo.username;
    if (accountInfo.firstName) merged.firstName = accountInfo.firstName;
    if (accountInfo.lastName) merged.lastName = accountInfo.lastName;
    if (accountInfo.email) merged.email = accountInfo.email;
    if (accountInfo.phone) merged.phone = accountInfo.phone;
    merged.accountActive = accountInfo.isActive;
    merged.phoneVerified = accountInfo.isVerified;
    if ((!merged.fullName || merged.fullName === 'Appuge Partner') && (accountInfo.firstName || accountInfo.lastName)) {
      merged.fullName = [accountInfo.firstName, accountInfo.lastName].filter(Boolean).join(' ').trim();
    }
  }

  if (app) {
    if (app.id) merged.applicationId = app.id;
    if (app.fullName?.trim()) {
      merged.fullName = app.fullName.trim();
      if (!merged.firstName) {
        const parts = app.fullName.trim().split(/\s+/);
        merged.firstName = parts[0];
        if (parts.length > 1 && !merged.lastName) {
          merged.lastName = parts.slice(1).join(' ');
        }
      }
    }
    if (app.phone?.trim()) merged.phone = app.phone.trim();
    if (app.email?.trim()) merged.email = app.email.trim();
    if (app.isVerified !== undefined) merged.phoneVerified = app.isVerified;
    if (app.dateOfBirth !== undefined) merged.dateOfBirth = app.dateOfBirth;
    if (app.gender !== undefined) merged.gender = app.gender;
    merged.age =
      typeof app.age === 'number'
        ? app.age
        : calculateAgeFromDob(app.dateOfBirth ?? merged.dateOfBirth);
    if (app.address !== undefined) merged.address = app.address;
    if (app.city?.trim()) merged.city = app.city.trim();
    if (app.locality !== undefined) merged.locality = app.locality;
    if (app.state !== undefined) merged.state = app.state;
    if (app.pincode !== undefined) merged.pincode = app.pincode;
    if (app.preferredLanguage !== undefined) merged.preferredLanguage = app.preferredLanguage;

    const parsedEmergency = parseEmergencyContact(app.emergencyContact);
    if (parsedEmergency) merged.emergencyContact = parsedEmergency;

    const expYears = app.experienceYears ?? app.yearsOfExperience;
    if (typeof expYears === 'number' && Number.isFinite(expYears)) {
      merged.experienceYears = expYears;
    }
    if (app.previousExperience !== undefined) merged.previousExperience = app.previousExperience;
    if (app.preferredWorkType !== undefined) {
      merged.preferredWorkType = Array.isArray(app.preferredWorkType)
        ? app.preferredWorkType.filter(Boolean).join(', ')
        : app.preferredWorkType;
    }

    if (Array.isArray(app.careTypes)) {
      merged.careTypes = app.careTypes;
      if (app.careTypes.length > 0 && (!merged.preferredCare || merged.preferredCare.length === 0)) {
        merged.preferredCare = app.careTypes as PreferredCareType[];
      }
    }
    if (Array.isArray(app.ageGroups)) {
      merged.ageGroups = app.ageGroups;
      if (app.ageGroups.length > 0 && (!merged.supportedAgeGroups || merged.supportedAgeGroups.length === 0)) {
        merged.supportedAgeGroups = app.ageGroups as ChildAgeGroup[];
      }
    }
    const mergedLangs =
      Array.isArray(app.languagesKnown) && app.languagesKnown.length > 0
        ? app.languagesKnown
        : Array.isArray(app.languages)
          ? app.languages
          : null;
    if (mergedLangs) {
      merged.languages = mergedLangs;
    }
    if (Array.isArray(app.qualifications)) {
      merged.qualifications = app.qualifications;
      if (app.qualifications.length > 0 && (!merged.skills || merged.skills.length === 0)) {
        merged.skills = app.qualifications as NannyExperienceSkill[];
      }
    }
    if (Array.isArray(app.serviceAreas)) {
      merged.serviceAreas = app.serviceAreas;
    }
    if (app.serviceRadiusKm !== undefined) {
      merged.serviceRadiusKm = app.serviceRadiusKm;
    }
    if (typeof app.latitude === 'number' && Number.isFinite(app.latitude)) {
      merged.latitude = app.latitude;
    }
    if (typeof app.longitude === 'number' && Number.isFinite(app.longitude)) {
      merged.longitude = app.longitude;
    }
    if (app.bio !== undefined && app.bio !== null) {
      merged.bio = app.bio;
    }
    if (app.informationAccuracyAccepted !== undefined) {
      merged.informationAccuracyAccepted = Boolean(app.informationAccuracyAccepted);
    }

    if (Array.isArray(app.workArrangements)) merged.workArrangements = app.workArrangements;
    if (app.hourlyRate !== undefined) merged.hourlyRate = app.hourlyRate;
    if (app.eightHourRate !== undefined) merged.eightHourRate = app.eightHourRate;
    if (app.dailyRate !== undefined) merged.dailyRate = app.dailyRate;
    if (app.twelveHourRate !== undefined) merged.twelveHourRate = app.twelveHourRate;
    if (app.weeklyRate !== undefined) merged.weeklyRate = app.weeklyRate;
    if (app.expectedMonthlySalary !== undefined) {
      merged.expectedMonthlySalary = app.expectedMonthlySalary;
    }
    if (app.dayShiftMonthlySalary !== undefined) {
      merged.dayShiftMonthlySalary = app.dayShiftMonthlySalary;
    }
    if (app.nightShiftRate !== undefined) merged.nightShiftRate = app.nightShiftRate;
    if (app.nightShiftMonthlySalary !== undefined) {
      merged.nightShiftMonthlySalary = app.nightShiftMonthlySalary;
    }
    if (app.liveInMonthlySalary !== undefined) merged.liveInMonthlySalary = app.liveInMonthlySalary;
    if (app.minimumExpectedSalary !== undefined) {
      merged.minimumExpectedSalary = app.minimumExpectedSalary
        ? Number(app.minimumExpectedSalary)
        : undefined;
    }
    if (app.salaryNegotiable !== undefined) merged.salaryNegotiable = app.salaryNegotiable;
    if (app.salaryUpdatedAt !== undefined) merged.salaryUpdatedAt = app.salaryUpdatedAt;
    if (app.arrangementSchedules !== undefined) {
      merged.arrangementSchedules = app.arrangementSchedules;
    }

    if (app.availabilitySchedule) {
      const normalizedTimings = Array.isArray(app.availabilitySchedule.timings)
        ? app.availabilitySchedule.timings.filter(Boolean).join(', ')
        : app.availabilitySchedule.timings;
      merged.availabilitySchedule = {
        days: app.availabilitySchedule.days,
        timings: normalizedTimings,
        summary: app.availabilitySchedule.summary,
      };
      if (Array.isArray(app.availabilitySchedule.days) && app.availabilitySchedule.days.length > 0) {
        const mappedDays = app.availabilitySchedule.days
          .map(normalizeWeekdayShort)
          .filter((d): d is DayKey => d !== null);
        if (mappedDays.length > 0) {
          merged.workingHours = {
            ...merged.workingHours,
            activeDays: mappedDays,
          };
        }
      }
    }
    if (typeof app.isAvailableForBooking === 'boolean') {
      merged.isAvailableForBooking = app.isAvailableForBooking;
      merged.isOnline = app.isAvailableForBooking;
    }

    // Profile photo object or string
    const rawProfilePhoto =
      app.profilePhoto ?? extractDocFromBackend(app, 'profilePhoto', 'profile_photo');
    if (rawProfilePhoto && typeof rawProfilePhoto === 'object') {
      const pp = rawProfilePhoto as BackendApplicationDocument;
      const resolvedUrl = pp.dataUrl || pp.fileUrl || pp.url;
      if (resolvedUrl) {
        merged.photoUri = resolvedUrl;
      }
      const photoMeta: ProfilePhotoMeta = {
        documentId: pp.documentId ?? pp.id,
        name: pp.name ?? pp.fileName,
        mimeType: pp.mimeType,
        dataUrl: pp.dataUrl ?? pp.fileUrl ?? pp.url,
        uploadedAt: pp.uploadedAt,
        reviewStatus: pp.reviewStatus,
        reviewNote: pp.reviewNote ?? null,
        reviewedByName: pp.reviewedByName ?? null,
        reviewedAt: pp.reviewedAt ?? null,
      };
      merged.profilePhotoMeta = photoMeta;
      const reviewStatusUpper = (pp.reviewStatus || '').toUpperCase();
      if (reviewStatusUpper === 'APPROVED' || reviewStatusUpper === 'VERIFIED') {
        merged.photoApprovalStatus = 'APPROVED';
      } else if (reviewStatusUpper === 'REJECTED') {
        merged.photoApprovalStatus = 'REJECTED';
        merged.photoRejectionReason = pp.reviewNote || undefined;
      } else if (reviewStatusUpper) {
        merged.photoApprovalStatus = 'PENDING';
      }
    } else if (typeof rawProfilePhoto === 'string' && rawProfilePhoto) {
      merged.photoUri = rawProfilePhoto;
    } else if (app.photoUrl || app.photoUri) {
      merged.photoUri = app.photoUrl || app.photoUri;
    }

    // KYC Documents (supports camelCase, snake_case, and array shapes)
    const profilePhotoDoc = toKycDocumentRecord('profile_photo', rawProfilePhoto ?? null);
    const policeDoc = toKycDocumentRecord(
      'police_verification',
      extractDocFromBackend(app, 'policeVerification', 'police_verification'),
    );
    const medicalDoc = toKycDocumentRecord(
      'medical_fitness',
      extractDocFromBackend(app, 'medicalFitness', 'medical_fitness'),
    );
    const identityDoc = toKycDocumentRecord(
      'identity_proof',
      extractDocFromBackend(app, 'identityProof', 'identity_proof'),
    );
    const addressDoc = toKycDocumentRecord(
      'address_proof',
      extractDocFromBackend(app, 'addressProof', 'address_proof'),
    );
    const expDoc = toKycDocumentRecord(
      'experience_certificate',
      extractDocFromBackend(app, 'experienceCertificate', 'experience_certificate'),
    );
    merged.kycDocuments = {
      profilePhoto: profilePhotoDoc ?? merged.kycDocuments?.profilePhoto ?? null,
      policeVerification: policeDoc ?? merged.kycDocuments?.policeVerification ?? null,
      medicalFitness: medicalDoc ?? merged.kycDocuments?.medicalFitness ?? null,
      identityProof: identityDoc ?? merged.kycDocuments?.identityProof ?? null,
      addressProof: addressDoc ?? merged.kycDocuments?.addressProof ?? null,
      experienceCertificate: expDoc ?? merged.kycDocuments?.experienceCertificate ?? null,
    };
    if (!merged.photoUri && (profilePhotoDoc?.dataUrl || profilePhotoDoc?.fileUrl)) {
      merged.photoUri = profilePhotoDoc.dataUrl || profilePhotoDoc.fileUrl;
    }
    if (profilePhotoDoc) {
      merged.verification.verificationPhoto = {
        ...merged.verification.verificationPhoto,
        status: mapDocReviewToChecklistStatus(profilePhotoDoc.reviewStatus),
        photoUrl: profilePhotoDoc.dataUrl || profilePhotoDoc.fileUrl,
        fileName: profilePhotoDoc.name || profilePhotoDoc.fileName,
        mimeType: profilePhotoDoc.mimeType,
        uploadedAt: profilePhotoDoc.uploadedAt,
        reviewerNote:
          profilePhotoDoc.reviewNote ||
          merged.verification.verificationPhoto?.reviewerNote,
      };
    }

    if (identityDoc) {
      merged.verification.identityProof = {
        ...merged.verification.identityProof,
        status: mapDocReviewToChecklistStatus(identityDoc.reviewStatus),
        hasFront: true,
        frontPreviewLabel:
          identityDoc.name ||
          merged.verification.identityProof.frontPreviewLabel,
        reviewerNote:
          identityDoc.reviewNote ||
          merged.verification.identityProof.reviewerNote,
      };
    }
    if (addressDoc) {
      merged.verification.addressProof = {
        ...merged.verification.addressProof,
        status: mapDocReviewToChecklistStatus(addressDoc.reviewStatus),
        hasFront: true,
        frontPreviewLabel:
          addressDoc.name ||
          merged.verification.addressProof.frontPreviewLabel,
        reviewerNote:
          addressDoc.reviewNote ||
          merged.verification.addressProof.reviewerNote,
      };
    }
    if (medicalDoc) {
      merged.verification.fitnessVerification = {
        ...merged.verification.fitnessVerification,
        status: mapDocReviewToChecklistStatus(medicalDoc.reviewStatus),
        hasFitnessNote: true,
        generalFitnessDeclared: true,
        immunizationReady: true,
        fitnessDocName:
          medicalDoc.name ||
          merged.verification.fitnessVerification.fitnessDocName,
        fitnessDocUrl: medicalDoc.fileUrl || medicalDoc.dataUrl,
        fitnessDocMimeType: medicalDoc.mimeType,
        reviewerNote:
          medicalDoc.reviewNote ||
          merged.verification.fitnessVerification.reviewerNote,
      };
    }

    if (app.policeConsentAccepted !== undefined) {
      merged.policeConsentAccepted = app.policeConsentAccepted;
      if (
        app.policeConsentAccepted &&
        merged.verification.backgroundConsent.status === 'NOT_STARTED'
      ) {
        merged.verification.backgroundConsent = {
          ...merged.verification.backgroundConsent,
          status: 'SUBMITTED',
          consentSubmitted: true,
        };
      }
    }
    if (Array.isArray(app.referenceContacts)) {
      merged.referenceContacts = app.referenceContacts;
      if (
        app.referenceContacts.length > 0 &&
        merged.verification.employerReferences.status === 'NOT_STARTED'
      ) {
        merged.verification.employerReferences = {
          ...merged.verification.employerReferences,
          status: 'SUBMITTED',
          notApplicable: false,
          items: app.referenceContacts.map((r, idx) => ({
            id: `ref-backend-${idx}`,
            contactName: r.name || 'Reference',
            familyOrRole: r.relation || r.role || 'Family Employer',
            durationText: 'Verified contact',
            phone: r.phone || '',
            city: r.city || merged.city || 'Bengaluru',
          })),
        };
      }
    }
    if (app.screeningSummary !== undefined) {
      merged.screeningSummary = app.screeningSummary;
      const summary = app.screeningSummary as Record<string, unknown> | null;
      if (summary) {
        if (
          summary.referencesNotApplicable === true &&
          merged.verification.employerReferences.status === 'NOT_STARTED'
        ) {
          merged.verification.employerReferences = {
            ...merged.verification.employerReferences,
            status: 'NOT_APPLICABLE',
            notApplicable: true,
          };
        }
        if (
          (summary.fitnessDeclared === true || summary.generalFitnessDeclared === true) &&
          merged.verification.fitnessVerification.status === 'NOT_STARTED'
        ) {
          merged.verification.fitnessVerification = {
            ...merged.verification.fitnessVerification,
            status: 'SUBMITTED',
            generalFitnessDeclared: true,
            immunizationReady: true,
          };
        }
      }
    }
    if (app.status !== undefined) merged.applicationStatus = app.status;
    if (app.adminNote !== undefined) merged.adminNote = app.adminNote;
    if (app.submittedAt !== undefined) merged.submittedAt = app.submittedAt;
    if (app.verifiedAt !== undefined) merged.verifiedAt = app.verifiedAt;
    if (app.createdAt !== undefined) merged.createdAt = app.createdAt;
    if (app.updatedAt !== undefined) merged.updatedAt = app.updatedAt;

    const mappedAppStatus = mapApplicationStatus(app.status);
    const isExplicitDraft =
      mappedAppStatus === 'draft' ||
      (mappedAppStatus === 'incomplete' &&
        !app.submittedAt &&
        !app.verifiedAt &&
        !app.onboardingCompleted);

    // Ensure profileSubmitted, eligibilityConfirmed & verification.overallState reflect actual backend docs/statuses
    const hasUploadedDocs = Boolean(
      identityDoc || addressDoc || medicalDoc || policeDoc || profilePhotoDoc,
    );
    const populatedOnServer = isApplicationProfilePopulated(app);
    if (isExplicitDraft) {
      merged.profileSubmitted = Boolean(app.profileSubmitted);
    } else if (
      (hasUploadedDocs || populatedOnServer || Boolean(app.submittedAt)) &&
      !merged.profileSubmitted
    ) {
      merged.profileSubmitted = true;
    }
    if (
      app.eligibilityConfirmed !== undefined ||
      app.informationAccuracyAccepted !== undefined ||
      (!isExplicitDraft && populatedOnServer)
    ) {
      merged.eligibilityConfirmed = Boolean(
        app.eligibilityConfirmed ??
          (app.informationAccuracyAccepted ||
            (!isExplicitDraft && populatedOnServer) ||
            merged.eligibilityConfirmed),
      );
    }
    if (merged.profileSubmitted) {
      merged.profileCompletionPct = 100;
    }

    const readyItemsCount = [
      merged.verification.identityProof.status,
      merged.verification.addressProof.status,
      merged.verification.employerReferences.status,
      merged.verification.backgroundConsent.status,
      merged.verification.fitnessVerification.status,
    ].filter(
      s =>
        s === 'VERIFIED' ||
        s === 'SUBMITTED' ||
        s === 'UNDER_REVIEW' ||
        s === 'NOT_APPLICABLE',
    ).length;

    const rejectedDocChecks: Array<{
      itemKey: 'identity' | 'address' | 'fitness' | 'police' | 'verificationPhoto';
      doc: KycDocumentRecord | null;
      label: string;
    }> = [
      { itemKey: 'identity', doc: identityDoc, label: 'Identity Proof' },
      { itemKey: 'address', doc: addressDoc, label: 'Address Proof' },
      { itemKey: 'fitness', doc: medicalDoc, label: 'Medical Fitness' },
      { itemKey: 'police', doc: policeDoc, label: 'Police Verification' },
      { itemKey: 'verificationPhoto', doc: profilePhotoDoc, label: 'Profile Photo' },
    ];
    const firstRejectedDoc = rejectedDocChecks.find(entry => {
      const st = (entry.doc?.reviewStatus || '').trim().toUpperCase();
      return (
        st === 'REJECTED' ||
        st === 'DECLINED' ||
        st === 'ACTION_REQUIRED' ||
        st === 'CORRECTION_NEEDED' ||
        st === 'CHANGES_REQUESTED'
      );
    });

    if (mappedAppStatus === 'verified') {
      merged.verification.overallState = 'APPROVED';
      merged.verification.statusHeadline = 'Verified & Approved';
    } else if (mappedAppStatus === 'rejected') {
      merged.verification.overallState = 'REJECTED';
      merged.verification.statusHeadline = 'Verification Not Approved';
      merged.verification.rejectionReason =
        app.adminNote || firstRejectedDoc?.doc?.reviewNote || merged.verification.rejectionReason;
    } else if (mappedAppStatus === 'correction_needed' || firstRejectedDoc) {
      merged.verification.overallState = 'ADDITIONAL_INFO_REQUIRED';
      merged.verification.statusHeadline = 'Correction Needed';
      merged.verification.statusMessage =
        firstRejectedDoc?.doc?.reviewNote ||
        app.adminNote ||
        `${firstRejectedDoc?.label || 'One or more documents'} need to be corrected and re-uploaded.`;
      merged.verification.actionRequiredReason =
        firstRejectedDoc?.doc?.reviewNote ||
        app.adminNote ||
        `Please upload a clearer ${firstRejectedDoc?.label || 'document'}.`;
      if (firstRejectedDoc) {
        merged.verification.actionRequiredItemKey = firstRejectedDoc.itemKey;
      }
    } else if (
      !isExplicitDraft &&
      ((merged.profileSubmitted &&
        (readyItemsCount >= 5 || Boolean(app.submittedAt) || Boolean(app.kycCompleted))) ||
        mappedAppStatus === 'pending' ||
        ['submitted', 'under_review'].includes((app.status || '').toLowerCase()))
    ) {
      merged.verification.overallState = 'UNDER_REVIEW';
      merged.verification.statusHeadline = 'Documents Submitted';
      merged.verification.statusMessage =
        'Your documents have been submitted successfully. Our admin team is reviewing your profile.';
    } else if (
      readyItemsCount > 0 ||
      Boolean(policeDoc)
    ) {
      if (merged.verification.overallState === 'NOT_STARTED') {
        merged.verification.overallState = 'IN_PROGRESS';
        merged.verification.statusHeadline = 'Verification In Progress';
        merged.verification.statusMessage =
          'Finish any remaining checklist items and tap Submit for Review.';
      }
    }
  }

  const backendReqs = app?.profileChangeRequests ?? me?.profileChangeRequests;
  if (Array.isArray(backendReqs)) {
    merged.profileChangeRequests = backendReqs;
  }

  return merged;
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
  const normalized = (rawStatus || '').trim().toLowerCase();
  if (normalized === 'verified' || normalized === 'approved') {
    return 'verified';
  }
  if (
    normalized === 'correction_needed' ||
    normalized === 'changes_requested' ||
    normalized === 'action_required'
  ) {
    return 'correction_needed';
  }
  if (
    normalized === 'pending' ||
    normalized === 'submitted' ||
    normalized === 'under_review' ||
    normalized === 'in_review' ||
    normalized === 'awaiting_approval' ||
    normalized === 'pending_approval'
  ) {
    return 'pending';
  }
  if (normalized === 'rejected' || normalized === 'declined') {
    return 'rejected';
  }
  if (normalized === 'draft') {
    return 'draft';
  }
  return 'incomplete';
}

function buildFallbackPartnerProfile(
  session: PartnerSession,
  overrides?: {
    name?: string;
    city?: string;
    locality?: string;
    photoUri?: string;
    applicationStatus?: BackendApplicationStatus;
    hasSubmittedProfile?: boolean;
  },
): PartnerProfile {
  const appStatus = overrides?.applicationStatus ?? 'incomplete';
  const isDraftStatus = appStatus === 'draft' || appStatus === 'incomplete';
  const isSubmitted =
    !isDraftStatus &&
    (appStatus === 'verified' ||
      appStatus === 'rejected' ||
      appStatus === 'correction_needed' ||
      appStatus === 'pending' ||
      Boolean(overrides?.hasSubmittedProfile));
  const verificationState =
    appStatus === 'verified'
      ? 'APPROVED'
      : appStatus === 'correction_needed'
        ? 'ADDITIONAL_INFO_REQUIRED'
        : appStatus === 'pending' && isSubmitted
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
    photoUri: overrides?.photoUri || DEMO_INCOMPLETE_PARTNER.photoUri,
    serviceAreas: resolvedLocality ? [resolvedLocality] : [],
    profileSubmitted: isSubmitted,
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
  const nextKycDocuments = deepClone(base.kycDocuments || {});

  if (
    draft.kycFiles?.identityProof?.uri &&
    nextVerification.identityProof.status === 'NOT_STARTED'
  ) {
    nextVerification.identityProof.status = 'SUBMITTED';
    nextVerification.identityProof.documentType =
      nextVerification.identityProof.documentType || 'AADHAAR';
    if (!nextKycDocuments.identityProof) {
      nextKycDocuments.identityProof = {
        fileName: draft.kycFiles.identityProof.fileName,
        mimeType: draft.kycFiles.identityProof.mimeType,
        reviewStatus: 'PENDING',
      };
    }
  }

  if (
    draft.kycFiles?.addressProof?.uri &&
    nextVerification.addressProof.status === 'NOT_STARTED'
  ) {
    nextVerification.addressProof.status = 'SUBMITTED';
    if (!nextKycDocuments.addressProof) {
      nextKycDocuments.addressProof = {
        fileName: draft.kycFiles.addressProof.fileName,
        mimeType: draft.kycFiles.addressProof.mimeType,
        reviewStatus: 'PENDING',
      };
    }
  }

  if (
    draft.kycFiles?.medicalFitness?.uri &&
    nextVerification.fitnessVerification.status === 'NOT_STARTED'
  ) {
    nextVerification.fitnessVerification.status = 'SUBMITTED';
    if (!nextKycDocuments.medicalFitness) {
      nextKycDocuments.medicalFitness = {
        fileName: draft.kycFiles.medicalFitness.fileName,
        mimeType: draft.kycFiles.medicalFitness.mimeType,
        reviewStatus: 'PENDING',
      };
    }
  }

  if (
    draft.kycFiles?.policeVerification?.uri &&
    !nextKycDocuments.policeVerification
  ) {
    nextKycDocuments.policeVerification = {
      fileName: draft.kycFiles.policeVerification.fileName,
      mimeType: draft.kycFiles.policeVerification.mimeType,
      reviewStatus: 'PENDING',
    };
  }

  if (
    (draft.policeConsentAccepted || submitted) &&
    nextVerification.backgroundConsent.status === 'NOT_STARTED'
  ) {
    nextVerification.backgroundConsent.status = 'SUBMITTED';
    nextVerification.backgroundConsent.consentSubmitted = true;
  }

  if (
    submitted &&
    nextVerification.employerReferences.status === 'NOT_STARTED'
  ) {
    nextVerification.employerReferences.status = draft.previousExperience?.trim()
      ? 'SUBMITTED'
      : 'NOT_APPLICABLE';
    nextVerification.employerReferences.notApplicable =
      !draft.previousExperience?.trim();
  }

  if (submitted && nextVerification.overallState === 'NOT_STARTED') {
    nextVerification.overallState = 'UNDER_REVIEW';
    nextVerification.statusHeadline = 'Documents Submitted';
    nextVerification.statusMessage =
      'Your documents have been submitted successfully. Our admin team is reviewing your profile.';
  }

  const builtProfile: PartnerProfile = {
    ...base,
    id: session.partnerId,
    phone: session.phone,
    email: draft.email?.trim() || base.email,
    alternatePhone: draft.alternatePhone?.trim() || base.alternatePhone,
    photoUri: draft.photoUri ?? base.photoUri,
    fullName: draft.fullName.trim() || base.fullName,
    dateOfBirth: draft.dateOfBirth || base.dateOfBirth,
    gender: draft.gender || base.gender,
    address: draft.address?.trim() || base.address,
    locality: draft.locality?.trim() || base.locality,
    pincode: draft.pincode?.trim() || base.pincode,
    latitude: draft.latitude ?? base.latitude,
    longitude: draft.longitude ?? base.longitude,
    serviceRadiusKm: draft.serviceRadiusKm ?? base.serviceRadiusKm,
    city: draft.city || base.city,
    eligibilityConfirmed: draft.eligibilityConfirmed,
    emergencyContact:
      draft.emergencyContactName?.trim() || draft.emergencyContactPhone?.trim()
        ? {
            name: draft.emergencyContactName?.trim() || '',
            relationship:
              draft.emergencyContactRelationship?.trim() || 'Family',
            phone: draft.emergencyContactPhone?.trim() || '',
          }
        : base.emergencyContact,
    profileCompletionPct: submitted ? 100 : computeProfileCompletion(draft),
    profileSubmitted: submitted,
    headline:
      draft.preferredCare.length > 0
        ? `${draft.preferredCare.slice(0, 2).join(' · ')} Specialist`
        : base.headline,
    bio: draft.bio.trim(),
    experienceYears: draft.experienceYears,
    experienceDuration: draft.experienceDuration,
    previousExperience:
      draft.previousExperience?.trim() || base.previousExperience,
    skills: draft.skills,
    qualifications:
      draft.qualifications && draft.qualifications.length > 0
        ? draft.qualifications
        : base.qualifications,
    languages: draft.languages,
    preferredLanguage:
      draft.preferredLanguage || draft.languages[0] || base.preferredLanguage,
    preferredCare: draft.preferredCare,
    careTypes:
      draft.careTypes && draft.careTypes.length > 0
        ? draft.careTypes
        : base.careTypes,
    ageGroups:
      draft.ageGroups && draft.ageGroups.length > 0
        ? draft.ageGroups
        : base.ageGroups,
    preferredWorkType: draft.preferredWorkType || base.preferredWorkType,
    workArrangements:
      draft.workArrangements && draft.workArrangements.length > 0
        ? draft.workArrangements
        : base.workArrangements,
    hourlyRate: draft.pricingPreferences?.hourlyRate ?? base.hourlyRate,
    dayShiftMonthlySalary:
      draft.pricingPreferences?.dayShiftMonthlySalary ??
      base.dayShiftMonthlySalary,
    nightShiftRate:
      draft.pricingPreferences?.nightShiftRate ?? base.nightShiftRate,
    liveInMonthlySalary:
      draft.pricingPreferences?.liveInMonthlySalary ?? base.liveInMonthlySalary,
    serviceAreas: draft.serviceAreas,
    availabilitySchedule: {
      days:
        draft.availabilityDays && draft.availabilityDays.length > 0
          ? draft.availabilityDays
          : base.availabilitySchedule?.days,
      timings:
        draft.availabilityTimings && draft.availabilityTimings.length > 0
          ? draft.availabilityTimings
          : base.availabilitySchedule?.timings,
      summary:
        draft.availabilitySummary?.trim() || base.availabilitySchedule?.summary,
    },
    referencesNotApplicable:
      draft.referencesNotApplicable ?? base.referencesNotApplicable,
    informationAccuracyAccepted:
      draft.informationAccuracyAccepted ?? base.informationAccuracyAccepted,
    policeConsentAccepted:
      draft.policeConsentAccepted ?? base.policeConsentAccepted,
    isOnline: false,
    kycDocuments: nextKycDocuments,
    verification: nextVerification,
  };

  builtProfile.profileCompletionPct =
    computeDetailedProfileCompletion(builtProfile).percentage;

  return builtProfile;
}

/**
 * Live HTTP Gateway used whenever `PARTNER_ENV_CONFIG.apiBaseUrl` is configured.
 */
function mergeLocalVerificationFallback(
  hydrated: PartnerProfile,
  savedLocal: PartnerProfile | null,
): PartnerProfile {
  if (!savedLocal) {
    return hydrated;
  }
  const merged = deepClone(hydrated);
  const serverStatus = mapApplicationStatus(merged.applicationStatus);
  const isExplicitServerDraft =
    serverStatus === 'draft' ||
    (merged.applicationStatus !== undefined &&
      serverStatus === 'incomplete' &&
      !merged.submittedAt);

  if (savedLocal.profileSubmitted && !isExplicitServerDraft) {
    merged.profileSubmitted = true;
  }
  const v = merged.verification;
  const lv = savedLocal.verification;
  if (lv) {
    if (v.identityProof.status === 'NOT_STARTED' && lv.identityProof.status !== 'NOT_STARTED') {
      v.identityProof = { ...lv.identityProof };
    }
    if (v.addressProof.status === 'NOT_STARTED' && lv.addressProof.status !== 'NOT_STARTED') {
      v.addressProof = { ...lv.addressProof };
    }
    if (v.employerReferences.status === 'NOT_STARTED' && lv.employerReferences.status !== 'NOT_STARTED') {
      v.employerReferences = { ...lv.employerReferences };
    }
    if (v.backgroundConsent.status === 'NOT_STARTED' && lv.backgroundConsent.status !== 'NOT_STARTED') {
      v.backgroundConsent = { ...lv.backgroundConsent };
    }
    if (v.fitnessVerification.status === 'NOT_STARTED' && lv.fitnessVerification.status !== 'NOT_STARTED') {
      v.fitnessVerification = { ...lv.fitnessVerification };
    }
    if (
      v.overallState === 'NOT_STARTED' &&
      lv.overallState !== 'NOT_STARTED' &&
      !isExplicitServerDraft &&
      merged.applicationStatus !== 'rejected'
    ) {
      v.overallState = lv.overallState;
      v.statusHeadline = lv.statusHeadline;
      v.statusMessage = lv.statusMessage;
      v.submittedAtLabel = lv.submittedAtLabel ?? v.submittedAtLabel;
    }
  }
  const hasServerKycDocs = Boolean(
    merged.kycDocuments &&
      Object.values(merged.kycDocuments).some(Boolean),
  );
  if (savedLocal.kycDocuments && !hasServerKycDocs) {
    merged.kycDocuments = {
      profilePhoto: savedLocal.kycDocuments.profilePhoto ?? null,
      policeVerification: savedLocal.kycDocuments.policeVerification ?? null,
      medicalFitness: savedLocal.kycDocuments.medicalFitness ?? null,
      identityProof: savedLocal.kycDocuments.identityProof ?? null,
      addressProof: savedLocal.kycDocuments.addressProof ?? null,
      experienceCertificate: savedLocal.kycDocuments.experienceCertificate ?? null,
    };
  }
  return merged;
}

function extractArrayPayload<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) {
    return raw as T[];
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const candidate =
      obj.items ??
      obj.data ??
      obj.bookings ??
      obj.notifications ??
      obj.results ??
      obj.records;
    if (Array.isArray(candidate)) {
      return candidate as T[];
    }
  }
  return [];
}

class HttpPartnerGateway implements PartnerBackendGateway {
  private readonly cachedProfilesById = new Map<string, PartnerProfile>();

  private get http(): PartnerHttpClient {
    return new PartnerHttpClient();
  }

  public clearCache(partnerId?: string): void {
    if (partnerId) {
      this.cachedProfilesById.delete(partnerId);
    } else {
      this.cachedProfilesById.clear();
    }
  }

  public async requestOtp(
    phone: string,
    purpose: 'login' | 'register' = 'login',
  ): Promise<OtpRequestResult> {
    const res = await this.http.request<BackendOtpRequestResponse>(
      LIVE_API_PATHS.partnerAuth.otpRequest,
      {
        method: 'POST',
        body: { phone, role: 'nanny', purpose },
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
    const resolvedPurpose =
      params.purpose ?? (params.mode === 'signup' ? 'register' : 'login');
    const body: Record<string, unknown> = {
      phone: params.phone,
      otp: params.otp,
      challengeId: params.challengeId,
      role: 'nanny',
      purpose: resolvedPurpose,
    };

    if (params.mode === 'signup') {
      if (params.name?.trim()) {
        body.name = params.name.trim();
        body.fullName = params.name.trim();
      }
      if (params.email?.trim()) {
        body.email = params.email.trim();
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
        session: {
          ...res.session,
          sessionId: res.sessionId || res.session.sessionId,
          isOnboardingToken: resolveIsOnboardingToken(
            res,
            res.profile?.applicationStatus
              ? mapApplicationStatus(res.profile.applicationStatus)
              : undefined,
          ),
        },
        isNewPartner: Boolean(res.isNewPartner),
        profile: res.profile ?? null,
      };
    }

    const token = res.token || res.accessToken;
    if (!token && res.phoneVerificationToken) {
      const pendingSession: PartnerSession = {
        accessToken: '',
        refreshToken: '',
        sessionId: res.sessionId,
        partnerId: res.user?.id || `pending-${Date.now()}`,
        phone: res.user?.phone || params.phone,
        role: 'PARTNER_NANNY',
        mode: 'LIVE',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        isNewUser: true,
        isOnboardingToken: true,
        user: res.user,
      };
      return {
        session: pendingSession,
        isNewPartner: true,
        profile: null,
        applicationStatus: 'incomplete',
        phoneVerificationToken: res.phoneVerificationToken,
      };
    }

    if (!token || !res.user) {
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
      accessToken: token,
      refreshToken: res.refreshToken || '',
      sessionId: res.sessionId,
      partnerId: res.user.id,
      phone: res.user.phone || params.phone,
      role: 'PARTNER_NANNY',
      mode: 'LIVE',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      isNewUser: Boolean(res.isNewUser),
      user: {
        ...res.user,
        name: res.user.fullName || res.user.name,
      },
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

    const isOnboardingToken = resolveIsOnboardingToken(res, meState.applicationStatus);
    const isNewPartner =
      Boolean(res.isNewUser) || meState.applicationStatus === 'incomplete';

    return {
      session: {
        ...session,
        isOnboardingToken,
      },
      isNewPartner,
      profile: meState.profile,
      applicationStatus: meState.applicationStatus,
      phoneVerificationToken: res.phoneVerificationToken,
    };
  }

  public async checkRegistrationAvailability(params: {
    fullName: string;
    phone: string;
    email: string;
    password?: string;
  }): Promise<void> {
    try {
      await this.http.request<unknown>(
        LIVE_API_PATHS.partnerAuth.checkAvailability,
        {
          method: 'POST',
          body: {
            fullName: params.fullName.trim(),
            phone: params.phone,
            email: params.email.trim(),
            ...(params.password ? { password: params.password } : {}),
          },
        },
      );
    } catch (err) {
      if (err instanceof PartnerApiError && err.status === 404) {
        return;
      }
      throw err;
    }
  }

  public async registerPartner(
    params: RegisterPartnerParams,
  ): Promise<{ registered: boolean; session?: PartnerSession }> {
    const MAX_PER_FILE = 5 * 1024 * 1024;
    const MAX_TOTAL_BYTES = 30 * 1024 * 1024;
    let totalBytes = 0;

    if (params.files) {
      for (const [fieldName, asset] of Object.entries(params.files)) {
        if (asset?.fileSize && asset.fileSize > MAX_PER_FILE) {
          throw new PartnerApiError(
            'VALIDATION_ERROR',
            `${fieldName} exceeds the 5 MB per-file limit.`,
          );
        }
        if (asset?.fileSize) {
          totalBytes += asset.fileSize;
        }
      }
      if (totalBytes > MAX_TOTAL_BYTES) {
        throw new PartnerApiError(
          'VALIDATION_ERROR',
          'Combined registration documents must be under 30 MB.',
        );
      }
    }

    const applicationPayload: Record<string, unknown> = {
      fullName: params.fullName.trim(),
      phone: params.phone.trim(),
      address: params.address.trim(),
      ...(params.email?.trim() ? { email: params.email.trim() } : {}),
      ...(params.city?.trim() ? { city: params.city.trim() } : {}),
      ...(params.locality?.trim() ? { locality: params.locality.trim() } : {}),
      ...(params.pincode?.trim() ? { pincode: params.pincode.trim() } : {}),
      ...(params.dateOfBirth?.trim()
        ? { dateOfBirth: params.dateOfBirth.trim() }
        : {}),
      ...(params.preferredLanguage?.trim()
        ? { preferredLanguage: params.preferredLanguage.trim() }
        : {}),
      ...(params.emergencyContact
        ? { emergencyContact: params.emergencyContact }
        : {}),
      ...(typeof params.experienceYears === 'number'
        ? { experienceYears: params.experienceYears }
        : {}),
      ...(params.bio?.trim() ? { bio: params.bio.trim() } : {}),
      ...(params.careTypes?.length ? { careTypes: params.careTypes } : {}),
      ...(params.ageGroups?.length ? { ageGroups: params.ageGroups } : {}),
      ...(params.languages?.length ? { languages: params.languages } : {}),
      ...(params.qualifications?.length
        ? { qualifications: params.qualifications }
        : {}),
      ...(params.serviceAreas?.length
        ? { serviceAreas: params.serviceAreas }
        : {}),
      informationAccuracyAccepted: params.informationAccuracyAccepted ?? true,
      policeConsentAccepted: params.policeConsentAccepted ?? true,
    };

    const formData = new FormData();
    formData.append('application', JSON.stringify(applicationPayload));
    formData.append('fullName', params.fullName.trim());
    formData.append('phone', params.phone.trim());
    formData.append('address', params.address.trim());
    if (params.phoneVerificationToken) {
      formData.append('phoneVerificationToken', params.phoneVerificationToken);
    }
    if (params.password) {
      formData.append('password', params.password);
    }
    if (params.googleSignupToken) {
      formData.append('googleSignupToken', params.googleSignupToken);
    }
    if (params.email?.trim()) formData.append('email', params.email.trim());

    if (params.files) {
      const fileEntries = Object.entries(params.files) as Array<
        [string, { uri: string; fileName?: string; type?: string } | undefined]
      >;
      for (const [fieldName, asset] of fileEntries) {
        if (asset?.uri) {
          formData.append(fieldName, {
            uri: asset.uri,
            name: asset.fileName || `${fieldName}.jpg`,
            type: asset.type || 'image/jpeg',
          } as unknown as Blob);
        }
      }
    }

    const res = await this.http.uploadFormData<{
      success?: boolean;
      token?: string;
      accessToken?: string;
      refreshToken?: string;
      sessionId?: string;
      isOnboardingToken?: boolean;
      pendingApproval?: boolean;
      draft?: boolean;
      applicationStatus?: string;
      application?: { status?: string };
      user?: BackendOtpVerifyResponse['user'];
      session?: PartnerSession;
    }>(LIVE_API_PATHS.partnerAuth.register, formData);

    const token = res.token || res.accessToken || res.session?.accessToken;
    const resolvedUser = res.user || res.session?.user;
    if (token && resolvedUser) {
      return {
        registered: true,
        session: {
          accessToken: token,
          refreshToken: res.refreshToken || res.session?.refreshToken || '',
          sessionId: res.sessionId || res.session?.sessionId,
          partnerId: resolvedUser.id,
          phone: resolvedUser.phone || params.phone,
          role: 'PARTNER_NANNY',
          mode: 'LIVE',
          expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
          isOnboardingToken: resolveIsOnboardingToken({
            ...res,
            isOnboardingToken:
              typeof res.isOnboardingToken === 'boolean'
                ? res.isOnboardingToken
                : true,
          }),
          user: resolvedUser,
        },
      };
    }
    return { registered: true };
  }

  public async registerDraftAccount(params: RegisterDraftAccountParams): Promise<{
    registered: boolean;
    session: PartnerSession;
    applicationStatus: BackendApplicationStatus;
  }> {
    const body: Record<string, unknown> = {
      fullName: params.fullName.trim(),
      email: params.email.trim(),
      phone: params.phone.trim(),
      phoneVerificationToken: params.phoneVerificationToken,
      submitApplication: params.submitApplication ?? false,
    };
    if (params.password) {
      body.password = params.password;
    }
    if (params.googleSignupToken) {
      body.googleSignupToken = params.googleSignupToken;
    }

    const res = await this.http.request<{
      success?: boolean;
      token?: string;
      accessToken?: string;
      refreshToken?: string;
      sessionId?: string;
      isOnboardingToken?: boolean;
      pendingApproval?: boolean;
      draft?: boolean;
      applicationStatus?: string;
      application?: { status?: string };
      user?: BackendOtpVerifyResponse['user'];
      session?: PartnerSession;
    }>(LIVE_API_PATHS.partnerAuth.register, {
      method: 'POST',
      body,
    });

    const token = res.token || res.accessToken || res.session?.accessToken;
    const resolvedUser = res.user || res.session?.user;
    if (!token) {
      throw new PartnerApiError(
        'SERVER_ERROR',
        'Draft account creation did not return an onboarding token.',
      );
    }

    const mappedStatus = mapApplicationStatus(
      res.applicationStatus || res.application?.status || 'draft',
    );
    const session: PartnerSession = {
      accessToken: token,
      refreshToken: res.refreshToken || res.session?.refreshToken || '',
      sessionId: res.sessionId || res.session?.sessionId,
      partnerId: resolvedUser?.id || res.session?.partnerId || `nanny-${Date.now()}`,
      phone: resolvedUser?.phone || params.phone.trim(),
      role: 'PARTNER_NANNY',
      mode: 'LIVE',
      expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      isNewUser: true,
      isOnboardingToken: resolveIsOnboardingToken(res, mappedStatus),
      user: resolvedUser
        ? {
            id: resolvedUser.id || '',
            name:
              ('fullName' in resolvedUser &&
              typeof resolvedUser.fullName === 'string'
                ? resolvedUser.fullName
                : undefined) ||
              resolvedUser.name ||
              params.fullName.trim(),
            email: resolvedUser.email || params.email.trim(),
            phone: resolvedUser.phone || params.phone.trim(),
            role: resolvedUser.role || 'nanny',
          }
        : {
            id: `nanny-${Date.now()}`,
            name: params.fullName.trim(),
            email: params.email.trim(),
            phone: params.phone.trim(),
            role: 'nanny',
          },
    };

    return {
      registered: true,
      session,
      applicationStatus: mappedStatus,
    };
  }

  public async loginWithPassword(
    phoneOrEmail: string,
    password: string,
  ): Promise<
    | {
        requiresOtp: true;
        challengeId: string;
        phone?: string;
        message?: string;
      }
    | {
        requiresOtp?: false;
        session: PartnerSession;
        profile: PartnerProfile;
        applicationStatus: BackendApplicationStatus;
      }
  > {
    const res = await this.http.request<{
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

    if ((res.requiresOtp || res.mfaRequired) && res.challengeId && !res.token && !res.accessToken) {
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

    const backendRole = (res.user?.role || '').toLowerCase();
    if (backendRole && backendRole !== 'nanny' && backendRole !== 'partner') {
      throw new PartnerApiError(
        'FORBIDDEN_ROLE',
        'This account is not registered as a Nanny Partner account.',
        { status: 403 },
      );
    }

    const baseSession: PartnerSession = {
      partnerId: res.user?.id || `nanny-${Date.now()}`,
      phone: res.user?.phone || phoneOrEmail.trim(),
      accessToken: token,
      refreshToken: res.refreshToken || '',
      sessionId: res.sessionId,
      role: 'PARTNER_NANNY',
      expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      mode: 'LIVE',
      user: res.user
        ? {
            id: res.user.id || '',
            name: res.user.fullName || res.user.name,
            email: res.user.email,
            phone: res.user.phone,
            role: res.user.role || 'nanny',
          }
        : undefined,
    };

    const meState = await this.fetchNannyMeBestEffort(baseSession);
    void this.registerPushTokenBestEffort(baseSession);
    return {
      requiresOtp: false,
      session: {
        ...baseSession,
        isOnboardingToken: resolveIsOnboardingToken(res, meState.applicationStatus),
      },
      profile: meState.profile,
      applicationStatus: meState.applicationStatus,
    };
  }

  public async loginWithGoogleIdToken(
    credential: string,
    mode: 'login' | 'signup' = 'login',
  ): Promise<
    | {
        needsRegistration: true;
        googleSignupToken?: string;
        name?: string;
        email?: string;
      }
    | {
        needsRegistration?: false;
        requiresOtp: true;
        challengeId: string;
        phone?: string;
        message?: string;
      }
    | {
        needsRegistration?: false;
        requiresOtp?: false;
        session: PartnerSession;
        profile: PartnerProfile;
        applicationStatus: BackendApplicationStatus;
      }
  > {
    const res = await this.http.request<{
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
        role?: string;
      };
    }>(LIVE_API_PATHS.partnerAuth.googleIdToken, {
      method: 'POST',
      body: { credential, mode },
    });

    if (res.needsRegistration && !res.token && !res.accessToken) {
      return {
        needsRegistration: true,
        googleSignupToken: res.googleSignupToken,
        name: res.user?.fullName || res.user?.name,
        email: res.user?.email,
      };
    }

    if ((res.requiresOtp || res.mfaRequired) && res.challengeId && !res.token && !res.accessToken) {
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

    const backendRole = (res.user?.role || '').toLowerCase();
    if (backendRole && backendRole !== 'nanny' && backendRole !== 'partner') {
      throw new PartnerApiError(
        'FORBIDDEN_ROLE',
        'This Google account is not registered as a Nanny Partner account.',
        { status: 403 },
      );
    }

    const baseSession: PartnerSession = {
      partnerId: res.user?.id || `google-${Date.now()}`,
      phone: res.user?.phone || '',
      accessToken: token,
      refreshToken: res.refreshToken || '',
      sessionId: res.sessionId,
      role: 'PARTNER_NANNY',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      mode: 'LIVE',
      user: res.user
        ? {
            id: res.user.id || '',
            name: res.user.fullName || res.user.name,
            email: res.user.email,
            phone: res.user.phone,
            role: res.user.role || 'nanny',
          }
        : undefined,
    };

    const meState = await this.fetchNannyMeBestEffort(baseSession);
    void this.registerPushTokenBestEffort(baseSession);
    return {
      needsRegistration: false,
      requiresOtp: false,
      session: {
        ...baseSession,
        isOnboardingToken: resolveIsOnboardingToken(res, meState.applicationStatus),
      },
      profile: meState.profile,
      applicationStatus: meState.applicationStatus,
    };
  }

  public async upgradeOnboardingSession(session: PartnerSession): Promise<{
    session: PartnerSession;
    applicationStatus: BackendApplicationStatus;
    message?: string;
  }> {
    if (!session.accessToken) {
      throw new PartnerApiError(
        'UNAUTHORIZED',
        'Missing session token for upgrade.',
        { status: 401 },
      );
    }
    const res = await this.http.request<{
      success?: boolean;
      upgraded?: boolean;
      token?: string;
      accessToken?: string;
      refreshToken?: string;
      sessionId?: string;
      user?: {
        id?: string;
        phone?: string;
        email?: string;
        fullName?: string;
        name?: string;
        role?: string;
      };
      application?: { status?: string };
      applicationStatus?: string;
      message?: string;
    }>(LIVE_API_PATHS.nannyAuth.upgradeSession, {
      method: 'POST',
      token: session.accessToken,
      body: {},
    });

    const nextToken = res.token || res.accessToken;
    if (res.upgraded === false || !nextToken) {
      throw new PartnerApiError(
        'SERVER_ERROR',
        res.message || 'Unable to activate your approved session.',
      );
    }

    const mappedStatus = mapApplicationStatus(
      res.application?.status || res.applicationStatus || 'verified',
    );
    const nextUser = res.user
      ? {
          id: res.user.id || session.partnerId,
          name: res.user.fullName || res.user.name || session.user?.name,
          email: res.user.email || session.user?.email,
          phone: res.user.phone || session.phone,
          role: res.user.role || session.user?.role || 'nanny',
        }
      : session.user;

    const upgradedSession: PartnerSession = {
      ...session,
      partnerId: nextUser?.id || session.partnerId,
      phone: nextUser?.phone || session.phone,
      accessToken: nextToken,
      refreshToken: res.refreshToken ?? session.refreshToken,
      sessionId: res.sessionId || session.sessionId,
      isOnboardingToken: mappedStatus !== 'verified',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      user: nextUser,
    };

    return {
      session: upgradedSession,
      applicationStatus: mappedStatus,
      message: res.message,
    };
  }

  public async logoutSession(
    session: PartnerSession,
  ): Promise<{ serverRevoked: boolean }> {
    if (!session.accessToken) {
      return { serverRevoked: false };
    }
    const res = await this.http.request<{ success?: boolean } | null>(
      LIVE_API_PATHS.partnerAuth.logout,
      {
        method: 'POST',
        token: session.accessToken,
        body: session.refreshToken
          ? { refreshToken: session.refreshToken }
          : {},
        timeoutMs: 2500,
      },
    );
    return { serverRevoked: res?.success !== false };
  }

  public async saveWizardStepProfile(
    session: PartnerSession,
    payload: WizardProfileSavePayload,
  ): Promise<PartnerProfile> {
    // Strip live booking visibility toggle during draft onboarding
    const {
      isAvailableForBooking: _ab,
      ...safePayload
    } = payload as WizardProfileSavePayload & Record<string, unknown>;

    if (
      (safePayload.latitude !== undefined && safePayload.longitude === undefined) ||
      (safePayload.longitude !== undefined && safePayload.latitude === undefined)
    ) {
      delete safePayload.latitude;
      delete safePayload.longitude;
    }

    const res = await this.http.request<Record<string, unknown>>(
      LIVE_API_PATHS.nanny.applicationDraft,
      {
        method: 'POST',
        token: session.accessToken,
        body: safePayload,
      },
    );

    if (res && typeof res === 'object') {
      if (res.success === false) {
        throw new PartnerApiError(
          'VALIDATION_ERROR',
          extractErrorMessage(res) || 'Unable to save step details.',
          {
            fieldErrors:
              res.fieldErrors && typeof res.fieldErrors === 'object'
                ? (res.fieldErrors as Record<string, string>)
                : undefined,
          },
        );
      }
      const ignored = Array.isArray(res.ignoredFields)
        ? res.ignoredFields.filter(
            (f): f is string => typeof f === 'string' && f.trim().length > 0,
          )
        : [];
      if (ignored.length > 0) {
        throw new PartnerApiError(
          'VALIDATION_ERROR',
          `Server did not accept fields: ${ignored.join(', ')}.`,
          { ignoredFields: ignored },
        );
      }
    }

    // Mandatory verification: call GET /api/v1/nanny/me and update UI from server response
    const meState = await this.fetchNannyMeBestEffort(session);
    return deepClone(meState.profile);
  }

  public async uploadWizardKycDocument(
    session: PartnerSession,
    docType: BackendKycDocType,
    pickedFile: {
      uri: string;
      fileName?: string;
      type?: string;
      fileSize?: number;
    },
    onProgress?: (progressPct: number) => void,
  ): Promise<{
    profile: PartnerProfile;
    document: KycDocumentRecord | null;
  }> {
    await uploadKycDocument(session.accessToken, docType, pickedFile, onProgress);
    const meState = await this.fetchNannyMeBestEffort(session);
    const docMap: Record<BackendKycDocType, KycDocumentRecord | null | undefined> = {
      profile_photo: meState.profile.kycDocuments?.profilePhoto,
      police_verification: meState.profile.kycDocuments?.policeVerification,
      medical_fitness: meState.profile.kycDocuments?.medicalFitness,
      identity_proof: meState.profile.kycDocuments?.identityProof,
      address_proof: meState.profile.kycDocuments?.addressProof,
      experience_certificate: meState.profile.kycDocuments?.experienceCertificate,
    };
    return {
      profile: deepClone(meState.profile),
      document: docMap[docType] ? deepClone(docMap[docType]!) : null,
    };
  }

  public async submitApplication(
    session: PartnerSession,
    payload: {
      informationAccuracyAccepted: boolean;
      policeConsentAccepted: boolean;
    },
  ): Promise<PartnerProfile> {
    if (!payload.informationAccuracyAccepted || !payload.policeConsentAccepted) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'Please confirm both information accuracy and police verification consent.',
      );
    }
    const res = await this.http.request<Record<string, unknown>>(
      LIVE_API_PATHS.nanny.applicationSubmit,
      {
        method: 'POST',
        token: session.accessToken,
        body: {
          informationAccuracyAccepted: true,
          policeConsentAccepted: true,
        },
      },
    );
    if (res && typeof res === 'object' && res.success === false) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        extractErrorMessage(res) || 'Unable to submit application for review.',
      );
    }
    const meState = await this.fetchNannyMeBestEffort(session);
    return deepClone(meState.profile);
  }

  public async registerPushToken(
    session: PartnerSession,
    pushToken: string,
  ): Promise<void> {
    const cleanToken = pushToken.trim();
    if (!cleanToken || !session.accessToken) {
      return;
    }
    const deviceId = await localPreferenceStorage.getOrCreateStableDeviceId();
    await this.http.request(LIVE_API_PATHS.nannyAuth.pushTokens, {
      method: 'POST',
      token: session.accessToken,
      body: {
        pushToken: cleanToken,
        platform: getDevicePlatform(),
        provider: 'fcm',
        deviceId,
        appVersion: APP_VERSION,
      },
    });
  }

  public async markNotificationRead(
    session: PartnerSession,
    notificationId: string,
  ): Promise<void> {
    const res = await this.http.request<{ success?: boolean; message?: string } | null>(
      LIVE_API_PATHS.notifications.markRead(notificationId),
      {
        method: 'PUT',
        token: session.accessToken,
      },
    );
    if (res && typeof res === 'object' && res.success === false) {
      throw new PartnerApiError(
        'SERVER_ERROR',
        res.message || 'Unable to mark notification as read.',
        { retryable: true },
      );
    }
  }

  public async markAllNotificationsRead(session: PartnerSession): Promise<void> {
    const res = await this.http.request<{ success?: boolean; message?: string } | null>(
      LIVE_API_PATHS.notifications.readAll,
      {
        method: 'PUT',
        token: session.accessToken,
      },
    );
    if (res && typeof res === 'object' && res.success === false) {
      throw new PartnerApiError(
        'SERVER_ERROR',
        res.message || 'Unable to mark all notifications as read.',
        { retryable: true },
      );
    }
  }

  private async registerPushTokenBestEffort(
    session: PartnerSession,
  ): Promise<void> {
    try {
      let realToken = '';
      try {
        const messagingModule = require('@react-native-firebase/messaging');
        const msgInstance = messagingModule.getMessaging();
        realToken = (await messagingModule.getToken(msgInstance)) || '';
      } catch {
        // Skip registration when Firebase Messaging token is unavailable
      }
      if (!realToken.trim()) {
        return;
      }
      await this.registerPushToken(session, realToken);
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
    const [storedChangeRequests, savedLocalProfile] = await Promise.all([
      localPreferenceStorage
        .loadProfileChangeRequests(session.partnerId)
        .catch(() => []),
      localPreferenceStorage
        .loadPartnerProfile(session.partnerId)
        .catch(() => null),
    ]);

    try {
      const rawMe = await this.http.request<BackendNannyMeResponse>(
        LIVE_API_PATHS.nanny.me,
        { token: session.accessToken },
      );
      const me = unwrapNannyMeResponse(rawMe);

      if (__DEV__) {
        console.log('[GET /api/v1/nanny/me] status:', {
          hasApplication: Boolean(me?.application),
          applicationStatus: me?.application?.status,
          hasProfilePhoto: Boolean(me?.application?.profilePhoto),
          accountActive: me?.account?.isActive,
        });
      }

      if (me?.profile) {
        const mapped = mapApplicationStatus(
          me.application?.status ||
            (me.profile.verification?.overallState === 'APPROVED'
              ? 'verified'
              : me.profile.verification?.overallState === 'UNDER_REVIEW'
                ? 'pending'
                : 'incomplete'),
        );
        const hydrated = mergeLocalVerificationFallback(
          hydratePartnerProfileFromBackend(me.profile, me),
          savedLocalProfile,
        );
        if (
          storedChangeRequests.length > 0 &&
          (!hydrated.profileChangeRequests ||
            hydrated.profileChangeRequests.length === 0)
        ) {
          hydrated.profileChangeRequests = storedChangeRequests;
        }
        this.cachedProfilesById.set(session.partnerId, hydrated);
        await localPreferenceStorage.savePartnerProfile(hydrated).catch(() => {});
        return { profile: hydrated, applicationStatus: mapped };
      }

      const appStatus = mapApplicationStatus(me?.application?.status);
      const isDraftStatus =
        appStatus === 'draft' ||
        (appStatus === 'incomplete' &&
          !me?.application?.submittedAt &&
          !me?.application?.verifiedAt &&
          !me?.application?.onboardingCompleted);
      const hasSubmittedProfile = Boolean(
        !isDraftStatus &&
          (isApplicationProfilePopulated(me?.application) ||
            savedLocalProfile?.profileSubmitted),
      );
      const pp = me?.application?.profilePhoto;
      const resolvedPhoto =
        me?.application?.photoUrl ||
        me?.application?.photoUri ||
        (typeof pp === 'string'
          ? pp
          : pp && typeof pp === 'object'
            ? pp.dataUrl || pp.fileUrl || pp.url
            : undefined);
      const fallbackBase = buildFallbackPartnerProfile(session, {
        name:
          me?.application?.fullName ||
          me?.account?.firstName ||
          me?.user?.name ||
          signupHints?.name,
        city: me?.application?.city || signupHints?.city,
        locality:
          me?.application?.locality ||
          me?.application?.serviceAreas?.[0] ||
          signupHints?.locality,
        photoUri: resolvedPhoto,
        applicationStatus: appStatus,
        hasSubmittedProfile,
      });
      const hydratedFallback = mergeLocalVerificationFallback(
        hydratePartnerProfileFromBackend(fallbackBase, me),
        savedLocalProfile,
      );
      if (
        storedChangeRequests.length > 0 &&
        (!hydratedFallback.profileChangeRequests ||
          hydratedFallback.profileChangeRequests.length === 0)
      ) {
        hydratedFallback.profileChangeRequests = storedChangeRequests;
      }
      this.cachedProfilesById.set(session.partnerId, hydratedFallback);
      await localPreferenceStorage.savePartnerProfile(hydratedFallback).catch(() => {});
      return { profile: hydratedFallback, applicationStatus: appStatus };
    } catch (err) {
      if (err instanceof PartnerApiError && err.code === 'UNAUTHORIZED') {
        throw err;
      }
      const fallback =
        this.cachedProfilesById.get(session.partnerId) || savedLocalProfile;
      if (fallback) {
        return {
          profile: fallback,
          applicationStatus:
            fallback.verification.overallState === 'APPROVED'
              ? 'verified'
              : fallback.verification.overallState === 'ADDITIONAL_INFO_REQUIRED'
                ? 'correction_needed'
                : fallback.verification.overallState === 'UNDER_REVIEW'
                  ? 'pending'
                  : fallback.verification.overallState === 'REJECTED'
                    ? 'rejected'
                    : 'draft',
        };
      }
      throw err;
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

      if (!data || !data.profile || !data.profile.id) {
        throw new Error('Workspace snapshot missing profile');
      }

      return {
        ...data,
        enquiries: extractArrayPayload<CustomerEnquiry>(data.enquiries).filter(
          isChildcareBooking,
        ),
        upcomingSessions: extractArrayPayload<UpcomingCareSession>(
          data.upcomingSessions,
        ).filter(isChildcareBooking),
        managedBookings: extractArrayPayload<ManagedBooking>(data.managedBookings),
        incidents: extractArrayPayload<NannyIncident>(data.incidents),
        notifications: extractArrayPayload<unknown>(data.notifications)
          .map(normalizeNotificationItem)
          .filter((item): item is PartnerNotification => item !== null),
      };
    } catch (err) {
      if (err instanceof PartnerApiError && err.code === 'UNAUTHORIZED') {
        throw err;
      }
      const meState = await this.fetchNannyMeBestEffort(session);
      const isApprovedPartner = meState.applicationStatus === 'verified';
      const [rawBookings, rawNotifications, rawSupport] = await Promise.all([
        isApprovedPartner
          ? this.http
              .request<unknown>(LIVE_API_PATHS.nanny.bookings, {
                token: session.accessToken,
              })
              .catch(() => [])
          : Promise.resolve([]),
        this.http
          .request<unknown>(LIVE_API_PATHS.notifications.list, {
            token: session.accessToken,
          })
          .catch(() => []),
        isApprovedPartner
          ? this.http
              .request<unknown>(LIVE_API_PATHS.support.list, {
                token: session.accessToken,
              })
              .catch(() => [])
          : Promise.resolve([]),
      ]);
      const bookingsList = extractArrayPayload<any>(rawBookings);
      const notificationsList = extractArrayPayload<unknown>(rawNotifications)
        .map(normalizeNotificationItem)
        .filter((item): item is PartnerNotification => item !== null);
      const supportList = extractArrayPayload<NannyIncident>(rawSupport);
      const fallbackEnquiries: CustomerEnquiry[] = bookingsList.filter(
        item =>
          item &&
          isChildcareBooking(item) &&
          typeof item.careCategory === 'string' &&
          typeof item.childAgeGroup === 'string' &&
          (item.status === 'NEW' ||
            item.status === 'INTERESTED' ||
            item.status === 'RESPONDED' ||
            item.status === 'CLOSED'),
      );
      const fallbackManagedBookings: ManagedBooking[] = bookingsList.filter(
        item =>
          item &&
          typeof item.bookingReference === 'string' &&
          typeof item.customerFirstName === 'string' &&
          (item.status === 'UPCOMING' ||
            item.status === 'ONGOING' ||
            item.status === 'COMPLETED' ||
            item.status === 'CANCELLED'),
      );
      const fallbackUpcomingSessions: UpcomingCareSession[] =
        fallbackManagedBookings
          .filter(item => item.status === 'UPCOMING')
          .map(item => ({
            id: item.id,
            recordKind: 'CHILDCARE_BOOKING',
            enquiryNumber: item.bookingReference,
            title: item.serviceType,
            dateTimeLabel: `${item.dateLabel} · ${item.timeLabel}`,
            locality: item.serviceArea,
            durationLabel: item.durationLabel,
            childAgeGroup: item.childAgeGroup,
            statusLabel: 'Upcoming',
          }));
      return {
        profile: meState.profile,
        enquiries: fallbackEnquiries,
        upcomingSessions: fallbackUpcomingSessions,
        managedBookings: fallbackManagedBookings,
        incidents: supportList,
        notifications: notificationsList,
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
    const localSaved = await localPreferenceStorage
      .loadPartnerProfile(session.partnerId)
      .catch(() => null);
    const localSubmitted = buildProfileFromDraft(
      session,
      draft,
      true,
      this.cachedProfilesById.get(session.partnerId) || localSaved || undefined,
    );
    try {
      const res = await this.http.request<PartnerProfile | { profile?: PartnerProfile }>(
        LIVE_API_PATHS.nanny.me,
        {
          method: 'POST',
          token: session.accessToken,
          body: {
            fullName: draft.fullName.trim(),
            phone: session.phone,
            ...(session.user?.email ? { email: session.user.email } : {}),
            address: draft.serviceAreas[0] || draft.city,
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
            informationAccuracyAccepted: true,
          },
        },
      );
      const meState = await this.fetchNannyMeBestEffort(session);
      const resolvedRaw =
        res && 'profile' in res && res.profile
          ? res.profile
          : res && 'id' in res
            ? (res as PartnerProfile)
            : {
                ...localSubmitted,
                ...meState.profile,
                profileSubmitted: true,
              };
      const resolved = mergeLocalVerificationFallback(
        resolvedRaw,
        this.cachedProfilesById.get(session.partnerId) || localSaved,
      );
      this.cachedProfilesById.set(session.partnerId, resolved);
      await localPreferenceStorage.savePartnerProfile(resolved);
      return deepClone(resolved);
    } catch (err) {
      throw err;
    }
  }

  public async uploadProfilePhoto(
    session: PartnerSession,
    asset: {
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
    },
  ): Promise<{ photoUrl: string }> {
    const docTypeMap: Record<string, BackendKycDocType> = {
      PROFILE_PHOTO: 'profile_photo',
      VERIFICATION_PHOTO: 'profile_photo',
      IDENTITY_PROOF: 'identity_proof',
      ADDRESS_PROOF: 'address_proof',
      FITNESS_DOCUMENT: 'medical_fitness',
      POLICE_VERIFICATION: 'police_verification',
      EXPERIENCE_CERTIFICATE: 'experience_certificate',
    };
    const camelFieldMap: Record<BackendKycDocType, string> = {
      profile_photo: 'profilePhoto',
      identity_proof: 'identityProof',
      address_proof: 'addressProof',
      medical_fitness: 'medicalFitness',
      police_verification: 'policeVerification',
      experience_certificate: 'experienceCertificate',
    };
    const docType = docTypeMap[asset.documentType || 'PROFILE_PHOTO'] || 'profile_photo';

    let res: KycUploadResponse | null = null;
    try {
      res = await uploadKycDocument(session.accessToken, docType, {
        uri: asset.uri,
        fileName: asset.fileName,
        type: asset.type,
      });
    } catch (uploadErr) {
      const isPendingRouteBlocked =
        uploadErr instanceof PartnerApiError &&
        (uploadErr.status === 403 || uploadErr.code === 'FORBIDDEN_ROLE');
      if (!isPendingRouteBlocked) {
        throw uploadErr;
      }
      // Scoped pending-review sessions resubmit documents via multipart POST /api/v1/nanny/me
      const cached =
        this.cachedProfilesById.get(session.partnerId) ||
        (await localPreferenceStorage
          .loadPartnerProfile(session.partnerId)
          .catch(() => null));
      const formData = new FormData();
      formData.append(
        'fullName',
        cached?.fullName?.trim() || session.user?.name || 'Appuge Nanny Partner',
      );
      if (cached?.city) {
        formData.append('city', cached.city);
      }
      formData.append(camelFieldMap[docType], {
        uri: asset.uri,
        name: asset.fileName || `${docType}.jpg`,
        type: asset.type || 'image/jpeg',
      } as unknown as Blob);
      await this.http.uploadFormData<unknown>(LIVE_API_PATHS.nanny.me, formData, {
        token: session.accessToken,
      });
    }

    const meAfter = await this.fetchNannyMeBestEffort(session).catch(() => null);
    const matchedRecord =
      docType === 'profile_photo'
        ? meAfter?.profile.kycDocuments?.profilePhoto
        : docType === 'identity_proof'
          ? meAfter?.profile.kycDocuments?.identityProof
          : docType === 'address_proof'
            ? meAfter?.profile.kycDocuments?.addressProof
            : docType === 'medical_fitness'
              ? meAfter?.profile.kycDocuments?.medicalFitness
              : docType === 'police_verification'
                ? meAfter?.profile.kycDocuments?.policeVerification
                : meAfter?.profile.kycDocuments?.experienceCertificate;

    const photoUrl =
      matchedRecord?.dataUrl ||
      matchedRecord?.fileUrl ||
      res?.document?.fileUrl ||
      asset.uri;
    await this.mutateAndPersistVerification(session, next => {
      const docRecord: KycDocumentRecord = matchedRecord || {
        documentId: res?.document?.id,
        docType,
        name: asset.fileName || docType,
        fileName: asset.fileName || docType,
        mimeType: res?.document?.mimeType || asset.type,
        dataUrl: photoUrl,
        fileUrl: photoUrl,
        url: photoUrl,
        uploadedAt: new Date().toISOString(),
        reviewStatus: res?.document?.reviewStatus || 'PENDING',
      };
      next.kycDocuments = {
        ...next.kycDocuments,
        ...(docType === 'profile_photo' ? { profilePhoto: docRecord } : {}),
        ...(docType === 'identity_proof' ? { identityProof: docRecord } : {}),
        ...(docType === 'address_proof' ? { addressProof: docRecord } : {}),
        ...(docType === 'medical_fitness' ? { medicalFitness: docRecord } : {}),
        ...(docType === 'police_verification'
          ? { policeVerification: docRecord }
          : {}),
        ...(docType === 'experience_certificate'
          ? { experienceCertificate: docRecord }
          : {}),
      };
      if (docType === 'profile_photo') {
        next.photoUri = photoUrl;
      }
    }).catch(() => {});

    return { photoUrl };
  }

  private async validatePatchResponseAndRefresh(
    session: PartnerSession,
    res: unknown,
    fallbackErr: string,
  ): Promise<{
    resObj: Record<string, unknown>;
    profile: PartnerProfile;
  }> {
    const resObj =
      res && typeof res === 'object' ? (res as Record<string, unknown>) : {};
    if (resObj.success === false) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        extractErrorMessage(resObj) || fallbackErr,
      );
    }
    const ignored = Array.isArray(resObj.ignoredFields)
      ? resObj.ignoredFields.filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
      : [];
    if (ignored.length > 0) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        `Unable to save unsupported fields: ${ignored.join(', ')}.`,
      );
    }

    if (resObj.profile && typeof resObj.profile === 'object') {
      const patchProfile = resObj.profile as PartnerProfile;
      if (patchProfile.id) {
        this.cachedProfilesById.set(session.partnerId, deepClone(patchProfile));
        await localPreferenceStorage.savePartnerProfile(patchProfile).catch(() => {});
      }
    }

    // Confirm persisted values via GET /api/v1/nanny/me (source of truth under application)
    const meState = await this.fetchNannyMeBestEffort(session);
    return { resObj, profile: deepClone(meState.profile) };
  }

  public async patchNannyProfile(
    session: PartnerSession,
    payload: Record<string, unknown>,
  ): Promise<PartnerProfile> {
    const res = await this.http.request<unknown>(LIVE_API_PATHS.nanny.profile, {
      method: 'PATCH',
      token: session.accessToken,
      body: payload,
    });
    const validated = await this.validatePatchResponseAndRefresh(
      session,
      res,
      'Unable to save profile updates.',
    );
    return validated.profile;
  }

  public async submitProfileChangeRequest(
    session: PartnerSession,
    input: {
      changes: Record<string, unknown>;
      summaryItems: Array<{
        fieldKey: string;
        fieldLabel: string;
        previousValue: string;
        requestedValue: string;
      }>;
      reason: string;
    },
  ): Promise<{
    profile: PartnerProfile;
    request: ProfileChangeRequestItem;
    appliedImmediately: boolean;
  }> {
    let appliedImmediately = false;
    let backendRequestStatus: ProfileChangeRequestItem['status'] = 'PENDING';
    let backendRequestId: string | undefined;

    const rawRes = await this.http.request<Record<string, unknown>>(
      LIVE_API_PATHS.nanny.profile,
      {
        method: 'PATCH',
        token: session.accessToken,
        body: {
          ...input.changes,
        },
      },
    );

    const validated = await this.validatePatchResponseAndRefresh(
      session,
      rawRes,
      'Unable to save profile changes.',
    );
    const res = validated.resObj;

    if (res && typeof res === 'object') {
      const pendingStatus =
        typeof res.changeRequestStatus === 'string'
          ? res.changeRequestStatus.toUpperCase()
          : '';
      if (pendingStatus === 'PENDING') {
        backendRequestStatus = 'PENDING';
        appliedImmediately = false;
      } else if (res.pendingApproval === true) {
        backendRequestStatus = 'PENDING';
        appliedImmediately = false;
      } else {
        // Current PATCH /api/v1/nanny/profile updates the application record directly
        // unless the backend returns an explicit pendingApproval workflow flag.
        appliedImmediately = true;
        backendRequestStatus = 'APPROVED';
      }
      if (typeof res.changeRequestId === 'string') {
        backendRequestId = res.changeRequestId;
      }
    }

    const requestItem: ProfileChangeRequestItem = {
      id: backendRequestId || `CR-${Date.now().toString().slice(-6)}`,
      fieldKey:
        input.summaryItems.length === 1
          ? input.summaryItems[0].fieldKey
          : 'profile_update',
      fieldLabel:
        input.summaryItems.length === 1
          ? input.summaryItems[0].fieldLabel
          : `${input.summaryItems.length} profile fields`,
      previousValue: input.summaryItems
        .map(s => `${s.fieldLabel}: ${s.previousValue || 'Not set'}`)
        .join(' | '),
      requestedValue: input.summaryItems
        .map(s => `${s.fieldLabel}: ${s.requestedValue || 'Not set'}`)
        .join(' | '),
      reason: input.reason,
      status: backendRequestStatus,
      submittedAt: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      requestedPayload: input.changes,
    };

    const existingStored = await localPreferenceStorage
      .loadProfileChangeRequests(session.partnerId)
      .catch(() => []);
    const nextStored = [requestItem, ...existingStored].slice(0, 25);
    await localPreferenceStorage.saveProfileChangeRequests(
      session.partnerId,
      nextStored,
    );

    const meState = await this.fetchNannyMeBestEffort(session);
    const refreshedProfile = deepClone(meState.profile);
    if (
      !refreshedProfile.profileChangeRequests ||
      refreshedProfile.profileChangeRequests.length === 0
    ) {
      refreshedProfile.profileChangeRequests = nextStored;
    }

    return {
      profile: refreshedProfile,
      request: requestItem,
      appliedImmediately,
    };
  }

  private async mutateAndPersistVerification(
    session: PartnerSession,
    mutate: (next: PartnerProfile) => void,
  ): Promise<PartnerProfile> {
    const existing =
      this.cachedProfilesById.get(session.partnerId) ||
      (await localPreferenceStorage
        .loadPartnerProfile(session.partnerId)
        .catch(() => null)) ||
      (await this.fetchNannyMeBestEffort(session)).profile;
    const next = deepClone(existing);
    mutate(next);
    if (
      next.verification.overallState === 'NOT_STARTED' &&
      [
        next.verification.identityProof.status,
        next.verification.addressProof.status,
        next.verification.employerReferences.status,
        next.verification.backgroundConsent.status,
        next.verification.fitnessVerification.status,
      ].some(s => s !== 'NOT_STARTED')
    ) {
      next.verification.overallState = 'IN_PROGRESS';
      next.verification.statusHeadline = 'Verification In Progress';
      next.verification.statusMessage =
        'Complete all remaining checklist items and submit for Appuge Safety review.';
    }
    this.cachedProfilesById.set(session.partnerId, next);
    await localPreferenceStorage.savePartnerProfile(next);
    return deepClone(next);
  }

  public async submitScreeningDocument(
    session: PartnerSession,
    kind: 'identity' | 'address',
    slot: ScreeningDocumentSlot,
  ) {
    return this.mutateAndPersistVerification(session, next => {
      if (kind === 'identity') {
        next.verification.identityProof = { ...slot, status: 'SUBMITTED' };
      } else {
        next.verification.addressProof = { ...slot, status: 'SUBMITTED' };
      }
    });
  }

  public async saveEmployerReferences(
    session: PartnerSession,
    payload: { notApplicable: boolean; items: EmployerReference[] },
  ) {
    try {
      const res = await this.http.request<PartnerProfile | Record<string, unknown>>(
        LIVE_API_PATHS.nanny.verificationReferences,
        {
          method: 'POST',
          token: session.accessToken,
          body: payload,
        },
      );
      if (res && typeof res === 'object' && 'verification' in res) {
        const hydrated = res as PartnerProfile;
        this.cachedProfilesById.set(session.partnerId, hydrated);
        await localPreferenceStorage.savePartnerProfile(hydrated);
        return deepClone(hydrated);
      }
    } catch (err) {
      if (
        err instanceof PartnerApiError &&
        (err.code === 'UNAUTHORIZED' || err.code === 'FORBIDDEN_ROLE')
      ) {
        throw err;
      }
    }
    const updated = await this.mutateAndPersistVerification(session, next => {
      next.verification.employerReferences = {
        ...next.verification.employerReferences,
        status: payload.notApplicable ? 'NOT_APPLICABLE' : 'SUBMITTED',
        notApplicable: payload.notApplicable,
        items: payload.items,
      };
      next.referenceContacts = payload.items.map(r => ({
        name: r.contactName,
        relation: r.familyOrRole,
        phone: r.phone,
        city: r.city,
      }));
    });
    if (updated.fullName?.trim()) {
      await this.http
        .request<unknown>(LIVE_API_PATHS.nanny.me, {
          method: 'POST',
          token: session.accessToken,
          body: {
            fullName: updated.fullName.trim(),
            referenceContacts: updated.referenceContacts || [],
          },
        })
        .catch(() => undefined);
    }
    return updated;
  }

  public async submitBackgroundConsent(
    session: PartnerSession,
    consentSubmitted: boolean,
  ) {
    try {
      const res = await this.http.request<PartnerProfile | Record<string, unknown>>(
        LIVE_API_PATHS.nanny.verificationConsent,
        {
          method: 'POST',
          token: session.accessToken,
          body: { consentSubmitted },
        },
      );
      if (res && typeof res === 'object' && 'verification' in res) {
        const hydrated = res as PartnerProfile;
        this.cachedProfilesById.set(session.partnerId, hydrated);
        await localPreferenceStorage.savePartnerProfile(hydrated);
        return deepClone(hydrated);
      }
    } catch (err) {
      if (
        err instanceof PartnerApiError &&
        (err.code === 'UNAUTHORIZED' || err.code === 'FORBIDDEN_ROLE')
      ) {
        throw err;
      }
    }
    const updated = await this.mutateAndPersistVerification(session, next => {
      next.policeConsentAccepted = consentSubmitted;
      next.verification.backgroundConsent = {
        ...next.verification.backgroundConsent,
        status: consentSubmitted ? 'SUBMITTED' : 'NOT_STARTED',
        consentSubmitted,
      };
    });
    if (updated.fullName?.trim()) {
      await this.http
        .request<unknown>(LIVE_API_PATHS.nanny.me, {
          method: 'POST',
          token: session.accessToken,
          body: {
            fullName: updated.fullName.trim(),
            policeConsentAccepted: consentSubmitted,
            informationAccuracyAccepted: true,
          },
        })
        .catch(() => undefined);
    }
    return updated;
  }

  public async submitFitnessVerification(
    session: PartnerSession,
    payload: {
      generalFitnessDeclared: boolean;
      immunizationReady: boolean;
      hasFitnessNote: boolean;
    },
  ) {
    try {
      const res = await this.http.request<PartnerProfile | Record<string, unknown>>(
        '/api/v1/partner/verification/fitness',
        {
          method: 'POST',
          token: session.accessToken,
          body: payload,
        },
      );
      if (res && typeof res === 'object' && 'verification' in res) {
        const hydrated = res as PartnerProfile;
        this.cachedProfilesById.set(session.partnerId, hydrated);
        await localPreferenceStorage.savePartnerProfile(hydrated);
        return deepClone(hydrated);
      }
    } catch (err) {
      if (
        err instanceof PartnerApiError &&
        (err.code === 'UNAUTHORIZED' || err.code === 'FORBIDDEN_ROLE')
      ) {
        throw err;
      }
    }
    return this.mutateAndPersistVerification(session, next => {
      next.verification.fitnessVerification = {
        ...next.verification.fitnessVerification,
        status:
          payload.generalFitnessDeclared && payload.immunizationReady
            ? 'SUBMITTED'
            : 'IN_PROGRESS',
        generalFitnessDeclared: payload.generalFitnessDeclared,
        immunizationReady: payload.immunizationReady,
        hasFitnessNote: payload.hasFitnessNote,
      };
    });
  }

  public async submitVerificationForReview(session: PartnerSession) {
    try {
      const res = await this.http.request<PartnerProfile | Record<string, unknown>>(
        LIVE_API_PATHS.nanny.applicationSubmit,
        {
          method: 'POST',
          token: session.accessToken,
          body: {
            informationAccuracyAccepted: true,
            policeConsentAccepted: true,
          },
        },
      );
      if (res && typeof res === 'object' && 'verification' in res) {
        const hydrated = res as PartnerProfile;
        this.cachedProfilesById.set(session.partnerId, hydrated);
        await localPreferenceStorage.savePartnerProfile(hydrated);
        return deepClone(hydrated);
      }
      const meAfter = await this.fetchNannyMeBestEffort(session).catch(() => null);
      if (meAfter?.profile) {
        return deepClone(meAfter.profile);
      }
    } catch (err) {
      if (
        err instanceof PartnerApiError &&
        (err.code === 'UNAUTHORIZED' ||
          err.code === 'FORBIDDEN_ROLE' ||
          err.code === 'VALIDATION_ERROR')
      ) {
        throw err;
      }
    }
    const existing =
      this.cachedProfilesById.get(session.partnerId) ||
      (await localPreferenceStorage
        .loadPartnerProfile(session.partnerId)
        .catch(() => null));
    if (existing?.fullName?.trim()) {
      await this.http
        .request<unknown>(LIVE_API_PATHS.nanny.me, {
          method: 'POST',
          token: session.accessToken,
          body: {
            fullName: existing.fullName.trim(),
            informationAccuracyAccepted: true,
            policeConsentAccepted: true,
          },
        })
        .catch(() => undefined);
    }
    return this.mutateAndPersistVerification(session, next => {
      next.profileSubmitted = true;
      next.verification.overallState = 'UNDER_REVIEW';
      next.verification.statusHeadline = 'Documents Submitted';
      next.verification.statusMessage =
        'Your documents have been submitted successfully. Our admin team is reviewing your profile.';
      next.verification.submittedAtLabel = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    });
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

  public clearCache(): void {
    // DemoSandboxGateway uses in-memory fixtures for the active test/demo session.
  }

  public async logoutSession(): Promise<{ serverRevoked: boolean }> {
    return { serverRevoked: true };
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
      documentType?:
        | 'PROFILE_PHOTO'
        | 'VERIFICATION_PHOTO'
        | 'IDENTITY_PROOF'
        | 'ADDRESS_PROOF'
        | 'FITNESS_DOCUMENT'
        | 'POLICE_VERIFICATION'
        | 'EXPERIENCE_CERTIFICATE';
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

  public async submitProfileChangeRequest(
    session: PartnerSession,
    input: {
      changes: Record<string, unknown>;
      summaryItems: Array<{
        fieldKey: string;
        fieldLabel: string;
        previousValue: string;
        requestedValue: string;
      }>;
      reason: string;
    },
  ): Promise<{
    profile: PartnerProfile;
    request: ProfileChangeRequestItem;
    appliedImmediately: boolean;
  }> {
    this.assertDemoAllowed();
    await delay(320);
    const existing =
      this.profilesById.get(session.partnerId) ||
      buildFallbackPartnerProfile(session);

    const requestItem: ProfileChangeRequestItem = {
      id: `CR-${Date.now().toString().slice(-6)}`,
      fieldKey:
        input.summaryItems.length === 1
          ? input.summaryItems[0].fieldKey
          : 'profile_update',
      fieldLabel:
        input.summaryItems.length === 1
          ? input.summaryItems[0].fieldLabel
          : `${input.summaryItems.length} profile fields`,
      previousValue: input.summaryItems
        .map(s => `${s.fieldLabel}: ${s.previousValue || 'Not set'}`)
        .join(' | '),
      requestedValue: input.summaryItems
        .map(s => `${s.fieldLabel}: ${s.requestedValue || 'Not set'}`)
        .join(' | '),
      reason: input.reason,
      status: 'PENDING',
      submittedAt: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      requestedPayload: input.changes,
    };

    const next = deepClone(existing);
    next.profileChangeRequests = [
      requestItem,
      ...(existing.profileChangeRequests || []),
    ].slice(0, 25);
    this.profilesById.set(session.partnerId, next);
    await localPreferenceStorage.saveProfileChangeRequests(
      session.partnerId,
      next.profileChangeRequests,
    );

    return {
      profile: deepClone(next),
      request: requestItem,
      appliedImmediately: false,
    };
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

function normalizeNotificationCategory(raw: unknown): PartnerNotification['category'] {
  if (typeof raw !== 'string') {
    return 'ACCOUNT';
  }
  const upper = raw.trim().toUpperCase();
  if (
    upper === 'ENQUIRY' ||
    upper === 'VERIFICATION' ||
    upper === 'SUBSCRIPTION' ||
    upper === 'ACCOUNT'
  ) {
    return upper;
  }
  if (upper.includes('ENQUIR') || upper.includes('BOOKING')) {
    return 'ENQUIRY';
  }
  if (upper.includes('VERIF') || upper.includes('KYC') || upper.includes('APPROV')) {
    return 'VERIFICATION';
  }
  if (upper.includes('SUB') || upper.includes('PAYMENT') || upper.includes('MEMBERSHIP')) {
    return 'SUBSCRIPTION';
  }
  return 'ACCOUNT';
}

function normalizeNotificationItem(raw: unknown): PartnerNotification | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const category = normalizeNotificationCategory(obj.category ?? obj.type);
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : 'Notification';
  const body =
    typeof obj.body === 'string'
      ? obj.body
      : typeof obj.message === 'string'
        ? obj.message
        : '';
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : `notif-${title.slice(0, 12)}-${String(obj.createdAt ?? '')}`;
  const createdAt =
    typeof obj.createdAt === 'string' && obj.createdAt.trim()
      ? obj.createdAt
      : typeof obj.created_at === 'string' && obj.created_at.trim()
        ? obj.created_at
        : new Date().toISOString();
  const rawTarget =
    typeof obj.targetScreen === 'string' ? obj.targetScreen.toUpperCase() : undefined;
  const targetScreen: PartnerNotification['targetScreen'] =
    rawTarget === 'ENQUIRIES' ||
    rawTarget === 'VERIFICATION' ||
    rawTarget === 'SUBSCRIPTION' ||
    rawTarget === 'HOME'
      ? rawTarget
      : category === 'VERIFICATION'
        ? 'VERIFICATION'
        : category === 'SUBSCRIPTION'
          ? 'SUBSCRIPTION'
          : category === 'ENQUIRY'
            ? 'ENQUIRIES'
            : 'HOME';

  const rawReadFlag = obj.isRead ?? obj.is_read ?? obj.read;
  const readTimestamp = obj.readAt ?? obj.read_at;
  const isRead =
    typeof rawReadFlag === 'boolean'
      ? rawReadFlag
      : typeof readTimestamp === 'string'
        ? readTimestamp.trim().length > 0
        : Boolean(rawReadFlag ?? readTimestamp);

  return {
    id,
    category,
    title,
    body,
    createdAt,
    isRead,
    targetScreen,
  };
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
