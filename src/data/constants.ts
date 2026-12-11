import {
  AddressDocType,
  ChildAgeGroup,
  DayKey,
  ExperienceDurationBucket,
  IdentityDocType,
  NannyExperienceSkill,
  PaymentMethodOption,
  PreferredCareType,
} from '../types/domain';

export const APPUGE_ECOSYSTEM = {
  brandName: 'Appuge',
  partnerAppTitle: 'Appuge Nanny Partner',
  welcomeTitle: 'Welcome to Appuge',
  welcomeSubtitle: 'Your care journey starts here.',
  conciergePhoneDisplay: '+91 91872 32968',
  conciergePhoneDial: '+919187232968',
  supportEmail: 'appuge.official@gmail.com',
  subscriptionPriceInr: 29,
  subscriptionPlanName: 'Appuge Partner Membership',
  website: 'https://appuge.com',
} as const;

export const COUNTRY_CODES: { code: string; label: string; iso: string }[] = [
  { code: '+91', label: 'India (+91)', iso: 'IN' },
  { code: '+971', label: 'UAE (+971)', iso: 'AE' },
  { code: '+65', label: 'Singapore (+65)', iso: 'SG' },
  { code: '+44', label: 'United Kingdom (+44)', iso: 'UK' },
  { code: '+1', label: 'United States (+1)', iso: 'US' },
];

export const PARTNER_CITIES: string[] = ['Bengaluru'];

export const SERVICE_LOCALITIES: string[] = [
  'Indiranagar',
  'Koramangala',
  'HSR Layout',
  'Whitefield',
  'Jayanagar',
  'JP Nagar',
  'Malleshwaram',
  'Hebbal',
  'Yelahanka',
  'Sarjapur Road',
  'Bellandur',
  'Sadashivanagar',
  'Richmond Town',
  'Ulsoor',
  'Banashankari',
  'Basavanagudi',
  'BTM Layout',
  'Electronic City',
  'Marathahalli',
  'Rajajinagar',
  'Bannerghatta Road',
  'Brookefield',
  'Domlur',
  'Frazer Town',
  'Hennur',
  'Kalyan Nagar',
  'Kengeri',
  'MG Road',
  'Vijayanagar',
  'RT Nagar',
  'Sahakarnagar',
  'Jakkur',
  'KR Puram',
  'Mahadevapura',
  'Hoodi',
  'Kadugodi',
  'Varthur',
  'Haralur',
  'Bommanahalli',
  'Wilson Garden',
  'Shantinagar',
  'Vasanth Nagar',
  'Benson Town',
  'Cooke Town',
  'Banaswadi',
  'Kammanahalli',
  'Horamavu',
  'Ramamurthy Nagar',
  'Nagawara',
  'Thanisandra',
  'Yeshwanthpur',
  'Mahalakshmi Layout',
  'Basaveshwaranagar',
  'Nagarbhavi',
  'RR Nagar',
  'Uttarahalli',
  'Padmanabhanagar',
  'Kumaraswamy Layout',
  'Kanakapura Road',
  'Hulimavu',
  'Begur',
  'Arekere',
];

export const EXPERIENCE_SKILL_OPTIONS: NannyExperienceSkill[] = [
  'Newborn care',
  'Infant care',
  'Toddler care',
  'Childcare',
  'Feeding assistance',
  'Bathing and hygiene',
  'Sleep routines',
  'First aid',
];

export const EXPERIENCE_DURATION_OPTIONS: {
  bucket: ExperienceDurationBucket;
  yearsValue: number;
  shortLabel: string;
}[] = [
  { bucket: 'Less than 1 year', yearsValue: 1, shortLabel: '< 1 yr' },
  { bucket: '1 – 2 years', yearsValue: 2, shortLabel: '1–2 yrs' },
  { bucket: '3 – 5 years', yearsValue: 4, shortLabel: '3–5 yrs' },
  { bucket: '6 – 9 years', yearsValue: 8, shortLabel: '6–9 yrs' },
  { bucket: '10+ years', yearsValue: 10, shortLabel: '10+ yrs' },
];

export const PARTNER_LANGUAGES: string[] = [
  'Kannada',
  'English',
  'Hindi',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Marathi',
  'Konkani',
  'Bengali',
];

export const PREFERRED_CARE_OPTIONS: {
  id: PreferredCareType;
  group: 'Age' | 'Schedule';
}[] = [
  { id: 'Newborn', group: 'Age' },
  { id: 'Infant', group: 'Age' },
  { id: 'Toddler', group: 'Age' },
  { id: 'Daytime', group: 'Schedule' },
  { id: 'Full-time', group: 'Schedule' },
  { id: 'Part-time', group: 'Schedule' },
  { id: 'Live-in', group: 'Schedule' },
  { id: 'Night-time', group: 'Schedule' },
];

export const CHILD_AGE_GROUPS: ChildAgeGroup[] = [
  'Newborn (0 - 3 months)',
  'Infant (3 - 12 months)',
  'Toddler (1 - 3 years)',
  'Pre-school (3 - 5 years)',
];

export const WEEK_DAYS: DayKey[] = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

export const IDENTITY_DOC_TYPES: {
  type: IdentityDocType;
  requiresBack: boolean;
  hint: string;
}[] = [
  { type: 'Aadhaar Card', requiresBack: false, hint: 'Clear photo or PDF' },
  { type: 'Voter ID', requiresBack: false, hint: 'Clear photo or PDF' },
  { type: 'Other ID', requiresBack: false, hint: 'Any valid ID or test image/PDF' },
];

export const ADDRESS_DOC_TYPES: {
  type: AddressDocType;
  requiresBack: boolean;
  hint: string;
}[] = [
  { type: 'Aadhaar Card', requiresBack: false, hint: 'Clear photo or PDF' },
  { type: 'Rental Agreement', requiresBack: false, hint: 'Signed address page' },
  { type: 'Utility Bill', requiresBack: false, hint: 'Recent 3 months bill' },
  { type: 'Driving Licence', requiresBack: true, hint: 'Front & back clear photo' },
];

export const TIME_PICKER_SLOTS: string[] = [
  '06:00 AM',
  '07:00 AM',
  '08:00 AM',
  '09:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '01:00 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:00 PM',
  '07:00 PM',
  '08:00 PM',
  '09:00 PM',
  '10:00 PM',
];

export const NOT_INTERESTED_REASONS: string[] = [
  'Schedule overlaps with another commitment',
  'Travel distance feels too far right now',
  'Preferred hours do not match',
  'Childcare requirement outside comfort area',
];

export const ENQUIRY_RESPONSE_TEMPLATES: string[] = [
  'Available for these timings and excited to help.',
  'Experienced with this age group — happy to speak.',
  'Live nearby in this locality and can start as scheduled.',
];

export const PAYMENT_METHOD_OPTIONS: {
  id: PaymentMethodOption;
  label: string;
  subtitle: string;
}[] = [
  { id: 'UPI', label: 'UPI Apps', subtitle: 'GPay, PhonePe, Paytm, BHIM' },
  { id: 'CARD', label: 'Debit or Credit Card', subtitle: 'RuPay, Visa, Mastercard' },
  { id: 'NETBANKING', label: 'NetBanking', subtitle: 'All major Indian banks' },
];

export const BACKGROUND_CONSENT_SUMMARY = [
  'Appuge conducts identity, address, and safety background screening through verified third-party agencies.',
  'Your details are encrypted and used strictly for childcare safety verification.',
  'Submitting consent authorizes screening; final completion is confirmed only after Operations review.',
];

export const FITNESS_REQUIREMENTS = [
  'General physical readiness to care for infants or young children.',
  'Up-to-date routine immunizations with no active contagious illness.',
  'Appuge never asks for private diagnoses — only general work-fitness confirmation.',
];
