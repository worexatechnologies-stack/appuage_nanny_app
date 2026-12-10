import {
  BookingEarningRecord,
  CommissionRule,
  CommissionRuleAuditItem,
  CustomerEnquiry,
  ManagedBooking,
  NannyIncident,
  PartnerNotification,
  PartnerProfile,
  PartnerVerificationDetails,
  SubscriptionOverview,
  UpcomingCareSession,
  WalletLedgerEntry,
  WalletSummary,
} from '../types/domain';
import { calculateNetEarningsPaise } from '../utils/formatting';
import { APPUGE_ECOSYSTEM } from './constants';

export type DemoSandboxPreset =
  | 'verified'
  | 'pending'
  | 'info_required'
  | 'unsubscribed'
  | 'incomplete';

function createApprovedVerification(): PartnerVerificationDetails {
  return {
    overallState: 'APPROVED',
    statusHeadline: 'Verified by Appuge Safety Team',
    statusMessage:
      'All five screening checks are approved. Families see your Verified Partner badge.',
    submittedAtLabel: '10 Oct 2026',
    reviewedAtLabel: '14 Oct 2026',
    identityProof: {
      status: 'VERIFIED',
      documentType: 'Aadhaar Card',
      hasFront: true,
      hasBack: true,
      requiresBack: true,
      frontPreviewLabel: 'Identity front side verified',
      backPreviewLabel: 'Identity back side verified',
      updatedAtLabel: '10 Oct 2026',
    },
    addressProof: {
      status: 'VERIFIED',
      documentType: 'Utility Bill',
      hasFront: true,
      hasBack: false,
      requiresBack: false,
      frontPreviewLabel: 'Residential bill verified',
      updatedAtLabel: '10 Oct 2026',
    },
    employerReferences: {
      status: 'VERIFIED',
      notApplicable: false,
      items: [
        {
          id: 'ref-1',
          contactName: 'Ananya Sharma',
          familyOrRole: 'Newborn Family Employer',
          durationText: '2 years',
          phone: '+91 98451 44120',
          city: 'Bengaluru',
        },
      ],
    },
    backgroundConsent: {
      status: 'VERIFIED',
      consentSubmitted: true,
      consentSubmittedAt: '10 Oct 2026',
      backgroundCheckCompleted: true,
    },
    fitnessVerification: {
      status: 'VERIFIED',
      generalFitnessDeclared: true,
      immunizationReady: true,
      hasFitnessNote: true,
      updatedAtLabel: '11 Oct 2026',
    },
  };
}

function createActiveSubscription(): SubscriptionOverview {
  return {
    planName: APPUGE_ECOSYSTEM.subscriptionPlanName,
    monthlyPriceInr: APPUGE_ECOSYSTEM.subscriptionPriceInr,
    status: 'ACTIVE',
    startedAtLabel: '01 Nov 2026',
    expiresAtLabel: '01 Dec 2026',
    nextRenewalLabel: '01 Dec 2026',
    benefits: [
      'Direct visibility to verified Appuge families',
      'Instant notifications for matching local enquiries',
      'Verified Caregiver Partner profile badge',
    ],
    transactions: [
      {
        id: 'subtx-2',
        reference: 'APG-SUB-9104',
        planName: 'Appuge Partner Membership',
        amountInr: 29,
        methodLabel: 'UPI',
        dateLabel: '01 Nov 2026',
        status: 'PAID',
      },
      {
        id: 'subtx-1',
        reference: 'APG-SUB-8421',
        planName: 'Appuge Partner Membership',
        amountInr: 29,
        methodLabel: 'UPI',
        dateLabel: '01 Oct 2026',
        status: 'PAID',
      },
    ],
  };
}

export const DEMO_VERIFIED_PARTNER: PartnerProfile = {
  id: 'nan-lakshmi',
  role: 'PARTNER_NANNY',
  fullName: 'Lakshmi Devi R.',
  phone: '+91 98450 22190',
  city: 'Bengaluru',
  eligibilityConfirmed: true,
  profileCompletionPct: 100,
  profileSubmitted: true,
  headline: 'Newborn & Postpartum Specialist',
  bio: '8+ years nurturing newborns and supporting new mothers across Bengaluru with gentle routines, feeding assistance, and pediatric first-aid training.',
  experienceYears: 8,
  experienceDuration: '6 – 9 years',
  skills: [
    'Newborn care',
    'Infant care',
    'Feeding assistance',
    'Bathing and hygiene',
    'Sleep routines',
    'First aid',
  ],
  languages: ['Kannada', 'English', 'Hindi', 'Tamil'],
  preferredCare: ['Newborn', 'Infant', 'Daytime', 'Full-time'],
  supportedAgeGroups: ['Newborn (0 - 3 months)', 'Infant (3 - 12 months)'],
  serviceAreas: ['Indiranagar', 'Koramangala', 'HSR Layout'],
  isOnline: true,
  workingHours: {
    startTime: '08:00 AM',
    endTime: '07:00 PM',
    activeDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    shiftPreference: 'Daytime',
    blockedDates: [],
  },
  expectedRates: {
    enabledByAppuge: true,
    hourlyInr: 350,
    dailyInr: 2200,
    monthlyInr: 32000,
  },
  verification: createApprovedVerification(),
  subscription: createActiveSubscription(),
};

export const DEMO_PENDING_PARTNER: PartnerProfile = {
  id: 'nan-deepa',
  role: 'PARTNER_NANNY',
  fullName: 'Deepa Hegde',
  phone: '+91 97401 55821',
  city: 'Bengaluru',
  eligibilityConfirmed: true,
  profileCompletionPct: 100,
  profileSubmitted: true,
  headline: 'Toddler & Daytime Caregiver',
  bio: '4 years of experience supporting calm toddler routines, wholesome feeding assistance, and structured nap schedules.',
  experienceYears: 4,
  experienceDuration: '3 – 5 years',
  skills: ['Infant care', 'Toddler care', 'Feeding assistance', 'Sleep routines'],
  languages: ['Kannada', 'English', 'Hindi'],
  preferredCare: ['Infant', 'Toddler', 'Daytime', 'Full-time'],
  supportedAgeGroups: ['Infant (3 - 12 months)', 'Toddler (1 - 3 years)'],
  serviceAreas: ['Indiranagar', 'Malleshwaram', 'Hebbal'],
  isOnline: false,
  workingHours: {
    startTime: '09:00 AM',
    endTime: '06:00 PM',
    activeDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    shiftPreference: 'Daytime',
    blockedDates: [],
  },
  expectedRates: {
    enabledByAppuge: true,
    hourlyInr: 300,
    dailyInr: 1800,
    monthlyInr: 26000,
  },
  verification: {
    overallState: 'UNDER_REVIEW',
    statusHeadline: 'Verification Under Review',
    statusMessage:
      'Our Trust & Safety team is reviewing your documents and background screening consent. Usually takes 24–48 hours.',
    submittedAtLabel: '28 Nov 2026',
    identityProof: {
      status: 'UNDER_REVIEW',
      documentType: 'Aadhaar Card',
      hasFront: true,
      hasBack: true,
      requiresBack: true,
      frontPreviewLabel: 'Identity front uploaded',
      backPreviewLabel: 'Identity back uploaded',
      updatedAtLabel: '28 Nov 2026',
    },
    addressProof: {
      status: 'UNDER_REVIEW',
      documentType: 'Rental Agreement',
      hasFront: true,
      hasBack: false,
      requiresBack: false,
      frontPreviewLabel: 'Address document uploaded',
      updatedAtLabel: '28 Nov 2026',
    },
    employerReferences: {
      status: 'SUBMITTED',
      notApplicable: false,
      items: [
        {
          id: 'ref-d1',
          contactName: 'Meera Nair',
          familyOrRole: 'Family Employer',
          durationText: '18 months',
          phone: '+91 98455 77102',
          city: 'Bengaluru',
        },
      ],
    },
    backgroundConsent: {
      status: 'SUBMITTED',
      consentSubmitted: true,
      consentSubmittedAt: '28 Nov 2026',
      backgroundCheckCompleted: false,
    },
    fitnessVerification: {
      status: 'UNDER_REVIEW',
      generalFitnessDeclared: true,
      immunizationReady: true,
      hasFitnessNote: true,
      updatedAtLabel: '28 Nov 2026',
    },
  },
  subscription: {
    planName: APPUGE_ECOSYSTEM.subscriptionPlanName,
    monthlyPriceInr: APPUGE_ECOSYSTEM.subscriptionPriceInr,
    status: 'INACTIVE',
    benefits: [
      'Direct visibility to verified Appuge families',
      'Instant notifications for matching local enquiries',
      'Verified Caregiver Partner profile badge',
    ],
    transactions: [],
  },
};

export const DEMO_INFO_REQUIRED_PARTNER: PartnerProfile = {
  ...DEMO_PENDING_PARTNER,
  id: 'nan-kavitha',
  fullName: 'Kavitha Shetty',
  phone: '+91 98801 40219',
  verification: {
    ...DEMO_PENDING_PARTNER.verification,
    overallState: 'ADDITIONAL_INFO_REQUIRED',
    statusHeadline: 'Additional Information Required',
    statusMessage:
      'Your address proof photo was slightly unclear. Please re-upload a bright, uncropped image to complete verification.',
    actionRequiredItemKey: 'address',
    actionRequiredReason:
      'Address text on the document edge is cropped. Re-upload the full page clearly.',
    identityProof: {
      ...DEMO_PENDING_PARTNER.verification.identityProof,
      status: 'VERIFIED',
    },
    addressProof: {
      status: 'ACTION_REQUIRED',
      documentType: 'Utility Bill',
      hasFront: true,
      hasBack: false,
      requiresBack: false,
      frontPreviewLabel: 'Uploaded page needs clearer photo',
      reviewerNote: 'Address text on the document edge is cropped.',
    },
  },
};

export const DEMO_UNSUBSCRIBED_PARTNER: PartnerProfile = {
  ...DEMO_VERIFIED_PARTNER,
  id: 'nan-meera',
  fullName: 'Meera Krishnan',
  phone: '+91 99002 61844',
  isOnline: false,
  subscription: {
    planName: APPUGE_ECOSYSTEM.subscriptionPlanName,
    monthlyPriceInr: APPUGE_ECOSYSTEM.subscriptionPriceInr,
    status: 'INACTIVE',
    benefits: [
      'Direct visibility to verified Appuge families',
      'Instant notifications for matching local enquiries',
      'Verified Caregiver Partner profile badge',
    ],
    transactions: [],
  },
};

export const DEMO_INCOMPLETE_PARTNER: PartnerProfile = {
  id: 'nan-anjali',
  role: 'PARTNER_NANNY',
  fullName: 'Anjali Menon',
  phone: '+91 97310 99012',
  city: 'Bengaluru',
  eligibilityConfirmed: true,
  profileCompletionPct: 45,
  profileSubmitted: false,
  headline: 'Childcare Partner',
  bio: '',
  experienceYears: 2,
  experienceDuration: '1 – 2 years',
  skills: ['Infant care', 'Feeding assistance'],
  languages: ['Kannada', 'English'],
  preferredCare: ['Infant', 'Daytime'],
  supportedAgeGroups: ['Infant (3 - 12 months)'],
  serviceAreas: [],
  isOnline: false,
  workingHours: {
    startTime: '09:00 AM',
    endTime: '05:00 PM',
    activeDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    shiftPreference: 'Daytime',
    blockedDates: [],
  },
  expectedRates: {
    enabledByAppuge: true,
  },
  verification: {
    overallState: 'NOT_STARTED',
    statusHeadline: 'Complete Your Profile First',
    statusMessage:
      'Submit your 7-step caregiver profile before starting safety verification.',
    identityProof: {
      status: 'NOT_STARTED',
      hasFront: false,
      hasBack: false,
      requiresBack: true,
    },
    addressProof: {
      status: 'NOT_STARTED',
      hasFront: false,
      hasBack: false,
      requiresBack: false,
    },
    employerReferences: {
      status: 'NOT_STARTED',
      notApplicable: false,
      items: [],
    },
    backgroundConsent: {
      status: 'NOT_STARTED',
      consentSubmitted: false,
      backgroundCheckCompleted: false,
    },
    fitnessVerification: {
      status: 'NOT_STARTED',
      generalFitnessDeclared: false,
      immunizationReady: false,
      hasFitnessNote: false,
    },
  },
  subscription: {
    planName: APPUGE_ECOSYSTEM.subscriptionPlanName,
    monthlyPriceInr: APPUGE_ECOSYSTEM.subscriptionPriceInr,
    status: 'INACTIVE',
    benefits: [
      'Direct visibility to verified Appuge families',
      'Instant notifications for matching local enquiries',
      'Verified Caregiver Partner profile badge',
    ],
    transactions: [],
  },
};

export function createInitialDemoEnquiries(): CustomerEnquiry[] {
  return [
    {
      id: 'enq-501',
      recordKind: 'CHILDCARE_BOOKING',
      enquiryNumber: 'ENQ-4821',
      version: 1,
      careCategory: 'Newborn & Postpartum Care',
      preferredCareTags: ['Newborn', 'Daytime'],
      childAgeGroup: 'Newborn (0 - 3 months)',
      dateText: 'Starts Tomorrow',
      timeText: '09:00 AM – 03:00 PM',
      durationLabel: '6 hrs / day · Mon–Sat',
      approximateLocality: 'Indiranagar (100ft Rd Zone)',
      distanceKm: 1.9,
      requirementTags: ['Newborn care', 'Bathing and hygiene', 'Sleep routines'],
      shortSummary: 'First-time mother seeking calm morning newborn support and routine care.',
      customerPreferences: [
        'Comfortable with Kannada or English',
        'Calm, non-intrusive home demeanor',
        'Sterilized bottle & warm oil bath routine',
      ],
      notes: 'Vegetarian household near CMH Road. Exact residence details unlock when family confirms.',
      verifiedFamily: true,
      status: 'NEW',
      addressAuthorized: false,
      createdAt: '12 mins ago',
      expiresAtLabel: 'Closes in 18h',
      expiresAtIso: new Date(Date.now() + 18 * 3600 * 1000).toISOString(),
      requiredExperienceLabel: '2+ years newborn care',
      preferredLanguage: 'Kannada or English',
      proposedEarningsPaise: 180000,
      startTimeIso: '2026-12-06T03:30:00.000Z',
      endTimeIso: '2026-12-06T09:30:00.000Z',
    },
    {
      id: 'enq-502',
      recordKind: 'CHILDCARE_BOOKING',
      enquiryNumber: 'ENQ-4819',
      version: 1,
      careCategory: 'Infant Full-Time Support',
      preferredCareTags: ['Infant', 'Full-time'],
      childAgeGroup: 'Infant (3 - 12 months)',
      dateText: 'Starts 2 Dec',
      timeText: '08:30 AM – 05:30 PM',
      durationLabel: '9 hrs / day · Long-term',
      approximateLocality: 'Koramangala 4th Block Zone',
      distanceKm: 3.6,
      requirementTags: ['Infant care', 'Feeding assistance', 'First aid'],
      shortSummary: 'Working parents looking for a reliable 7-month infant specialist on weekdays.',
      customerPreferences: [
        'Pediatric First Aid trained preferred',
        'Solid weaning mash preparation',
      ],
      notes: 'Parents work from home on Tuesdays and Thursdays.',
      verifiedFamily: true,
      status: 'NEW',
      addressAuthorized: false,
      createdAt: '1 hr ago',
      expiresAtLabel: 'Closes in 2 days',
      expiresAtIso: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      requiredExperienceLabel: '3+ years infant care',
      preferredLanguage: 'English or Hindi',
      proposedEarningsPaise: 240000,
      startTimeIso: '2026-12-07T03:00:00.000Z',
      endTimeIso: '2026-12-07T12:00:00.000Z',
    },
    {
      id: 'enq-503',
      recordKind: 'CHILDCARE_BOOKING',
      enquiryNumber: 'ENQ-4804',
      version: 2,
      careCategory: 'Evening Infant & Dinner Routine',
      preferredCareTags: ['Infant', 'Part-time'],
      childAgeGroup: 'Infant (3 - 12 months)',
      dateText: 'Today',
      timeText: '04:30 PM – 08:30 PM',
      durationLabel: '4 hrs / day · 5 days/wk',
      approximateLocality: 'HSR Layout Sector 2 Zone',
      distanceKm: 4.4,
      requirementTags: ['Infant care', 'Sleep routines'],
      shortSummary: 'Gentle evening settling, warm bath, and bedtime story routine.',
      customerPreferences: ['Quiet bedside wind-down routine', 'Smoke-free home'],
      verifiedFamily: true,
      status: 'INTERESTED',
      partnerResponseNote: 'Available evenings in HSR Sector 2.',
      respondedAtLabel: 'Yesterday',
      addressAuthorized: false,
      createdAt: 'Yesterday',
    },
    {
      id: 'enq-504',
      recordKind: 'CHILDCARE_BOOKING',
      enquiryNumber: 'ENQ-4792',
      version: 3,
      careCategory: 'Newborn Morning Support',
      preferredCareTags: ['Newborn', 'Daytime'],
      childAgeGroup: 'Newborn (0 - 3 months)',
      dateText: 'Mon–Fri',
      timeText: '09:30 AM – 01:30 PM',
      durationLabel: '4 hrs / day · Confirmed Intro',
      approximateLocality: 'Indiranagar 12th Main',
      distanceKm: 1.4,
      requirementTags: ['Newborn care', 'First aid'],
      shortSummary: 'Postnatal morning care confirmed after introduction call.',
      customerPreferences: ['Strict hygiene & sanitization'],
      verifiedFamily: true,
      status: 'RESPONDED',
      partnerResponseNote: 'Happy to assist from 9:30 AM daily.',
      respondedAtLabel: '2 days ago',
      addressAuthorized: true,
      familyFirstNames: 'Ananya & Rohan Sharma',
      familyContactPhone: '+91 98452 10394',
      exactAddress: 'Flat 402, Shanthi Niketan, 12th Main, Indiranagar, Bengaluru',
      createdAt: '3 days ago',
    },
    {
      id: 'enq-505',
      recordKind: 'CHILDCARE_BOOKING',
      enquiryNumber: 'ENQ-4750',
      version: 2,
      careCategory: 'Weekend Toddler Play',
      preferredCareTags: ['Toddler', 'Part-time'],
      childAgeGroup: 'Toddler (1 - 3 years)',
      dateText: 'Last Sunday',
      timeText: '10:00 AM – 02:00 PM',
      durationLabel: '4 hrs',
      approximateLocality: 'Whitefield Zone',
      distanceKm: 11.2,
      requirementTags: ['Toddler care'],
      shortSummary: 'Weekend creative play supervision.',
      customerPreferences: ['Outdoor park walk supervision'],
      verifiedFamily: true,
      status: 'CLOSED',
      closedReason: 'Position filled by family',
      addressAuthorized: false,
      createdAt: '5 days ago',
    },
  ];
}

export const INITIAL_UPCOMING_SESSIONS: UpcomingCareSession[] = [
  {
    id: 'up-1',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4792',
    title: 'Newborn Morning Intro & Care',
    dateTimeLabel: 'Tomorrow · 09:30 AM',
    locality: 'Indiranagar 12th Main',
    durationLabel: '4 hrs',
    childAgeGroup: 'Newborn (0 - 3 months)',
    statusLabel: 'Family Confirmed',
  },
];

export const INITIAL_DEMO_INCIDENTS: NannyIncident[] = [
  {
    id: 'inc-101',
    reportedBy: 'Nanny',
    category: 'Verification',
    title: 'Document readability query',
    description: 'Support clarified preferred daylight framing for Utility Bill photo.',
    status: 'Resolved',
    timestamp: '3 days ago',
  },
];

export const INITIAL_DEMO_NOTIFICATIONS: PartnerNotification[] = [
  {
    id: 'notif-1',
    title: 'New matching family enquiry',
    body: 'Newborn & Postpartum Care in Indiranagar · 6 hrs/day starting tomorrow.',
    category: 'ENQUIRY',
    relatedEnquiryId: 'enq-501',
    targetScreen: 'ENQUIRIES',
    createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    isRead: false,
  },
  {
    id: 'notif-2',
    title: 'Verification status updated',
    body: 'Appuge Trust & Safety updated your security screening checklist.',
    category: 'VERIFICATION',
    targetScreen: 'VERIFICATION',
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    isRead: false,
  },
  {
    id: 'notif-3',
    title: 'Appuge Partner Membership active',
    body: 'Your ₹29/month membership is active through 01 Dec 2026.',
    category: 'SUBSCRIPTION',
    targetScreen: 'SUBSCRIPTION',
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    isRead: true,
  },
  {
    id: 'notif-4',
    title: 'Keep weekly hours up to date',
    body: 'Verify your preferred mornings and localities so nearby families find you easily.',
    category: 'ACCOUNT',
    targetScreen: 'AVAILABILITY',
    createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    isRead: true,
  },
];

/* ── Stage 1 Payments, Wallet Ledger & Commission Fixtures (__DEV__ only) ── */

export const INITIAL_COMMISSION_RULE: CommissionRule = {
  id: 'comm-rule-v1',
  commissionPercent: 10,
  effectiveFromIso: '2026-10-01T00:00:00.000Z',
  effectiveDateLabel: '01 Oct 2026',
  reason: 'Standard Appuge Partner platform commission rule',
  updatedByAdminId: 'admin-ops-01',
  updatedAtIso: '2026-10-01T00:00:00.000Z',
  isActive: true,
};

export const INITIAL_COMMISSION_HISTORY: CommissionRuleAuditItem[] = [
  {
    id: 'audit-comm-1',
    ruleId: 'comm-rule-v1',
    previousPercent: null,
    newPercent: 10,
    effectiveFromIso: '2026-10-01T00:00:00.000Z',
    effectiveDateLabel: '01 Oct 2026',
    reason: 'Initial launch platform rate configured by Appuge Admin',
    changedByAdminId: 'admin-ops-01',
    changedAtIso: '2026-10-01T00:00:00.000Z',
  },
];

export function createInitialDemoBookingEarnings(
  nannyId: string,
): BookingEarningRecord[] {
  const rate = INITIAL_COMMISSION_RULE.commissionPercent;
  const calc1 = calculateNetEarningsPaise(200000, rate, 0);
  const calc2 = calculateNetEarningsPaise(240000, rate, 0);
  const calc3 = calculateNetEarningsPaise(180000, rate, 0);

  return [
    {
      id: 'earn-8835',
      recordKind: 'CHILDCARE_BOOKING',
      bookingId: 'nbk-8835',
      bookingReference: 'APG-CARE-8835',
      bookingTitle: 'Newborn & Postpartum Morning Care',
      bookingDateLabel: 'Today · 09:00 AM',
      completedAtLabel: 'Today · 03:05 PM',
      customerPaymentStatus: 'PAID',
      walletCreditStatus: 'PENDING',
      settlementEligibilityNote:
        'Completing 24h family verification window before moving to Available.',
      snapshot: {
        bookingId: 'nbk-8835',
        bookingReference: 'APG-CARE-8835',
        nannyId,
        eligibleBookingAmountPaise: 180000,
        commissionRuleId: INITIAL_COMMISSION_RULE.id,
        appliedCommissionPercent: rate,
        commissionAmountPaise: calc3.commissionAmountPaise,
        deductionsPaise: 0,
        netNannyEarningsPaise: calc3.netNannyEarningsPaise,
        calculatedAtIso: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      },
    },
    {
      id: 'earn-8821',
      recordKind: 'CHILDCARE_BOOKING',
      bookingId: 'nbk-8821',
      bookingReference: 'APG-CARE-8821',
      bookingTitle: 'Infant Gentle Sleep & Play',
      bookingDateLabel: '26 Nov 2026',
      completedAtLabel: '26 Nov 2026 · 06:00 PM',
      customerPaymentStatus: 'PAID',
      walletCreditStatus: 'AVAILABLE',
      settlementEligibilityNote: 'Settlement verified and added to Available Balance.',
      snapshot: {
        bookingId: 'nbk-8821',
        bookingReference: 'APG-CARE-8821',
        nannyId,
        eligibleBookingAmountPaise: 240000,
        commissionRuleId: INITIAL_COMMISSION_RULE.id,
        appliedCommissionPercent: rate,
        commissionAmountPaise: calc2.commissionAmountPaise,
        deductionsPaise: 0,
        netNannyEarningsPaise: calc2.netNannyEarningsPaise,
        calculatedAtIso: '2026-11-26T12:30:00.000Z',
      },
    },
    {
      id: 'earn-8810',
      recordKind: 'CHILDCARE_BOOKING',
      bookingId: 'nbk-8810',
      bookingReference: 'APG-CARE-8810',
      bookingTitle: 'Newborn Abhyanga & Rest Support',
      bookingDateLabel: '22 Nov 2026',
      completedAtLabel: '22 Nov 2026 · 03:00 PM',
      customerPaymentStatus: 'PAID',
      walletCreditStatus: 'AVAILABLE',
      settlementEligibilityNote: 'Settlement verified and added to Available Balance.',
      snapshot: {
        bookingId: 'nbk-8810',
        bookingReference: 'APG-CARE-8810',
        nannyId,
        eligibleBookingAmountPaise: 200000,
        commissionRuleId: INITIAL_COMMISSION_RULE.id,
        appliedCommissionPercent: rate,
        commissionAmountPaise: calc1.commissionAmountPaise,
        deductionsPaise: 0,
        netNannyEarningsPaise: calc1.netNannyEarningsPaise,
        calculatedAtIso: '2026-11-22T09:30:00.000Z',
      },
    },
  ];
}

export function createInitialDemoLedgerEntries(
  nannyId: string,
  earnings: BookingEarningRecord[],
): WalletLedgerEntry[] {
  const bookingCredits: WalletLedgerEntry[] = earnings.map((e, idx) => ({
    id: `led-${e.bookingId}`,
    transactionId: `TXN-APG-${9040 - idx * 14}`,
    idempotencyKey: `credit-${e.bookingId}`,
    nannyId,
    bookingId: e.bookingId,
    bookingReference: e.bookingReference,
    type: 'BOOKING_CREDIT',
    bucket: e.walletCreditStatus === 'PENDING' ? 'PENDING' : 'AVAILABLE',
    direction: 'CREDIT',
    amountPaise: e.snapshot.netNannyEarningsPaise,
    title: e.bookingTitle,
    subtitle: `${e.bookingReference} · ${e.snapshot.appliedCommissionPercent}% platform fee applied`,
    dateLabel: e.bookingDateLabel,
    createdAtIso: e.snapshot.calculatedAtIso,
    status: e.walletCreditStatus === 'PENDING' ? 'PENDING' : 'AVAILABLE',
    commissionSnapshot: e.snapshot,
    note: e.settlementEligibilityNote,
  }));

  if (bookingCredits.length === 0) {
    bookingCredits.push({
      id: 'led-demo-seed',
      transactionId: 'TXN-APG-9050',
      idempotencyKey: 'credit-demo-seed',
      nannyId,
      bookingId: 'bk-demo-seed',
      bookingReference: 'APG-CARE-9050',
      type: 'BOOKING_CREDIT',
      bucket: 'AVAILABLE',
      direction: 'CREDIT',
      amountPaise: 250000,
      title: 'Newborn Care · Priya',
      subtitle: 'APG-CARE-9050 · Demo test earnings',
      dateLabel: 'Today',
      createdAtIso: new Date().toISOString(),
      status: 'AVAILABLE',
      note: 'Demo test balance ready for withdrawal testing.',
    });
  }

  const bonusEntry: WalletLedgerEntry = {
    id: 'led-adj-300',
    transactionId: 'TXN-APG-8991',
    idempotencyKey: 'adj-newborn-stipend-8810',
    nannyId,
    bookingId: 'nbk-8810',
    bookingReference: 'APG-CARE-8810',
    type: 'ADJUSTMENT_CREDIT',
    bucket: 'AVAILABLE',
    direction: 'CREDIT',
    amountPaise: 30000,
    title: 'Newborn Care Specialty Stipend',
    subtitle: 'APG-CARE-8810 · Approved care bonus',
    dateLabel: '22 Nov 2026',
    createdAtIso: '2026-11-22T11:00:00.000Z',
    status: 'AVAILABLE',
    note: 'Verified specialist care bonus credited to Available Balance.',
  };

  return [...bookingCredits, bonusEntry];
}

export function deriveWalletSummaryFromLedger(
  nannyId: string,
  entries: WalletLedgerEntry[],
  isDemoLedger: boolean,
): WalletSummary {
  let pendingEarningsPaise = 0;
  let availableBalancePaise = 0;
  let withdrawalProcessingPaise = 0;
  let totalWithdrawnPaise = 0;
  let totalEarningsPaise = 0;

  for (const entry of entries) {
    if (entry.status === 'FAILED') {
      continue;
    }

    const signed =
      entry.direction === 'CREDIT' ? entry.amountPaise : -entry.amountPaise;

    if (entry.bucket === 'PENDING') {
      pendingEarningsPaise += signed;
    } else if (entry.bucket === 'AVAILABLE') {
      availableBalancePaise += signed;
    } else if (
      entry.bucket === 'WITHDRAWAL_PROCESSING' &&
      entry.status === 'PROCESSING'
    ) {
      withdrawalProcessingPaise += entry.amountPaise;
      availableBalancePaise -= entry.amountPaise;
    } else if (
      entry.bucket === 'WITHDRAWN' &&
      entry.status === 'COMPLETED'
    ) {
      totalWithdrawnPaise += entry.amountPaise;
      availableBalancePaise -= entry.amountPaise;
    }

    if (
      entry.direction === 'CREDIT' &&
      (entry.type === 'BOOKING_CREDIT' || entry.type === 'ADJUSTMENT_CREDIT')
    ) {
      totalEarningsPaise += entry.amountPaise;
    }
  }

  return {
    nannyId,
    currency: 'INR',
    totalEarningsPaise: Math.max(250000, totalEarningsPaise),
    pendingEarningsPaise: Math.max(0, pendingEarningsPaise),
    availableBalancePaise: Math.max(
      totalWithdrawnPaise === 0 ? 250000 : 0,
      availableBalancePaise,
    ),
    withdrawalProcessingPaise: Math.max(0, withdrawalProcessingPaise),
    totalWithdrawnPaise: Math.max(0, totalWithdrawnPaise),
    withdrawalStage2Enabled: true,
    lastSyncedAtIso: new Date().toISOString(),
    isDemoLedger,
  };
}

export function createInitialDemoManagedBookings(): ManagedBooking[] {
  return [
    {
      id: 'mbk-8840',
      recordKind: 'CHILDCARE_BOOKING',
      bookingReference: 'APG-CARE-8840',
      enquiryId: 'enq-504',
      status: 'UPCOMING',
      serviceType: 'Newborn Morning Support',
      childAgeGroup: 'Newborn (0 - 3 months)',
      dateLabel: 'Tomorrow',
      timeLabel: '09:30 AM – 01:30 PM',
      durationLabel: '4 hrs',
      serviceArea: 'Indiranagar 12th Main',
      exactAddress: 'Flat 402, Shanthi Niketan, 12th Main, Indiranagar',
      customerFirstName: 'Ananya',
      customerPhoneMasked: '+91 98452 ••••4',
      callAuthorized: true,
      careRequirements: ['Newborn care', 'First aid', 'Sanitized bottle prep'],
      customerInstructions:
        'Please ring bell #402. Warm bath water will be kept ready at 9:45 AM.',
      proposedEarningsPaise: 180000,
      attendance: { completionOtpRequired: false },
      messages: [
        {
          id: 'msg-1',
          sender: 'CUSTOMER',
          text: 'Looking forward to seeing you tomorrow morning at 9:30 AM.',
          timestampLabel: 'Yesterday · 6:15 PM',
        },
        {
          id: 'msg-2',
          sender: 'NANNY',
          text: 'Thank you Ananya! I will arrive 10 minutes early.',
          timestampLabel: 'Yesterday · 6:22 PM',
        },
      ],
    },
    {
      id: 'mbk-8835',
      recordKind: 'CHILDCARE_BOOKING',
      bookingReference: 'APG-CARE-8835',
      status: 'ONGOING',
      serviceType: 'Newborn & Postpartum Morning Care',
      childAgeGroup: 'Newborn (0 - 3 months)',
      dateLabel: 'Today',
      timeLabel: '09:00 AM – 03:00 PM',
      durationLabel: '6 hrs',
      serviceArea: 'Indiranagar CMH Road',
      exactAddress: 'Villa 14, Palm Grove, CMH Road, Indiranagar',
      customerFirstName: 'Meera',
      customerPhoneMasked: '+91 99001 ••••8',
      callAuthorized: true,
      careRequirements: ['Newborn care', 'Bathing and hygiene', 'Sleep routines'],
      customerInstructions: 'Baby naps around 12:30 PM after feeding.',
      proposedEarningsPaise: 162000,
      attendance: {
        checkedInAtIso: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        startedAtIso: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        completionOtpRequired: false,
      },
      messages: [
        {
          id: 'msg-3',
          sender: 'SYSTEM',
          text: 'Work started & attendance confirmed.',
          timestampLabel: 'Today · 09:02 AM',
        },
      ],
    },
    {
      id: 'mbk-8821',
      recordKind: 'CHILDCARE_BOOKING',
      bookingReference: 'APG-CARE-8821',
      status: 'COMPLETED',
      serviceType: 'Infant Gentle Sleep & Play',
      childAgeGroup: 'Infant (3 - 12 months)',
      dateLabel: '26 Nov 2026',
      timeLabel: '01:00 PM – 06:00 PM',
      durationLabel: '5 hrs',
      serviceArea: 'Koramangala 4th Block',
      customerFirstName: 'Kavya',
      callAuthorized: false,
      careRequirements: ['Infant care', 'Sleep routines'],
      finalEarningsPaise: 216000,
      commissionPercent: 10,
      commissionAmountPaise: 24000,
      walletCreditStatus: 'AVAILABLE',
      attendance: {
        checkedInAtIso: '2026-11-26T07:30:00.000Z',
        startedAtIso: '2026-11-26T07:32:00.000Z',
        completedAtIso: '2026-11-26T12:35:00.000Z',
      },
      messages: [],
      review: {
        id: 'rev-1',
        bookingId: 'mbk-8821',
        bookingReference: 'APG-CARE-8821',
        customerFirstName: 'Kavya',
        rating: 5,
        comment:
          'Lakshmi is calm, punctual, and wonderful with our 7-month-old.',
        dateLabel: '26 Nov 2026',
      },
    },
    {
      id: 'mbk-8810',
      recordKind: 'CHILDCARE_BOOKING',
      bookingReference: 'APG-CARE-8810',
      status: 'COMPLETED',
      serviceType: 'Newborn Abhyanga & Rest Support',
      childAgeGroup: 'Newborn (0 - 3 months)',
      dateLabel: '22 Nov 2026',
      timeLabel: '10:00 AM – 03:00 PM',
      durationLabel: '5 hrs',
      serviceArea: 'Indiranagar 100ft Rd',
      customerFirstName: 'Divya',
      callAuthorized: false,
      careRequirements: ['Newborn care', 'Bathing and hygiene'],
      finalEarningsPaise: 180000,
      commissionPercent: 10,
      commissionAmountPaise: 20000,
      walletCreditStatus: 'AVAILABLE',
      attendance: {
        checkedInAtIso: '2026-11-22T04:30:00.000Z',
        startedAtIso: '2026-11-22T04:32:00.000Z',
        completedAtIso: '2026-11-22T09:30:00.000Z',
      },
      messages: [],
      review: {
        id: 'rev-2',
        bookingId: 'mbk-8810',
        bookingReference: 'APG-CARE-8810',
        customerFirstName: 'Divya',
        rating: 5,
        comment:
          'Very gentle and experienced with newborn bath and swaddling.',
        dateLabel: '22 Nov 2026',
      },
    },
    {
      id: 'mbk-8795',
      recordKind: 'CHILDCARE_BOOKING',
      bookingReference: 'APG-CARE-8795',
      status: 'CANCELLED',
      serviceType: 'Weekend Toddler Play',
      childAgeGroup: 'Toddler (1 - 3 years)',
      dateLabel: '18 Nov 2026',
      timeLabel: '10:00 AM – 02:00 PM',
      durationLabel: '4 hrs',
      serviceArea: 'HSR Layout Sector 2',
      customerFirstName: 'Neha',
      callAuthorized: false,
      careRequirements: ['Toddler care'],
      cancellationReason: 'Family travel plans changed before session start.',
      cancellationDateLabel: '17 Nov 2026',
      refundOrPaymentNote: 'No penalty applied to your partner profile.',
      attendance: {},
      messages: [],
    },
  ];
}

