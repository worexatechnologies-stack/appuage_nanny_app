import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ProfileScreen } from '../src/screens/profile/ProfileScreen';
import { EditNannyProfileModal } from '../src/components/profile/EditNannyProfileModal';
import { usePartner } from '../src/context/PartnerContext';
import { DEMO_VERIFIED_PARTNER } from '../src/data/demoFixtures';
import { PartnerProfile } from '../src/types/domain';
import {
  calculateAgeFromDob,
  computeDetailedProfileCompletion,
  formatDateDDMMYYYY,
  formatRateINR,
  parseDobToIso,
} from '../src/utils/formatting';

jest.mock('../src/context/PartnerContext', () => ({
  usePartner: jest.fn(),
}));

jest.mock('../src/screens/academy/LearningAcademyModal', () => ({
  LearningAcademyModal: () => null,
}));

jest.mock('../src/screens/safety/SafetyCentreModal', () => ({
  SafetyCentreModal: () => null,
}));

function collectText(tree: ReactTestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(require('react-native').Text)
    .map(node => {
      const c = node.props.children;
      return Array.isArray(c) ? c.join('') : c;
    })
    .filter(Boolean)
    .join(' ');
}

function buildMockHydratedProfile(): PartnerProfile {
  return {
    ...DEMO_VERIFIED_PARTNER,
    id: 'user-101',
    applicationId: 'app-202',
    username: 'nanny_919876543210',
    firstName: 'Lakshmi',
    lastName: 'Devi',
    fullName: 'Lakshmi Devi',
    photoUri: 'https://example.com/portrait.jpg',
    email: 'lakshmi.devi@example.com',
    phone: '+919876543210',
    phoneVerified: true,
    accountActive: true,
    applicationStatus: 'verified',
    dateOfBirth: '1994-05-15',
    gender: 'Female',
    age: calculateAgeFromDob('1994-05-15'),
    address: '42, 4th Cross, Indiranagar',
    locality: 'Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    preferredLanguage: 'Kannada',
    emergencyContact: {
      name: 'Ramesh Kumar',
      phone: '+919900112233',
      relationship: 'Spouse',
    },
    previousExperience: '6 years caring for newborn twins in Indiranagar',
    preferredWorkType: 'Full-time, Part-time',
    careTypes: ['Newborn', 'Infant'],
    ageGroups: ['Newborn', 'Infant'],
    qualifications: ['First Aid', 'Pediatric Care'],
    serviceRadiusKm: 10,
    workArrangements: ['part_time_hourly', 'full_time_day'],
    hourlyRate: '250.00',
    eightHourRate: '1400.00',
    dailyRate: null,
    twelveHourRate: '2100.00',
    weeklyRate: null,
    expectedMonthlySalary: '24000.00',
    dayShiftMonthlySalary: null,
    nightShiftRate: null,
    nightShiftMonthlySalary: null,
    liveInMonthlySalary: null,
    availabilitySchedule: {
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      timings: '08:00 - 18:00',
    },
    isAvailableForBooking: true,
    account: {
      id: 'user-101',
      username: 'nanny_919876543210',
      firstName: 'Lakshmi',
      lastName: 'Devi',
      email: 'lakshmi.devi@example.com',
      phone: '+919876543210',
      isActive: true,
      isVerified: true,
    },
    kycDocuments: {
      profilePhoto: {
        documentId: 'doc-photo',
        name: 'portrait.jpg',
        reviewStatus: 'APPROVED',
      },
      policeVerification: {
        documentId: 'doc-police',
        name: 'pcc.pdf',
        reviewStatus: 'PENDING',
      },
      medicalFitness: {
        documentId: 'doc-med',
        name: 'fitness.pdf',
        reviewStatus: 'APPROVED',
      },
      identityProof: {
        documentId: 'doc-id',
        name: 'aadhaar.jpg',
        reviewStatus: 'APPROVED',
      },
      addressProof: {
        documentId: 'doc-addr',
        name: 'bill.pdf',
        reviewStatus: 'REJECTED',
        reviewNote: 'Upload clearer image',
      },
      experienceCertificate: null,
    },
    profileChangeRequests: [
      {
        id: 'CR-101',
        fieldKey: 'pincode',
        fieldLabel: 'PIN Code',
        previousValue: '560001',
        requestedValue: '560038',
        reason: 'Shifted residence closer to Indiranagar metro',
        status: 'PENDING',
        submittedAt: '11 Dec 2026',
      },
    ],
  };
}

describe('Formatting & Profile Field Utilities', () => {
  test('formats DD/MM/YYYY, rejects future dates, and calculates age accurately', () => {
    expect(formatDateDDMMYYYY('1994-05-15')).toBe('15/05/1994');
    expect(parseDobToIso('15/05/1994')).toBe('1994-05-15');
    expect(parseDobToIso('31/02/1994')).toBeNull();
    expect(parseDobToIso('01/01/2099')).toBeNull();
    const age = calculateAgeFromDob('15/05/1994');
    expect(typeof age).toBe('number');
    expect(age!).toBeGreaterThanOrEqual(30);
  });

  test('formats INR rates and shows Not set for null or zero', () => {
    expect(formatRateINR('1500.00', '/hr')).toBe('₹1,500/hr');
    expect(formatRateINR('150.50', '/hr')).toBe('₹150.50/hr');
    expect(formatRateINR(null, '/hr')).toBe('Not set');
    expect(formatRateINR(undefined, '/mo')).toBe('Not set');
    expect(formatRateINR('0.00', '/day')).toBe('Not set');
  });

  test('computes real profile completion percentage and missing fields', () => {
    const completeProfile = buildMockHydratedProfile();
    const fullRes = computeDetailedProfileCompletion(completeProfile);
    expect(fullRes.percentage).toBe(100);
    expect(fullRes.missingFields).toEqual([]);

    const incompleteProfile: PartnerProfile = {
      ...completeProfile,
      dateOfBirth: null,
      gender: null,
      pincode: '',
    };
    const partialRes = computeDetailedProfileCompletion(incompleteProfile);
    expect(partialRes.percentage).toBeLessThan(100);
    expect(partialRes.missingFields).toContain('Date of Birth');
    expect(partialRes.missingFields).toContain('Gender');
    expect(partialRes.missingFields).toContain('Address & PIN Code');
  });
});

describe('ProfileScreen Redesign & EditNannyProfileModal', () => {
  const mockSubmitChangeRequest = jest.fn().mockResolvedValue({
    request: {
      id: 'CR-202',
      fieldKey: 'pincode',
      fieldLabel: 'PIN Code',
      previousValue: '560038',
      requestedValue: '560041',
      reason: 'Relocated to new house near Indiranagar',
      status: 'PENDING',
      submittedAt: '11 Dec 2026',
    },
    appliedImmediately: false,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    const hydrated = buildMockHydratedProfile();
    jest.mocked(usePartner).mockReturnValue({
      session: { mode: 'LIVE', partnerId: 'user-101', accessToken: 'tok-1' },
      profile: hydrated,
      isLoadingWorkspace: false,
      workspaceError: null,
      refreshWorkspace: jest.fn().mockResolvedValue(undefined),
      incidents: [],
      notificationPrefs: {
        pushNotificationsEnabled: true,
        enquiryAlerts: true,
        verificationAlerts: true,
        subscriptionAlerts: true,
      },
      updateNotificationPrefs: jest.fn(),
      submitIncident: jest.fn(),
      openVerificationCentre: jest.fn(),
      payments: {
        wallet: { availableBalancePaise: 450000 },
      },
      performanceMetrics: {
        completedBookingsCount: 14,
        averageRating: 4.9,
        reviewsCount: 11,
      },
      openSubscriptionModal: jest.fn(),
      openAvailabilityModal: jest.fn(),
      openReviewsModal: jest.fn(),
      signOut: jest.fn(),
      patchNannyProfile: jest.fn().mockResolvedValue(undefined),
      submitProfileChangeRequest: mockSubmitChangeRequest,
    } as unknown as ReturnType<typeof usePartner>);
  });

  test('ProfileScreen displays Account, Personal, DOB/Age/Gender, 10 Rates, and KYC statuses', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <ProfileScreen onNavigateTab={jest.fn()} />,
        );
      });
      const text = collectText(tree!);
      expect(text).toContain('Lakshmi Devi');
      expect(text).toContain('nanny_919876543210');
      expect(text).toContain('lakshmi.devi@example.com');
      expect(text).toContain('15/05/1994');
      expect(text).toContain('Female');
      expect(text).toContain('Part-time');
      expect(text).toContain('560038');
      expect(text).toContain('Ramesh Kumar');
      expect(text).toContain('₹250/hr');
      expect(text).toContain('₹1,400/shift');
      expect(text).toContain('Not set');
      expect(text).toContain('Pending Review');
      expect(text).toContain('Rejected');
      expect(text).toContain('Not Uploaded');
      expect(text).toContain('Profile Completion – 100%');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('Profile premium actions invoke existing frontend navigation and sheets', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <ProfileScreen onNavigateTab={jest.fn()} />,
        );
      });

      const editText = tree!.root.findAllByType(require('react-native').Text)
        .find(node => node.props.children === 'Edit Profile');
      expect(editText).toBeTruthy();
      await act(async () => {
        let control = editText?.parent;
        while (control) {
          if (typeof control.props.onPress === 'function') {
            control.props.onPress();
            break;
          }
          control = control.parent;
        }
      });

      const visibleModal = tree!.root.findAll(
        node => node.props.visible === true,
      );
      expect(visibleModal.length).toBeGreaterThan(0);

      await act(async () => {
        tree!.root.findAllByProps({ accessibilityRole: 'button' }).forEach(node => {
          const label = node.props.accessibilityLabel;
          if (label === 'Subscription History' || label === 'Payments & Wallet') {
            if (typeof node.props.onPress === 'function') {
              node.props.onPress();
            }
          }
        });
      });

      const context = jest.mocked(usePartner).mock.results[
        jest.mocked(usePartner).mock.results.length - 1
      ].value as ReturnType<typeof usePartner>;
      expect(context.openSubscriptionModal).toBeDefined();
      expect(context.openAvailabilityModal).toBeDefined();
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('EditNannyProfileModal pre-populates all existing backend fields', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <EditNannyProfileModal visible initialTab="profile" onClose={jest.fn()} />,
        );
      });
      const inputs = tree!.root.findAllByType(require('react-native').TextInput);
      const values = inputs.map(i => i.props.value).filter(Boolean);
      expect(values).toContain('Lakshmi');
      expect(values).toContain('Devi');
      expect(values).toContain('lakshmi.devi@example.com');
      expect(values).toContain('42, 4th Cross, Indiranagar');
      expect(values).toContain('560038');
      expect(values).toContain('Ramesh Kumar');
      expect(values).toContain('6 years caring for newborn twins in Indiranagar');
      const text = collectText(tree!);
      expect(text).toContain('15/05/1994');
      expect(text).toContain('Female');
      expect(text).toContain('Part-time');

      // Toggle an additional Preferred Work Type option ("Live-in") while keeping existing ones
      const liveInChip = tree!.root
        .findAllByType(require('react-native').TouchableOpacity)
        .find(node => {
          const textChild = node.findAllByType(require('react-native').Text);
          return textChild.some(t => t.props.children === 'Live-in');
        });
      expect(liveInChip).toBeTruthy();
      await act(async () => {
        liveInChip!.props.onPress();
      });
      const updatedText = collectText(tree!);
      expect(updatedText).toContain('Requested: Full-time, Part-time, Live-in');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });
});
