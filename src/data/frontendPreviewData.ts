import {
  CustomerEnquiry,
  ManagedBooking,
  PartnerNotification,
  PartnerProfile,
} from '../types/domain';
import { DEMO_VERIFIED_PARTNER, createInitialDemoEnquiries } from './demoFixtures';

export type RequestMatchLevel = 'Strong match' | 'Good match' | 'Partial match';

export interface RequestMatchSummary {
  level: RequestMatchLevel;
  reasons: string[];
  evaluated: number;
}

export function getRequestMatchSummary(
  profile: PartnerProfile | null,
  enquiry: CustomerEnquiry,
): RequestMatchSummary {
  if (!profile) {
    return { level: 'Partial match', reasons: ['Profile information unavailable'], evaluated: 0 };
  }

  const reasons: string[] = [];
  let matches = 0;
  let evaluated = 0;

  const careTypes = [
    ...(profile.careTypes || []),
    ...(profile.preferredCare || []),
  ].map(value => value.toLowerCase());
  if (careTypes.length > 0) {
    evaluated += 1;
    if (careTypes.some(value => enquiry.careCategory.toLowerCase().includes(value))) {
      matches += 1;
      reasons.push('Care type matches');
    } else {
      reasons.push('Care type needs review');
    }
  }

  if (enquiry.childAgeGroup) {
    evaluated += 1;
    const ageGroups = (profile.ageGroups || profile.supportedAgeGroups || [])
      .map(value => value.toLowerCase());
    if (ageGroups.some(value =>
      enquiry.childAgeGroup.toLowerCase().includes(value.split(/[ (]/)[0]),
    )) {
      matches += 1;
      reasons.push('Age group matches');
    } else {
      reasons.push('Age group needs review');
    }
  }

  if (profile.serviceAreas.length > 0) {
    evaluated += 1;
    if (
      profile.serviceAreas.some(area =>
        enquiry.approximateLocality.toLowerCase().includes(area.toLowerCase()) ||
        area.toLowerCase().includes(enquiry.approximateLocality.toLowerCase()),
      )
    ) {
      matches += 1;
      reasons.push('Locality matches');
    } else if (enquiry.distanceKm <= (profile.serviceRadiusKm || 15)) {
      matches += 1;
      reasons.push('Within service radius');
    } else {
      reasons.push('Outside listed service area');
    }
  }

  const level: RequestMatchLevel =
    evaluated > 0 && matches === evaluated
      ? 'Strong match'
      : matches >= 2
        ? 'Good match'
        : 'Partial match';

  return { level, reasons, evaluated };
}

export interface HomeTimelineItem {
  id: string;
  time: string;
  title: string;
  subtitle: string;
  state: 'completed' | 'current' | 'upcoming';
  icon: 'availability' | 'booking' | 'session';
}

export function buildHomeTimeline(
  workingHours: PartnerProfile['workingHours'],
  bookings: ManagedBooking[],
): HomeTimelineItem[] {
  const items: HomeTimelineItem[] = [
    {
      id: 'availability',
      time: workingHours.startTime,
      title: 'Availability begins',
      subtitle: `${workingHours.activeDays.join(', ')} · ${workingHours.shiftPreference}`,
      state: 'upcoming',
      icon: 'availability',
    },
  ];

  for (const booking of bookings.slice(0, 3)) {
    items.push({
      id: booking.id,
      time: booking.timeLabel,
      title: booking.status === 'ONGOING' ? 'Care session in progress' : booking.serviceType,
      subtitle: `${booking.customerFirstName} · ${booking.durationLabel}`,
      state:
        booking.status === 'COMPLETED'
          ? 'completed'
          : booking.status === 'ONGOING'
            ? 'current'
            : 'upcoming',
      icon: booking.status === 'ONGOING' ? 'session' : 'booking',
    });
  }

  items.push({
    id: 'availability-end',
    time: workingHours.endTime,
    title: 'Availability period ends',
    subtitle: 'Rest and personal time',
    state: 'upcoming',
    icon: 'availability',
  });

  return items;
}

export const PREVIEW_WEEKLY_EARNINGS = [
  { label: 'Mon', paise: 125000 },
  { label: 'Tue', paise: 168000 },
  { label: 'Wed', paise: 142000 },
  { label: 'Thu', paise: 215000 },
  { label: 'Fri', paise: 188000 },
  { label: 'Sat', paise: 246000 },
  { label: 'Sun', paise: 98000 },
] as const;

export const PREVIEW_MONTHLY_EARNINGS = [
  { label: 'Week 1', paise: 485000 },
  { label: 'Week 2', paise: 620000 },
  { label: 'Week 3', paise: 558000 },
  { label: 'Week 4', paise: 706000 },
] as const;

export interface PreviewNanny {
  id: string;
  profile: PartnerProfile;
  initials: string;
  verificationLabel: 'Verified' | 'Under Review';
}

export const PREVIEW_NANNIES: PreviewNanny[] = [
  {
    id: 'preview-lakshmi',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-lakshmi',
      fullName: 'Lakshmi Devi R.',
      age: 34,
      city: 'Bengaluru',
      locality: 'Indiranagar',
      serviceAreas: ['Indiranagar', 'Domlur', 'Koramangala'],
      experienceYears: 8,
      headline: 'Newborn & Postpartum Specialist',
      hourlyRate: 350,
      expectedMonthlySalary: 32000,
    },
    initials: 'LD',
    verificationLabel: 'Verified',
  },
  {
    id: 'preview-priya',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-priya',
      fullName: 'Priya Nair',
      age: 29,
      locality: 'HSR Layout',
      serviceAreas: ['HSR Layout', 'Koramangala', 'Jayanagar'],
      experienceYears: 5,
      headline: 'Infant Care & Feeding Specialist',
      languages: ['English', 'Malayalam', 'Hindi'],
      hourlyRate: 300,
      expectedMonthlySalary: 28000,
    },
    initials: 'PN',
    verificationLabel: 'Verified',
  },
  {
    id: 'preview-meera',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-meera',
      fullName: 'Meera Krishnan',
      age: 31,
      locality: 'Jayanagar',
      serviceAreas: ['Jayanagar', 'JP Nagar', 'Banashankari'],
      experienceYears: 6,
      headline: 'Toddler Development Nanny',
      languages: ['Tamil', 'English', 'Kannada'],
      preferredCare: ['Toddler', 'Infant', 'Daytime'],
      hourlyRate: 280,
      expectedMonthlySalary: 26000,
    },
    initials: 'MK',
    verificationLabel: 'Verified',
  },
  {
    id: 'preview-anita',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-anita',
      fullName: 'Anita Fernandes',
      age: 36,
      locality: 'Whitefield',
      serviceAreas: ['Whitefield', 'Marathahalli', 'Varthur'],
      experienceYears: 10,
      headline: 'Full-Time Family Care Professional',
      languages: ['English', 'Hindi', 'Konkani'],
      preferredWorkType: 'Full-time',
      hourlyRate: 390,
      expectedMonthlySalary: 36000,
    },
    initials: 'AF',
    verificationLabel: 'Verified',
  },
  {
    id: 'preview-sowmya',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-sowmya',
      fullName: 'Sowmya Rao',
      age: 27,
      locality: 'Yelahanka',
      serviceAreas: ['Yelahanka', 'Hebbal', 'Jakkur'],
      experienceYears: 4,
      headline: 'Weekend & Toddler Care',
      languages: ['Kannada', 'English', 'Telugu'],
      preferredCare: ['Toddler', 'Part-time', 'Daytime'],
      hourlyRate: 260,
      expectedMonthlySalary: 22000,
    },
    initials: 'SR',
    verificationLabel: 'Verified',
  },
  {
    id: 'preview-aisha',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-aisha',
      fullName: 'Aisha Khan',
      age: 30,
      locality: 'Frazer Town',
      serviceAreas: ['Frazer Town', 'Ulsoor', 'Cox Town'],
      experienceYears: 7,
      headline: 'Postnatal & Infant Wellness',
      languages: ['Urdu', 'Hindi', 'English'],
      preferredCare: ['Newborn', 'Infant', 'Full-time'],
      hourlyRate: 340,
      expectedMonthlySalary: 31000,
    },
    initials: 'AK',
    verificationLabel: 'Verified',
  },
  {
    id: 'preview-divya',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-divya',
      fullName: 'Divya Shetty',
      age: 33,
      locality: 'Electronic City',
      serviceAreas: ['Electronic City', 'Bommanahalli', 'Sarjapur Road'],
      experienceYears: 9,
      headline: 'Night Care & Infant Nanny',
      languages: ['Kannada', 'Tulu', 'English'],
      preferredCare: ['Infant', 'Night-time', 'Full-time'],
      hourlyRate: 420,
      expectedMonthlySalary: 38000,
    },
    initials: 'DS',
    verificationLabel: 'Verified',
  },
  {
    id: 'preview-radhika',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-radhika',
      fullName: 'Radhika Iyer',
      age: 35,
      locality: 'Malleshwaram',
      serviceAreas: ['Malleshwaram', 'Seshadripuram', 'Rajajinagar'],
      experienceYears: 12,
      headline: 'Experienced Live-In Care Nanny',
      languages: ['Tamil', 'Kannada', 'English'],
      preferredCare: ['Toddler', 'Full-time', 'Live-in'],
      hourlyRate: 450,
      expectedMonthlySalary: 42000,
    },
    initials: 'RI',
    verificationLabel: 'Verified',
  },
  {
    id: 'preview-neha',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-neha',
      fullName: 'Neha Gupta',
      age: 28,
      locality: 'Bellandur',
      serviceAreas: ['Bellandur', 'Sarjapur Road', 'Outer Ring Road'],
      experienceYears: 3,
      headline: 'Part-Time Infant Care',
      languages: ['Hindi', 'English', 'Punjabi'],
      preferredCare: ['Infant', 'Part-time'],
      hourlyRate: 240,
      expectedMonthlySalary: 20000,
    },
    initials: 'NG',
    verificationLabel: 'Under Review',
  },
  {
    id: 'preview-kavya',
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id: 'preview-kavya',
      fullName: 'Kavya Bhat',
      age: 32,
      locality: 'Basavanagudi',
      serviceAreas: ['Basavanagudi', 'Banashankari', 'JP Nagar'],
      experienceYears: 7,
      headline: 'Infant Routines & Preschool Support',
      languages: ['Kannada', 'Hindi', 'English'],
      preferredCare: ['Infant', 'Toddler', 'Daytime'],
      hourlyRate: 310,
      expectedMonthlySalary: 29000,
    },
    initials: 'KB',
    verificationLabel: 'Under Review',
  },
];

const baseRequests = createInitialDemoEnquiries();

export const PREVIEW_REQUESTS: CustomerEnquiry[] = [
  ...baseRequests,
  {
    id: 'enq-506',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4742',
    version: 1,
    careCategory: 'Weekend Newborn Support',
    preferredCareTags: ['Newborn', 'Part-time'],
    childAgeGroup: 'Newborn (0 - 3 months)',
    dateText: 'Saturday',
    timeText: '08:00 AM – 02:00 PM',
    durationLabel: '6 hrs · Weekend',
    approximateLocality: 'JP Nagar 7th Phase Zone',
    distanceKm: 6.2,
    requirementTags: ['Newborn care', 'Weekend availability'],
    shortSummary: 'Weekend newborn routine support for a working family.',
    customerPreferences: ['Calm routine', 'Sterilized feeding tools'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '20 mins ago',
    expiresAtLabel: 'Closes in 12h',
    proposedEarningsPaise: 220000,
  },
  {
    id: 'enq-507',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4738',
    version: 1,
    careCategory: 'Toddler Daytime Play',
    preferredCareTags: ['Toddler', 'Daytime'],
    childAgeGroup: 'Toddler (1 - 3 years)',
    dateText: 'Weekdays',
    timeText: '09:00 AM – 05:00 PM',
    durationLabel: '8 hrs / day',
    approximateLocality: 'Electronic City Phase 1',
    distanceKm: 12.4,
    requirementTags: ['Creative play', 'Meal supervision'],
    shortSummary: 'Active toddler requiring planned indoor and outdoor play.',
    customerPreferences: ['Story time', 'No-screen play'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '35 mins ago',
    expiresAtLabel: 'Closes in 24h',
    proposedEarningsPaise: 285000,
  },
  {
    id: 'enq-508',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4729',
    version: 1,
    careCategory: 'Newborn Care with Cooking',
    preferredCareTags: ['Newborn', 'Live-in'],
    childAgeGroup: 'Newborn (0 - 3 months)',
    dateText: 'Full-time · 6 days',
    timeText: '08:00 AM – 08:00 PM',
    durationLabel: '12 hrs / day',
    approximateLocality: 'Hebbal Kempapura',
    distanceKm: 9.8,
    requirementTags: ['Newborn care', 'Cooking assistance'],
    shortSummary: 'Postnatal family needs newborn care and simple vegetarian cooking.',
    customerPreferences: ['Vegetarian cooking', 'Live-in support'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '45 mins ago',
    expiresAtLabel: 'Closes in 3 days',
    proposedEarningsPaise: 420000,
  },
  {
    id: 'enq-509',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4724',
    version: 1,
    careCategory: 'Infant Bath and Night Routine',
    preferredCareTags: ['Infant', 'Night-time'],
    childAgeGroup: 'Infant (3 - 12 months)',
    dateText: 'Mon–Thu',
    timeText: '07:00 PM – 07:00 AM',
    durationLabel: '12 hrs / night',
    approximateLocality: 'Frazer Town',
    distanceKm: 5.1,
    requirementTags: ['Night care', 'Bath routine'],
    shortSummary: 'Night infant settling and parent handover support.',
    customerPreferences: ['Sleep routine', 'Bottle hygiene'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '1 hr ago',
    expiresAtLabel: 'Closes in 36h',
    proposedEarningsPaise: 390000,
  },
  {
    id: 'enq-510',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4718',
    version: 1,
    careCategory: 'Toddler School Pickup',
    preferredCareTags: ['Toddler', 'Part-time'],
    childAgeGroup: 'Toddler (1 - 3 years)',
    dateText: 'Monday–Friday',
    timeText: '02:00 PM – 07:00 PM',
    durationLabel: '5 hrs / day',
    approximateLocality: 'Yelahanka New Town',
    distanceKm: 10.6,
    requirementTags: ['School pickup', 'Snack preparation'],
    shortSummary: 'After-school pickup, snack and early-evening play.',
    customerPreferences: ['Own vehicle preferred'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '2 hrs ago',
    expiresAtLabel: 'Closes in 2 days',
    proposedEarningsPaise: 260000,
  },
  {
    id: 'enq-511',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4707',
    version: 1,
    careCategory: 'Infant Care with Housekeeping',
    preferredCareTags: ['Infant', 'Full-time'],
    childAgeGroup: 'Infant (3 - 12 months)',
    dateText: 'Starts Monday',
    timeText: '09:00 AM – 06:00 PM',
    durationLabel: '9 hrs / day',
    approximateLocality: 'Bellandur Central',
    distanceKm: 7.7,
    requirementTags: ['Infant care', 'Light housekeeping'],
    shortSummary: 'Infant care with simple nursery and kitchen housekeeping.',
    customerPreferences: ['Light housekeeping only', 'English preferred'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '3 hrs ago',
    expiresAtLabel: 'Closes in 4 days',
    proposedEarningsPaise: 310000,
  },
  {
    id: 'enq-512',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4699',
    version: 1,
    careCategory: 'Twin Toddler Care',
    preferredCareTags: ['Toddler', 'Full-time'],
    childAgeGroup: 'Toddler (1 - 3 years)',
    dateText: 'Weekdays',
    timeText: '07:30 AM – 04:30 PM',
    durationLabel: '9 hrs / day',
    approximateLocality: 'Sarjapur Road',
    distanceKm: 14.2,
    requirementTags: ['Twin care', 'Outdoor play'],
    shortSummary: 'Twin toddlers need energetic, structured daytime care.',
    customerPreferences: ['Twin-care experience', 'Daily activity log'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '4 hrs ago',
    expiresAtLabel: 'Closes in 5 days',
    proposedEarningsPaise: 360000,
  },
  {
    id: 'enq-513',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4688',
    version: 1,
    careCategory: 'Infant Development Play',
    preferredCareTags: ['Infant', 'Part-time'],
    childAgeGroup: 'Infant (3 - 12 months)',
    dateText: 'Tue, Thu, Sat',
    timeText: '10:00 AM – 02:00 PM',
    durationLabel: '4 hrs / visit',
    approximateLocality: 'Malleshwaram',
    distanceKm: 8.9,
    requirementTags: ['Tummy time', 'Weaning support'],
    shortSummary: 'Infant development sessions with family-prepared meals.',
    customerPreferences: ['Experience with tummy time', 'Calm communication'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '5 hrs ago',
    expiresAtLabel: 'Closes in 30h',
    proposedEarningsPaise: 195000,
  },
  {
    id: 'enq-514',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4677',
    version: 1,
    careCategory: 'Weekend School-Age Care',
    preferredCareTags: ['Toddler', 'Part-time'],
    childAgeGroup: 'Pre-school (3 - 5 years)',
    dateText: 'Saturday and Sunday',
    timeText: '11:00 AM – 06:00 PM',
    durationLabel: '7 hrs / weekend day',
    approximateLocality: 'Rajajinagar',
    distanceKm: 7.3,
    requirementTags: ['Homework support', 'Outdoor play'],
    shortSummary: 'Two-school-age children need weekend homework and outdoor play.',
    customerPreferences: ['Homework encouragement', 'No screen time'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '6 hrs ago',
    expiresAtLabel: 'Closes in 48h',
    proposedEarningsPaise: 230000,
  },
  {
    id: 'enq-515',
    recordKind: 'CHILDCARE_BOOKING',
    enquiryNumber: 'ENQ-4661',
    version: 1,
    careCategory: 'Live-In Toddler & Newborn Support',
    preferredCareTags: ['Toddler', 'Newborn', 'Live-in'],
    childAgeGroup: 'Toddler (1 - 3 years)',
    dateText: 'Month-long assignment',
    timeText: 'Flexible 24-hour handover',
    durationLabel: '30 days',
    approximateLocality: 'Basavanagudi',
    distanceKm: 4.8,
    requirementTags: ['Live-in care', 'Sibling support'],
    shortSummary: 'Family needs live-in help for toddler and newborn sibling.',
    customerPreferences: ['Separate room provided', 'One weekly rest day'],
    verifiedFamily: true,
    status: 'NEW',
    addressAuthorized: false,
    createdAt: '8 hrs ago',
    expiresAtLabel: 'Closes in 7 days',
    proposedEarningsPaise: 950000,
  },
];

export const PREVIEW_BOOKINGS: ManagedBooking[] = [
  {
    id: 'booking-upcoming-1',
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
    customerPhoneMasked: '+91 98452 ••••94',
    callAuthorized: true,
    careRequirements: ['Newborn care', 'First aid'],
    customerInstructions: 'Warm bath setup and newborn feeding log.',
    proposedEarningsPaise: 140000,
    walletCreditStatus: 'PENDING',
    attendance: { completionOtpRequired: true },
    messages: [
      {
        id: 'msg-1',
        sender: 'CUSTOMER',
        text: 'Please arrive 10 minutes early for a quick introduction.',
        timestampLabel: 'Yesterday, 6:15 PM',
      },
    ],
  },
  {
    id: 'booking-ongoing-1',
    recordKind: 'CHILDCARE_BOOKING',
    bookingReference: 'APG-CARE-8835',
    enquiryId: 'enq-502',
    status: 'ONGOING',
    serviceType: 'Newborn & Postpartum Morning Care',
    childAgeGroup: 'Infant (3 - 12 months)',
    dateLabel: 'Today',
    timeLabel: '09:00 AM – 03:00 PM',
    durationLabel: '6 hrs',
    serviceArea: 'Koramangala 4th Block',
    exactAddress: 'Apartment 18B, 4th Block, Koramangala',
    customerFirstName: 'Meera',
    customerPhoneMasked: '+91 99001 ••••18',
    callAuthorized: true,
    careRequirements: ['Infant care', 'Feeding assistance', 'Sleep routines'],
    customerInstructions: 'Keep the feeding log and confirm the next nap routine.',
    proposedEarningsPaise: 162000,
    finalEarningsPaise: 162000,
    walletCreditStatus: 'PENDING',
    attendance: {
      checkedInAtIso: new Date(Date.now() - 7 * 60 * 1000).toISOString(),
      startedAtIso: new Date(Date.now() - 7 * 60 * 1000).toISOString(),
      completionOtpRequired: true,
    },
    messages: [
      {
        id: 'msg-2',
        sender: 'CUSTOMER',
        text: 'The baby usually naps after the 11:30 AM feed.',
        timestampLabel: 'Today, 09:12 AM',
      },
    ],
  },
  {
    id: 'booking-completed-1',
    recordKind: 'CHILDCARE_BOOKING',
    bookingReference: 'APG-CARE-8810',
    status: 'COMPLETED',
    serviceType: 'Infant Gentle Sleep & Play',
    childAgeGroup: 'Infant (3 - 12 months)',
    dateLabel: '26 Nov 2026',
    timeLabel: '10:00 AM – 04:00 PM',
    durationLabel: '6 hrs',
    serviceArea: 'Jayanagar 5th Block',
    customerFirstName: 'Sahana',
    callAuthorized: false,
    careRequirements: ['Sleep routines', 'Creative play'],
    proposedEarningsPaise: 216000,
    finalEarningsPaise: 216000,
    commissionPercent: 10,
    commissionAmountPaise: 24000,
    walletCreditStatus: 'AVAILABLE',
    attendance: {
      checkedInAtIso: '2026-11-26T04:30:00.000Z',
      startedAtIso: '2026-11-26T04:30:00.000Z',
      completedAtIso: '2026-11-26T10:30:00.000Z',
      completionOtpVerified: true,
    },
    messages: [],
    review: {
      id: 'review-1',
      bookingId: 'booking-completed-1',
      bookingReference: 'APG-CARE-8810',
      customerFirstName: 'Sahana',
      rating: 5,
      comment: 'Warm, punctual and very patient with our baby.',
      dateLabel: '27 Nov 2026',
    },
  },
  {
    id: 'booking-completed-2',
    recordKind: 'CHILDCARE_BOOKING',
    bookingReference: 'APG-CARE-8798',
    status: 'COMPLETED',
    serviceType: 'Toddler Activity Morning',
    childAgeGroup: 'Toddler (1 - 3 years)',
    dateLabel: '22 Nov 2026',
    timeLabel: '08:30 AM – 01:30 PM',
    durationLabel: '5 hrs',
    serviceArea: 'HSR Layout',
    customerFirstName: 'Neeraj',
    callAuthorized: false,
    careRequirements: ['Toddler play', 'Meal supervision'],
    proposedEarningsPaise: 180000,
    finalEarningsPaise: 180000,
    commissionPercent: 10,
    commissionAmountPaise: 20000,
    walletCreditStatus: 'AVAILABLE',
    attendance: {
      checkedInAtIso: '2026-11-22T03:00:00.000Z',
      startedAtIso: '2026-11-22T03:00:00.000Z',
      completedAtIso: '2026-11-22T08:00:00.000Z',
      completionOtpVerified: true,
    },
    messages: [],
    review: {
      id: 'review-2',
      bookingId: 'booking-completed-2',
      bookingReference: 'APG-CARE-8798',
      customerFirstName: 'Neeraj',
      rating: 4,
      comment: 'Reliable and organised. Our child enjoyed the activities.',
      dateLabel: '23 Nov 2026',
    },
  },
  {
    id: 'booking-cancelled-1',
    recordKind: 'CHILDCARE_BOOKING',
    bookingReference: 'APG-CARE-8761',
    status: 'CANCELLED',
    serviceType: 'Weekend Infant Care',
    childAgeGroup: 'Infant (3 - 12 months)',
    dateLabel: '18 Nov 2026',
    timeLabel: '10:00 AM – 02:00 PM',
    durationLabel: '4 hrs',
    serviceArea: 'Whitefield',
    customerFirstName: 'Ritika',
    callAuthorized: false,
    careRequirements: ['Infant care'],
    proposedEarningsPaise: 120000,
    cancellationReason: 'Family schedule changed and the booking was no longer required.',
    cancellationDateLabel: '17 Nov 2026',
    refundOrPaymentNote: 'No nanny payout was generated for this cancelled booking.',
    attendance: {},
    messages: [],
  },
];

export const PREVIEW_NOTIFICATIONS: PartnerNotification[] = [
  {
    id: 'preview-notif-booking',
    category: 'ENQUIRY',
    title: 'New booking request',
    body: 'Ananya Sharma is looking for newborn morning care.',
    createdAt: '12 mins ago',
    isRead: false,
    targetScreen: 'ENQUIRIES',
  },
  {
    id: 'preview-notif-payment',
    category: 'PAYMENT',
    title: 'Earnings available',
    body: '₹1,620 from a completed infant care booking is ready.',
    createdAt: 'Yesterday',
    isRead: false,
    targetScreen: 'PAYMENTS',
  },
  {
    id: 'preview-notif-verification',
    category: 'VERIFICATION',
    title: 'Verification documents reviewed',
    body: 'Your profile documents have a complete review status.',
    createdAt: '2 days ago',
    isRead: true,
    targetScreen: 'VERIFICATION',
  },
  {
    id: 'preview-notif-account',
    category: 'ACCOUNT',
    title: 'Profile preview switched',
    body: 'You can continue exploring the selected fictional nanny profile.',
    createdAt: '3 days ago',
    isRead: true,
    targetScreen: 'PROFILE',
  },
];
