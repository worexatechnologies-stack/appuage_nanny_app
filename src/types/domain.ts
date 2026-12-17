/**
 * Appuge Nanny Partner — Authoritative Domain Contracts
 *
 * Covers the complete partner product lifecycle:
 * 1. Welcome, Mobile + 6-digit OTP Authentication
 * 2. Guided 7-step Professional Profile Creation & Draft Persistence
 * 3. Security & Verification Centre (8 backend states + 5 screening items)
 * 4. 6-state Smart Home Workspace
 * 5. Curated Customer Enquiries (New, Interested, Responded, Closed)
 * 6. Visual Availability, Weekly Schedule, Localities & Expected Rates
 * 7. Appuge Partner Membership (₹29/month) Checkout, Verification & History
 * 8. Categorized Notifications with deep screen routing
 */

export type PartnerRole = 'PARTNER_NANNY';

export type AdditionalServiceType =
  | 'COOKING_ASSISTANCE'
  | 'LIGHT_HOUSEKEEPING';

export type AdditionalServiceApprovalStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'UNAVAILABLE';

export interface AdditionalServicePreference {
  enabled: boolean;
  experience?: string;
  details?: string;
  notes?: string;
  approvalStatus?: AdditionalServiceApprovalStatus;
}

export interface AdditionalServicesProfile {
  cookingAssistance?: AdditionalServicePreference;
  lightHousekeeping?: AdditionalServicePreference;
}

export interface BookingAdditionalServiceItem {
  type: AdditionalServiceType;
  label: string;
  tasks?: string[];
  chargePaise?: number;
  nannyEarningsPaise?: number;
}

export interface BookingEarningsBreakdown {
  nannyCarePaise: number;
  cookingAssistancePaise: number;
  lightHousekeepingPaise: number;
  serviceFeePaise: number;
  finalNannyEarningsPaise: number;
}

export type ChildAgeGroup =
  | 'Newborn (0 - 3 months)'
  | 'Infant (3 - 12 months)'
  | 'Toddler (1 - 3 years)'
  | 'Pre-school (3 - 5 years)';

export type NannyExperienceSkill =
  | 'Newborn care'
  | 'Infant care'
  | 'Toddler care'
  | 'Childcare'
  | 'Feeding assistance'
  | 'Bathing and hygiene'
  | 'Sleep routines'
  | 'First aid';

export type PreferredCareType =
  | 'Newborn'
  | 'Infant'
  | 'Toddler'
  | 'Daytime'
  | 'Full-time'
  | 'Part-time'
  | 'Live-in'
  | 'Night-time';

export type ExperienceDurationBucket =
  | 'Less than 1 year'
  | '1 – 2 years'
  | '3 – 5 years'
  | '6 – 9 years'
  | '10+ years';

/**
 * Full 8-state verification model controlled exclusively by backend / Super Admin.
 */
export type VerificationState =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ADDITIONAL_INFO_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED';

export type ScreeningChecklistStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ACTION_REQUIRED'
  | 'VERIFIED'
  | 'NOT_APPLICABLE';

export type IdentityDocType = 'Aadhaar Card' | 'Voter ID' | 'Other ID';
export type VerificationDocumentType =
  | 'PROFILE_PHOTO'
  | 'VERIFICATION_PHOTO'
  | 'IDENTITY_PROOF'
  | 'ADDRESS_PROOF'
  | 'FITNESS_DOCUMENT';
export type AddressDocType =
  | 'Aadhaar Card'
  | 'Rental Agreement'
  | 'Utility Bill'
  | 'Driving Licence';

export interface ScreeningDocumentSlot {
  status: ScreeningChecklistStatus;
  documentType?: string;
  hasFront: boolean;
  hasBack: boolean;
  requiresBack: boolean;
  frontPreviewLabel?: string;
  backPreviewLabel?: string;
  frontFileUrl?: string;
  backFileUrl?: string;
  frontFileName?: string;
  backFileName?: string;
  frontMimeType?: string;
  backMimeType?: string;
  updatedAtLabel?: string;
  reviewerNote?: string;
}

export interface EmployerReference {
  id: string;
  contactName: string;
  familyOrRole: string;
  durationText: string;
  phone: string;
  city: string;
}

export interface BackgroundConsentRecord {
  status: ScreeningChecklistStatus;
  consentSubmitted: boolean;
  consentSubmittedAt?: string;
  backgroundCheckCompleted: boolean; // Controlled strictly by backend/Admin
  reviewerNote?: string;
}

export interface FitnessVerificationRecord {
  status: ScreeningChecklistStatus;
  generalFitnessDeclared: boolean;
  immunizationReady: boolean;
  hasFitnessNote: boolean;
  fitnessDocUrl?: string;
  fitnessDocName?: string;
  fitnessDocMimeType?: string;
  updatedAtLabel?: string;
  reviewerNote?: string;
}

export interface VerificationPhotoRecord {
  status: ScreeningChecklistStatus;
  photoUrl?: string;
  fileName?: string;
  mimeType?: string;
  uploadedAt?: string;
  updatedAtLabel?: string;
  comparisonStatus?:
    | 'PENDING'
    | 'MATCH_VERIFIED'
    | 'MATCH_REJECTED'
    | 'RESUBMISSION_REQUIRED';
  reviewerNote?: string;
}

export interface PartnerVerificationDetails {
  overallState: VerificationState;
  statusHeadline: string;
  statusMessage: string;
  actionRequiredItemKey?:
    | 'identity'
    | 'address'
    | 'references'
    | 'consent'
    | 'fitness'
    | 'police'
    | 'verificationPhoto';
  actionRequiredReason?: string;
  verificationPhoto?: VerificationPhotoRecord;
  rejectionReason?: string;
  permittedNextAction?: string;
  submittedAtLabel?: string;
  reviewedAtLabel?: string;
  identityProof: ScreeningDocumentSlot;
  addressProof: ScreeningDocumentSlot;
  employerReferences: {
    status: ScreeningChecklistStatus;
    notApplicable: boolean;
    items: EmployerReference[];
    reviewerNote?: string;
  };
  backgroundConsent: BackgroundConsentRecord;
  fitnessVerification: FitnessVerificationRecord;
}

export type DayKey = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
export type ShiftPreference = 'Daytime' | 'Night-time' | 'Flexible';

export interface WorkingHoursConfig {
  startTime: string;
  endTime: string;
  activeDays: DayKey[];
  shiftPreference: ShiftPreference;
  blockedDates: string[];
}

export interface ExpectedRatesConfig {
  enabledByAppuge: boolean;
  hourlyInr?: number;
  dailyInr?: number;
  monthlyInr?: number;
}

export type SubscriptionStatus = 'INACTIVE' | 'ACTIVE' | 'EXPIRED';
export type PaymentMethodOption = 'UPI' | 'CARD' | 'NETBANKING';
export type PaymentVerificationStatus = 'PAID' | 'PENDING_VERIFICATION' | 'FAILED';

export interface SubscriptionTransaction {
  id: string;
  reference: string;
  planName: string;
  amountInr: number;
  methodLabel: string;
  dateLabel: string;
  status: PaymentVerificationStatus;
  failureReason?: string;
}

export interface SubscriptionOverview {
  planName: string;
  monthlyPriceInr: number;
  status: SubscriptionStatus;
  startedAtLabel?: string;
  expiresAtLabel?: string;
  nextRenewalLabel?: string;
  benefits: string[];
  transactions: SubscriptionTransaction[];
}

export interface PartnerProfile {
  id: string;
  role: PartnerRole;
  fullName: string;
  phone: string;
  alternatePhone?: string | null;
  email?: string;
  referencesNotApplicable?: boolean;
  city: string;
  eligibilityConfirmed: boolean;
  profileCompletionPct: number;
  profileSubmitted: boolean;
  headline: string;
  bio: string;
  photoUri?: string;
  experienceYears: number;
  experienceDuration: ExperienceDurationBucket;
  skills: NannyExperienceSkill[];
  languages: string[];
  preferredCare: PreferredCareType[];
  supportedAgeGroups: ChildAgeGroup[];
  serviceAreas: string[];
  isOnline: boolean;
  workingHours: WorkingHoursConfig;
  expectedRates: ExpectedRatesConfig;
  workArrangements?: Array<
    'part_time_hourly' | 'full_time_day' | 'night_overnight' | 'live_in'
  >;
  hourlyRate?: string | number | null;
  eightHourRate?: string | number | null;
  twelveHourRate?: string | number | null;
  dayShiftMonthlySalary?: string | number | null;
  nightShiftRate?: string | number | null;
  nightShiftMonthlySalary?: string | number | null;
  liveInMonthlySalary?: string | number | null;
  arrangementSchedules?: {
    partTimeHourly?: {
      days?: string[];
      startTime?: string;
      endTime?: string;
      hoursPerDay?: number;
    };
    fullTimeDay?: {
      days?: string[];
      startTime?: string;
      endTime?: string;
      shiftDurations?: number[];
    };
    nightOvernight?: {
      days?: string[];
      startTime?: string;
      endTime?: string;
      monthlyAvailable?: boolean;
    };
    liveIn?: {
      weeklyOffDays?: string[];
      activeHoursPerDay?: number;
      accommodationProvided?: boolean;
      mealsProvided?: boolean;
      restPeriods?: string;
      duties?: string;
    };
  };
  dailyRate?: string | number | null;
  weeklyRate?: string | number | null;
  expectedMonthlySalary?: string | number | null;
  salaryType?: 'Monthly' | 'Daily' | 'Hourly';
  minimumExpectedSalary?: number;
  salaryNegotiable?: boolean;
  salaryUpdatedAt?: string;
  pendingPhotoUri?: string;
  photoApprovalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  photoRejectionReason?: string;
  salaryHistory?: Array<{
    previousSalary: number;
    updatedSalary: number;
    salaryType: string;
    changedAt: string;
  }>;
  verification: PartnerVerificationDetails;
  subscription: SubscriptionOverview;
  emergencyContact?: {
    name: string;
    phone: string;
    relationship?: string;
  };
  additionalServices?: AdditionalServicesProfile;
  // Extended Account & Application Backend Contract (Part 6)
  account?: PartnerAccountInfo;
  applicationId?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  phoneVerified?: boolean;
  dateOfBirth?: string | null;
  gender?: string | null;
  age?: number | null;
  address?: string | null;
  locality?: string | null;
  state?: string | null;
  pincode?: string | null;
  preferredLanguage?: string | null;
  previousExperience?: string | null;
  preferredWorkType?: string | null;
  careTypes?: string[];
  ageGroups?: string[];
  qualifications?: string[];
  serviceRadiusKm?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  availabilitySchedule?: {
    days?: string[];
    timings?: string | string[];
    summary?: string;
  };
  isAvailableForBooking?: boolean;
  informationAccuracyAccepted?: boolean;
  profilePhotoMeta?: ProfilePhotoMeta | null;
  kycDocuments?: {
    profilePhoto?: KycDocumentRecord | null;
    policeVerification?: KycDocumentRecord | null;
    medicalFitness?: KycDocumentRecord | null;
    identityProof?: KycDocumentRecord | null;
    addressProof?: KycDocumentRecord | null;
    experienceCertificate?: KycDocumentRecord | null;
  };
  policeConsentAccepted?: boolean;
  referenceContacts?: Array<{
    name?: string;
    relation?: string;
    phone?: string;
    role?: string;
    city?: string;
  }>;
  screeningSummary?: Record<string, unknown> | null;
  applicationStatus?: string;
  accountActive?: boolean;
  adminNote?: string | null;
  submittedAt?: string | null;
  verifiedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  profileChangeRequests?: ProfileChangeRequestItem[];
}

export interface PartnerAccountInfo {
  id: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  isActive: boolean;
  isVerified: boolean;
  dateJoined?: string | null;
  lastLogin?: string | null;
}

export interface ProfilePhotoMeta {
  documentId?: string;
  name?: string;
  mimeType?: string;
  dataUrl?: string;
  uploadedAt?: string;
  reviewStatus?: string;
  reviewNote?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
}

export interface KycDocumentRecord {
  documentId?: string;
  id?: string;
  docType?: string;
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

export interface ProfileChangeRequestItem {
  id: string;
  fieldKey: string;
  fieldLabel: string;
  previousValue: string;
  requestedValue: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
  submittedAt: string;
  requestedPayload?: Record<string, unknown>;
}

export type EnquiryStatus = 'NEW' | 'INTERESTED' | 'RESPONDED' | 'CLOSED';

/**
 * Customer care enquiry visible only to eligible, backend-approved nannies.
 * Exact street address & family phone remain hidden unless backend explicitly authorizes.
 */
export interface CustomerEnquiry {
  id: string;
  recordKind: 'CHILDCARE_BOOKING';
  enquiryNumber: string;
  version: number;
  careCategory: string;
  additionalServices?: BookingAdditionalServiceItem[];
  preferredCareTags: PreferredCareType[];
  childAgeGroup: ChildAgeGroup;
  dateText: string;
  timeText: string;
  durationLabel: string;
  approximateLocality: string;
  distanceKm: number;
  requirementTags: string[];
  shortSummary: string;
  customerPreferences: string[];
  notes?: string;
  verifiedFamily: boolean;
  status: EnquiryStatus;
  partnerResponseNote?: string;
  respondedAtLabel?: string;
  closedReason?: string;
  addressAuthorized: boolean;
  exactAddress?: string;
  familyFirstNames?: string;
  familyContactPhone?: string;
  createdAt: string;
  expiresAtLabel?: string;
  expiresAtIso?: string;
  requiredExperienceLabel?: string;
  preferredLanguage?: string | null;
  proposedEarningsPaise?: number;
  startTimeIso?: string;
  endTimeIso?: string;
}

export type RequestDispatchStatus =
  | 'NOTIFIED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'INVALIDATED'
  | 'EXPIRED';

export interface RequestDispatchRecord {
  requestId: string;
  nannyId: string;
  notificationKey: string;
  dispatchStatus: RequestDispatchStatus;
  notifiedAtIso: string;
  respondedAtIso?: string;
  rejectReason?: string;
}

export interface BroadcastCustomerRequestInput {
  requestId: string;
  enquiryNumber: string;
  careCategory: string;
  additionalServices?: BookingAdditionalServiceItem[];
  preferredCareTags: PreferredCareType[];
  childAgeGroup: ChildAgeGroup;
  serviceArea: string;
  distanceKm?: number;
  dateText: string;
  timeText: string;
  durationLabel: string;
  requiredSkills: string[];
  preferredLanguage?: string | null;
  shortSummary: string;
  customerPreferences: string[];
  proposedEarningsPaise?: number;
  expiresAtIso: string;
}

export interface BroadcastDispatchResult {
  requestId: string;
  eligibleNannyIds: string[];
  notifiedCount: number;
  customerNotified: boolean;
}

export type ManagedBookingStatus =
  | 'UPCOMING'
  | 'ONGOING'
  | 'COMPLETED'
  | 'CANCELLED';

export interface BookingAttendanceRecord {
  checkedInAtIso?: string;
  startedAtIso?: string;
  completedAtIso?: string;
  completionOtpRequired?: boolean;
  completionOtpVerified?: boolean;
  issueReported?: string;
}

export interface BookingMessage {
  id: string;
  sender: 'NANNY' | 'CUSTOMER' | 'SYSTEM';
  text: string;
  timestampLabel: string;
}

export interface NannyReview {
  id: string;
  bookingId: string;
  bookingReference: string;
  customerFirstName: string;
  rating: number;
  comment: string;
  dateLabel: string;
}

export interface ManagedBooking {
  id: string;
  recordKind: 'CHILDCARE_BOOKING';
  bookingReference: string;
  enquiryId?: string;
  status: ManagedBookingStatus;
  serviceType: string;
  childAgeGroup: ChildAgeGroup;
  dateLabel: string;
  timeLabel: string;
  durationLabel: string;
  serviceArea: string;
  exactAddress?: string;
  customerFirstName: string;
  customerPhoneMasked?: string;
  callAuthorized: boolean;
  careRequirements: string[];
  customerInstructions?: string;
  proposedEarningsPaise?: number;
  finalEarningsPaise?: number;
  commissionPercent?: number;
  commissionAmountPaise?: number;
  walletCreditStatus?: WalletCreditStatus;
  additionalServices?: BookingAdditionalServiceItem[];
  earningsBreakdown?: BookingEarningsBreakdown;
  cancellationReason?: string;
  cancellationDateLabel?: string;
  refundOrPaymentNote?: string;
  attendance: BookingAttendanceRecord;
  messages: BookingMessage[];
  review?: NannyReview;
}

export interface PartnerPerformanceMetrics {
  profileCompletionPercent: number;
  averageRating: number | null;
  completedBookingsCount: number;
  reviewsCount: number;
}

export interface UpcomingCareSession {
  id: string;
  recordKind: 'CHILDCARE_BOOKING';
  enquiryNumber: string;
  title: string;
  dateTimeLabel: string;
  locality: string;
  durationLabel: string;
  childAgeGroup: ChildAgeGroup;
  statusLabel: string;
}

export type HomeWorkspaceState =
  | 'PROFILE_INCOMPLETE'
  | 'VERIFICATION_PENDING'
  | 'ADDITIONAL_INFO_REQUIRED'
  | 'APPROVED_SUB_INACTIVE'
  | 'APPROVED_SUB_ACTIVE_OFFLINE'
  | 'APPROVED_SUB_ACTIVE_ONLINE';

export type NotificationCategory =
  | 'VERIFICATION'
  | 'SUBSCRIPTION'
  | 'PAYMENT'
  | 'ENQUIRY'
  | 'ACCOUNT';

export interface PartnerNotification {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  relatedEnquiryId?: string;
  affectedDocType?: string;
  docType?: string;
  documentType?: string;
  targetScreen:
    | 'HOME'
    | 'ENQUIRIES'
    | 'BOOKINGS'
    | 'AVAILABILITY'
    | 'SUBSCRIPTION'
    | 'PAYMENTS'
    | 'REVIEWS'
    | 'PROFILE'
    | 'VERIFICATION';
  createdAt: string;
  isRead: boolean;
}

export interface NannyPreferences {
  pushNotificationsEnabled: boolean;
  permissionStatus: 'granted' | 'denied' | 'not_determined' | 'provisional';
  enquiryAlerts: boolean;
  verificationAlerts: boolean;
  subscriptionAlerts: boolean;
  accountUpdates: boolean;
}

export interface NannyIncident {
  id: string;
  reportedBy: 'Nanny';
  category: 'Verification' | 'Enquiry' | 'Subscription' | 'Safety' | 'Technical';
  title: string;
  description: string;
  status: 'Open' | 'In Review' | 'Resolved';
  timestamp: string;
}

export interface AuthUserSummary {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  username?: string;
  role: string;
  location?: string;
}

export interface AuthLocationSummary {
  city?: string | null;
  locality?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface PartnerSession {
  accessToken: string;
  refreshToken: string;
  sessionId?: string;
  partnerId: string;
  phone: string;
  role: PartnerRole;
  mode: 'LIVE' | 'DEMO';
  expiresAt: string;
  isNewUser?: boolean;
  isOnboardingToken?: boolean;
  user?: AuthUserSummary;
  location?: AuthLocationSummary;
}

export interface DraftFileAsset {
  uri: string;
  fileName: string;
  mimeType: string;
  fileSize?: number;
}

export interface PendingRegistrationAuth {
  fullName: string;
  email: string;
  phone: string;
  password?: string;
  googleSignupToken?: string;
  phoneVerificationToken: string;
  phoneVerifiedAtIso: string;
}

export type ProfileCreationStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface PartnerRegistrationDraft {
  currentStep: ProfileCreationStep;
  photoUri?: string;
  photoAsset?: DraftFileAsset;
  fullName: string;
  email?: string;
  phone?: string;
  alternatePhone?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  address?: string | null;
  locality?: string | null;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  serviceRadiusKm?: number | null;
  city: string;
  eligibilityConfirmed: boolean;
  emergencyContactName?: string;
  emergencyContactRelationship?: string;
  emergencyContactPhone?: string;
  skills: NannyExperienceSkill[];
  qualifications?: string[];
  experienceDuration: ExperienceDurationBucket;
  experienceYears: number;
  previousExperience?: string | null;
  languages: string[];
  preferredLanguage?: string | null;
  preferredCare: PreferredCareType[];
  careTypes?: string[];
  ageGroups?: string[];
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
  serviceAreas: string[];
  bio: string;
  availabilityDays?: string[];
  availabilityTimings?: string[];
  availabilitySummary?: string;
  referencesNotApplicable?: boolean;
  referenceContacts?: Array<{
    contactName?: string;
    familyOrRole?: string;
    name?: string;
    relation?: string;
    role?: string;
    phone?: string;
    durationText?: string;
    city?: string;
  }>;
  kycFiles?: {
    policeVerification?: DraftFileAsset;
    medicalFitness?: DraftFileAsset;
    identityProof?: DraftFileAsset;
    addressProof?: DraftFileAsset;
    experienceCertificate?: DraftFileAsset;
  };
  informationAccuracyAccepted?: boolean;
  policeConsentAccepted?: boolean;
  lastSavedAt?: string;
}

export const OFFLINE_REASON_OPTIONS = [
  'Personal work',
  'Taking a break',
  'Not feeling well',
  'Family responsibility',
  'Traveling',
  'No longer available today',
  'Other',
] as const;

export type OfflineReasonOption = (typeof OFFLINE_REASON_OPTIONS)[number];

export interface OfflineSessionRecord {
  id: string;
  nannyId: string;
  reason: OfflineReasonOption;
  note?: string;
  offlineAtIso: string;
  onlineAtIso?: string | null;
}

export function isChildcareBooking(
  record: { recordKind?: string } | null | undefined,
): boolean {
  return Boolean(record && record.recordKind === 'CHILDCARE_BOOKING');
}

export function computeHomeWorkspaceState(
  profile: PartnerProfile | null,
  draft?: PartnerRegistrationDraft | null,
): HomeWorkspaceState {
  if (!profile || !profile.profileSubmitted) {
    return 'PROFILE_INCOMPLETE';
  }
  const vState = profile.verification.overallState;
  if (
    vState === 'ADDITIONAL_INFO_REQUIRED' ||
    vState === 'REJECTED' ||
    vState === 'EXPIRED'
  ) {
    return 'ADDITIONAL_INFO_REQUIRED';
  }
  if (vState !== 'APPROVED') {
    return 'VERIFICATION_PENDING';
  }
  if (profile.subscription.status !== 'ACTIVE') {
    return 'APPROVED_SUB_INACTIVE';
  }
  if (!profile.isOnline) {
    return 'APPROVED_SUB_ACTIVE_OFFLINE';
  }
  // If draft exists for an unsubmitted profile
  if (draft && !profile.profileSubmitted) {
    return 'PROFILE_INCOMPLETE';
  }
  return 'APPROVED_SUB_ACTIVE_ONLINE';
}

export function isPartnerEligibleForEnquiries(
  profile: PartnerProfile | null,
): boolean {
  return Boolean(
    profile &&
      profile.profileSubmitted &&
      profile.verification.overallState === 'APPROVED' &&
      profile.subscription.status === 'ACTIVE',
  );
}

/* ── Stage 1 Payments, Wallet, Booking Earnings & Admin Commission ────────── */

export interface CommissionRule {
  id: string;
  commissionPercent: number;
  effectiveFromIso: string;
  effectiveDateLabel: string;
  reason: string;
  updatedByAdminId: string;
  updatedAtIso: string;
  isActive: boolean;
}

export interface CommissionRuleAuditItem {
  id: string;
  ruleId: string;
  previousPercent: number | null;
  newPercent: number;
  effectiveFromIso: string;
  effectiveDateLabel: string;
  reason: string;
  changedByAdminId: string;
  changedAtIso: string;
}

export interface BookingCommissionSnapshot {
  bookingId: string;
  bookingReference: string;
  nannyId: string;
  eligibleBookingAmountPaise: number;
  commissionRuleId: string;
  appliedCommissionPercent: number;
  commissionAmountPaise: number;
  deductionsPaise: number;
  deductionsReason?: string;
  netNannyEarningsPaise: number;
  calculatedAtIso: string;
}

export type CustomerPaymentStatus =
  | 'PAID'
  | 'CONFIRMED'
  | 'PENDING'
  | 'FAILED'
  | 'REFUNDED';

export type WalletCreditStatus = 'PENDING' | 'AVAILABLE' | 'REVERSED';

export interface BookingEarningRecord {
  id: string;
  recordKind: 'CHILDCARE_BOOKING';
  bookingId: string;
  bookingReference: string;
  bookingTitle: string;
  bookingDateLabel: string;
  completedAtLabel: string;
  customerPaymentStatus: CustomerPaymentStatus;
  walletCreditStatus: WalletCreditStatus;
  settlementEligibilityNote: string;
  snapshot: BookingCommissionSnapshot;
}

export interface WalletSummary {
  nannyId: string;
  currency: 'INR';
  totalEarningsPaise: number;
  pendingEarningsPaise: number;
  availableBalancePaise: number;
  withdrawalProcessingPaise: number;
  totalWithdrawnPaise: number;
  withdrawalStage2Enabled: boolean;
  lastSyncedAtIso: string;
  isDemoLedger: boolean;
}

export type WalletTransactionType =
  | 'BOOKING_CREDIT'
  | 'SETTLEMENT_RELEASE'
  | 'ADJUSTMENT_CREDIT'
  | 'ADJUSTMENT_DEBIT'
  | 'WITHDRAWAL';

export type WalletTransactionStatus =
  | 'PENDING'
  | 'AVAILABLE'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED';

export type WalletTransactionFilter =
  | 'ALL'
  | 'BOOKING_CREDITS'
  | 'PENDING'
  | 'AVAILABLE'
  | 'ADJUSTMENTS'
  | 'WITHDRAWALS';

export interface WalletLedgerEntry {
  id: string;
  transactionId: string;
  idempotencyKey: string;
  nannyId: string;
  bookingId?: string;
  bookingReference?: string;
  type: WalletTransactionType;
  bucket: 'PENDING' | 'AVAILABLE' | 'WITHDRAWAL_PROCESSING' | 'WITHDRAWN';
  direction: 'CREDIT' | 'DEBIT';
  amountPaise: number;
  title: string;
  subtitle: string;
  dateLabel: string;
  createdAtIso: string;
  status: WalletTransactionStatus;
  commissionSnapshot?: BookingCommissionSnapshot;
  note?: string;
}

export type PayoutMethodKind = 'BANK_ACCOUNT' | 'UPI';

export interface SavedPayoutMethod {
  id: string;
  kind: PayoutMethodKind;
  label: string;
  maskedDetail: string;
  accountHolderName?: string;
  ifscCode?: string;
  isVerified: boolean;
  isDefault: boolean;
  addedAtIso: string;
}

export type WithdrawalTransferStatus =
  | 'REQUEST_RECEIVED'
  | 'PROCESSING'
  | 'TRANSFERRED'
  | 'FAILED';

export interface WithdrawalRequestRecord {
  id: string;
  idempotencyKey: string;
  nannyId: string;
  payoutMethodId: string;
  destinationLabel: string;
  destinationMasked: string;
  requestedAmountPaise: number;
  chargesPaise: number;
  finalAmountPaise: number;
  status: WithdrawalTransferStatus;
  failureReason?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface PaymentsOverviewSnapshot {
  wallet: WalletSummary;
  earnings: BookingEarningRecord[];
  transactions: WalletLedgerEntry[];
  payoutMethods: SavedPayoutMethod[];
  activeWithdrawal?: WithdrawalRequestRecord | null;
  activeCommissionRule: CommissionRule;
  commissionHistory: CommissionRuleAuditItem[];
}

