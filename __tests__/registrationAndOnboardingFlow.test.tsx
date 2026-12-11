import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PartnerProvider, usePartner } from '../src/context/PartnerContext';
import {
  buildApiPhone,
  normalizePhoneE164,
  validateEmailFormat,
} from '../src/screens/auth/authStyles';
import { NannySignUpScreen } from '../src/screens/auth/NannySignUpScreen';
import { OtpVerificationScreen } from '../src/screens/auth/OtpVerificationScreen';
import { ProfileScreen } from '../src/screens/profile/ProfileScreen';
import { OfflineHomeScreen } from '../src/screens/home/OfflineHomeScreen';
import { PartnerApiError } from '../src/services/api/errors';
import { uploadKycDocument } from '../src/services/api/kycUploadService';
import {
  localPreferenceStorage,
  secureAuthStorage,
} from '../src/services/secureAuthStorage';
import { DEMO_INCOMPLETE_PARTNER } from '../src/data/demoFixtures';

const mockRequestFn = jest.fn();
const mockUploadFormDataFn = jest.fn();

jest.mock('../src/services/api/httpClient', () => {
  const actual = jest.requireActual('../src/services/api/httpClient');
  return {
    ...actual,
    PartnerHttpClient: jest.fn().mockImplementation(() => ({
      request: (...args: unknown[]) => mockRequestFn(...args),
      uploadFormData: (...args: unknown[]) => mockUploadFormDataFn(...args),
    })),
  };
});

jest.mock('../src/services/realtimeClient', () => ({
  realtimeChannel: {
    start: jest.fn(),
    stop: jest.fn(),
    retry: jest.fn(),
    subscribeState: jest.fn(() => jest.fn()),
    subscribeEvents: jest.fn(() => jest.fn()),
  },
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

describe('Registration, Stepwise Saving, KYC Upload, Submission & State Routing', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test('normalizes E.164 phone numbers and validates emails cleanly', () => {
    expect(buildApiPhone('+91', '9876543210')).toBe('+919876543210');
    expect(normalizePhoneE164('9876543210')).toBe('+919876543210');
    expect(validateEmailFormat('worexa@example.com')).toBeNull();
    expect(validateEmailFormat('invalid-email')).toBeTruthy();
  });

  test('OTP 409 duplicate account prompts Sign In and 429 Retry-After sets cooldown', async () => {
    let ctxRef: ReturnType<typeof usePartner> | undefined;
    const onSwitchToLogin = jest.fn();

    const SignupHarness: React.FC<{ challengeMode?: boolean }> = ({
      challengeMode,
    }) => {
      const ctx = usePartner();
      ctxRef = ctx;
      if (ctx.phase === 'BOOTING') return null;
      return challengeMode ? (
        <OtpVerificationScreen
          challenge={{
            mode: 'signup',
            apiPhone: '+919876543210',
            countryCode: '+91',
            phoneDigits: '9876543210',
            formattedPhone: '+91 98765 43210',
            challengeId: 'chal-429',
            name: 'Worexa',
            email: 'worexa@example.com',
            password: 'password123',
          }}
          onChallengeUpdated={jest.fn()}
          onBack={jest.fn()}
          onSwitchToLogin={onSwitchToLogin}
        />
      ) : (
        <NannySignUpScreen
          countryCode="+91"
          onOpenCountryPicker={jest.fn()}
          onOtpSent={jest.fn()}
          onSwitchToLogin={onSwitchToLogin}
        />
      );
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(null);

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/auth/otp/request') {
        throw new PartnerApiError(
          'CONFLICT',
          'Phone number already registered. Please sign in.',
          { status: 409 },
        );
      }
      if (path === '/api/v1/partner/auth/otp/verify') {
        throw new PartnerApiError(
          'RATE_LIMITED',
          'Too many attempts. Wait 75 seconds.',
          { status: 429, retryAfterSeconds: 75, retryable: true },
        );
      }
      return {};
    });

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SignupHarness />
          </PartnerProvider>,
        );
      });
      await act(async () => {
        await new Promise<void>(r => setTimeout(r, 20));
      });

      const inputs = tree!.root.findAllByType(require('react-native').TextInput);
      await act(async () => {
        inputs[0].props.onChangeText('Worexa');
        inputs[1].props.onChangeText('9876543210');
        inputs[2].props.onChangeText('worexa@example.com');
        inputs[3].props.onChangeText('password123');
      });
      const continueBtn = tree!.root.findByProps({ testID: 'signup-continue-btn' });
      await act(async () => {
        await continueBtn.props.onPress();
      });

      const text1 = collectText(tree!);
      expect(text1).toContain('Phone number already registered');
      const conflictBtn = tree!.root.findByProps({
        testID: 'signup-conflict-login-btn',
      });
      await act(async () => {
        conflictBtn.props.onPress();
      });
      expect(onSwitchToLogin).toHaveBeenCalledTimes(1);

      // Verify 429 Retry-After sets resend cooldown timer
      await act(async () => {
        tree!.update(
          <PartnerProvider>
            <SignupHarness challengeMode />
          </PartnerProvider>,
        );
      });
      const otpInput = tree!.root.findByProps({ testID: 'auth-otp-input' });
      await act(async () => {
        otpInput.props.onChangeText('123456');
      });
      const verifyBtn = tree!.root.findByProps({ testID: 'verify-otp-btn' });
      await act(async () => {
        await verifyBtn.props.onPress();
      });
      const text2 = collectText(tree!);
      expect(text2).toContain('Resend OTP in 75s');
      expect(ctxRef).toBeDefined();
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('OTP -> draft account in Keychain (never AsyncStorage) -> stepwise POST /nanny/me -> KYC upload -> explicit /application/submit', async () => {
    let ctxRef: ReturnType<typeof usePartner> | undefined;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(null);
    const saveSessionSpy = jest.spyOn(secureAuthStorage, 'saveSession');
    const asyncSetSpy = jest.spyOn(AsyncStorage, 'setItem');
    jest.spyOn(localPreferenceStorage, 'loadPartnerProfile').mockResolvedValue(null);
    jest.spyOn(localPreferenceStorage, 'savePartnerProfile').mockResolvedValue(undefined);
    jest.spyOn(localPreferenceStorage, 'loadProfileChangeRequests').mockResolvedValue([]);

    let serverStatus: 'draft' | 'pending' = 'draft';
    let submittedAt: string | null = null;
    const savedFields: Record<string, unknown> = {};
    const uploadedDocs: Record<string, unknown> = {};

    mockRequestFn.mockImplementation(
      async (path: string, opts?: { method?: string; body?: Record<string, unknown> }) => {
        if (path === '/api/v1/partner/auth/otp/verify') {
          return {
            success: true,
            phoneVerificationToken: 'pvt-ephemeral-token',
          };
        }
        if (path === '/api/v1/partner/auth/register') {
          expect(opts?.body).toMatchObject({
            fullName: 'Worexa',
            email: 'worexa@example.com',
            phone: '+919876543210',
            password: 'secret123',
            phoneVerificationToken: 'pvt-ephemeral-token',
            submitApplication: false,
          });
          return {
            success: true,
            token: 'draft-onboarding-jwt',
            applicationStatus: 'draft',
            user: {
              id: 'nanny-777',
              name: 'Worexa',
              email: 'worexa@example.com',
              phone: '+919876543210',
              role: 'nanny',
            },
          };
        }
        if (path === '/api/v1/partner/workspace') {
          throw new Error('404');
        }
        if (path === '/api/v1/nanny/me') {
          if (opts?.method === 'POST') {
            expect(opts.body).not.toHaveProperty('hourlyRate');
            expect(opts.body).not.toHaveProperty('isAvailableForBooking');
            Object.assign(savedFields, opts.body || {});
            return { success: true };
          }
          return {
            account: {
              id: 'nanny-777',
              phone: '+919876543210',
              email: 'worexa@example.com',
              isActive: false,
              isVerified: true,
            },
            application: {
              id: 'app-777',
              status: serverStatus,
              submittedAt,
              ...savedFields,
              documents: { ...uploadedDocs },
            },
          };
        }
        if (path === '/api/v1/nanny/application/submit') {
          expect(opts?.body).toEqual({
            informationAccuracyAccepted: true,
            policeConsentAccepted: true,
          });
          serverStatus = 'pending';
          submittedAt = '2026-12-11T12:00:00Z';
          return { success: true };
        }
        if (path === '/api/v1/auth/push-tokens') {
          return { success: true };
        }
        if (path === '/api/v1/partner/auth/logout') {
          return { success: true };
        }
        return [];
      },
    );

    globalThis.fetch = jest.fn(async (url: string) => {
      if (String(url).includes('/api/v1/nanny/kyc/upload')) {
        uploadedDocs.police_verification = {
          documentId: 'doc-pcc-777',
          name: 'pcc.pdf',
          mimeType: 'application/pdf',
          uploadedAt: '2026-12-11T11:55:00Z',
          reviewStatus: 'PENDING',
        };
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => ({
            success: true,
            document: {
              id: 'doc-pcc-777',
              docType: 'police_verification',
              reviewStatus: 'PENDING',
              mimeType: 'application/pdf',
              sizeBytes: 2048,
              fileUrl: '/api/v1/nanny/kyc/doc-pcc-777/file',
            },
          }),
        };
      }
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({}) };
    }) as unknown as typeof fetch;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <Probe />
          </PartnerProvider>,
        );
      });
      await act(async () => {
        await new Promise<void>(r => setTimeout(r, 25));
      });

      // Verify OTP triggers immediate draft account creation
      await act(async () => {
        await ctxRef!.verifyOtp('+919876543210', '123456', 'chal-1', {
          mode: 'signup',
          purpose: 'register',
          name: 'Worexa',
          email: 'worexa@example.com',
          password: 'secret123',
        });
      });

      expect(ctxRef!.phase).toBe('REGISTRATION');
      expect(ctxRef!.session?.accessToken).toBe('draft-onboarding-jwt');
      expect(ctxRef!.profile?.profileSubmitted).toBe(false);
      expect(saveSessionSpy).toHaveBeenCalled();

      // Confirm neither onboarding token nor phoneVerificationToken was written to AsyncStorage
      const asyncWrites = asyncSetSpy.mock.calls.map(c => c[1]).join(' ');
      expect(asyncWrites).not.toContain('draft-onboarding-jwt');
      expect(asyncWrites).not.toContain('pvt-ephemeral-token');

      // Stepwise save with exact backend field contract
      await act(async () => {
        await ctxRef!.saveWizardStep({
          fullName: 'Worexa',
          email: 'worexa@example.com',
          phone: '+919876543210',
          dateOfBirth: '1990-04-21',
          gender: 'Prefer not to say',
          emergencyContact: {
            name: 'Emergency Contact',
            relationship: 'Sibling',
            phone: '+919876543210',
          },
          city: 'Bengaluru',
          locality: 'JP Nagar',
          pincode: '560078',
          latitude: 12.9077,
          longitude: 77.5851,
          serviceRadiusKm: 15,
          careTypes: ['infant', 'mother_postnatal'],
          ageGroups: ['infant', 'toddler'],
          availabilitySchedule: {
            days: ['monday', 'tuesday'],
            timings: ['09:00-17:00'],
            summary: 'Weekdays, daytime',
          },
        });
      });

      // Draft status remains unsubmitted even after saving profile fields!
      expect(ctxRef!.profile?.profileSubmitted).toBe(false);
      expect(ctxRef!.profile?.gender).toBe('Prefer not to say');
      expect(ctxRef!.profile?.latitude).toBe(12.9077);

      // Oversized file > 5 MB rejected before upload
      await expect(
        uploadKycDocument('draft-onboarding-jwt', 'police_verification', {
          uri: 'file:///huge.pdf',
          fileName: 'huge.pdf',
          type: 'application/pdf',
          fileSize: 6 * 1024 * 1024,
        }),
      ).rejects.toThrow('5 MB');

      // Upload single KYC doc and refresh GET /nanny/me
      let uploadRes: Awaited<ReturnType<NonNullable<typeof ctxRef>['uploadWizardKycDoc']>> | undefined;
      await act(async () => {
        uploadRes = await ctxRef!.uploadWizardKycDoc('police_verification', {
          uri: 'file:///pcc.pdf',
          fileName: 'pcc.pdf',
          type: 'application/pdf',
          fileSize: 2048,
        });
      });

      expect(uploadRes?.document?.documentId).toBe('doc-pcc-777');
      expect(uploadRes?.document?.uploadedAt).toBe('2026-12-11T11:55:00Z');
      expect(ctxRef!.profile?.profileSubmitted).toBe(false);

      // Explicit submission transitions to MAIN status view
      await act(async () => {
        await ctxRef!.submitNannyApplication({
          informationAccuracyAccepted: true,
          policeConsentAccepted: true,
        });
      });

      expect(ctxRef!.phase).toBe('MAIN');
      expect(ctxRef!.profile?.profileSubmitted).toBe(true);
      expect(ctxRef!.profile?.verification.overallState).toBe('UNDER_REVIEW');

      // Push token registration uses exact backend contract
      await act(async () => {
        await ctxRef!.requestAndRegisterPushNotifications();
      });
      const pushCall = mockRequestFn.mock.calls.find(
        c => c[0] === '/api/v1/auth/push-tokens',
      );
      expect(pushCall).toBeDefined();
      expect(pushCall![1].body).toMatchObject({
        pushToken: 'mock-fcm-token',
        provider: 'fcm',
        appVersion: '0.0.1',
      });
      expect(typeof pushCall![1].body.deviceId).toBe('string');

      // Notification read syncs to PUT /api/v1/notifications/{id}/read and /read-all
      await act(async () => {
        ctxRef!.markNotificationRead('notif-42');
        ctxRef!.markAllNotificationsRead(['notif-42']);
      });
      expect(
        mockRequestFn.mock.calls.some(
          c =>
            c[0] === '/api/v1/notifications/notif-42/read' &&
            c[1]?.method === 'PUT',
        ),
      ).toBe(true);
      expect(
        mockRequestFn.mock.calls.some(
          c =>
            c[0] === '/api/v1/notifications/read-all' &&
            c[1]?.method === 'PUT',
        ),
      ).toBe(true);

      // Sign out clears tokens cleanly
      await act(async () => {
        await ctxRef!.signOut();
      });
      expect(ctxRef!.phase).toBe('AUTH');
      expect(ctxRef!.session).toBeNull();
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('routes correction_needed / rejected states with isolated per-doc notes and locks pricing on ProfileScreen before approval', async () => {
    let ctxRef: ReturnType<typeof usePartner> | undefined;
    const StatusHarness: React.FC = () => {
      const ctx = usePartner();
      ctxRef = ctx;
      if (!ctx.profile) return null;
      return (
        <>
          <OfflineHomeScreen />
          <ProfileScreen onNavigateTab={jest.fn()} />
        </>
      );
    };

    const liveSession = {
      partnerId: 'nanny-corr-1',
      phone: '+919876543210',
      accessToken: 'tok-corr',
      refreshToken: '',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(liveSession);
    jest.spyOn(localPreferenceStorage, 'loadPartnerProfile').mockResolvedValue({
      ...DEMO_INCOMPLETE_PARTNER,
      id: 'nanny-corr-1',
    });
    jest.spyOn(localPreferenceStorage, 'savePartnerProfile').mockResolvedValue(undefined);
    jest.spyOn(localPreferenceStorage, 'loadProfileChangeRequests').mockResolvedValue([]);

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/workspace') {
        throw new Error('404');
      }
      if (path === '/api/v1/nanny/me') {
        return {
          account: {
            id: 'nanny-corr-1',
            phone: '+919876543210',
            isActive: false,
            isVerified: true,
          },
          application: {
            id: 'app-corr-1',
            status: 'correction_needed',
            submittedAt: '2026-12-11T09:00:00Z',
            fullName: 'Meera Nair',
            city: 'Bengaluru',
            documents: {
              identity_proof: {
                documentId: 'doc-id',
                name: 'aadhaar.jpg',
                reviewStatus: 'APPROVED',
              },
              address_proof: {
                documentId: 'doc-addr',
                name: 'bill.jpg',
                reviewStatus: 'REJECTED',
                reviewNote: 'Utility bill corner is cut off',
              },
            },
          },
        };
      }
      return [];
    });

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <StatusHarness />
          </PartnerProvider>,
        );
      });
      await act(async () => {
        await new Promise<void>(r => setTimeout(r, 30));
      });

      expect(ctxRef!.profile!.verification.overallState).toBe(
        'ADDITIONAL_INFO_REQUIRED',
      );
      const renderedText = collectText(tree!);
      expect(renderedText).toContain('CORRECTION NEEDED');
      expect(renderedText).toContain('Utility bill corner is cut off');
      // Go Online & Edit Rates must NOT appear before approval
      expect(renderedText).not.toContain('GO ONLINE');
      expect(renderedText).not.toContain('Edit Rates');
      expect(renderedText).toContain('approved');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('auth-state routing on restart distinguishes draft -> REGISTRATION vs pending -> MAIN vs rejected -> MAIN status view', async () => {
    let ctxRef: ReturnType<typeof usePartner> | undefined;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(localPreferenceStorage, 'loadPartnerProfile').mockResolvedValue(null);
    jest.spyOn(localPreferenceStorage, 'savePartnerProfile').mockResolvedValue(undefined);
    jest.spyOn(localPreferenceStorage, 'loadProfileChangeRequests').mockResolvedValue([]);

    const runBootForStatus = async (status: 'draft' | 'pending' | 'rejected' | 'verified') => {
      jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue({
        partnerId: `nanny-${status}`,
        phone: '+919876543210',
        accessToken: `tok-${status}`,
        refreshToken: '',
        role: 'PARTNER_NANNY',
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        mode: 'LIVE',
      });
      mockRequestFn.mockImplementation(async (path: string) => {
        if (path === '/api/v1/partner/workspace') throw new Error('404');
        if (path === '/api/v1/nanny/me') {
          return {
            account: {
              id: `nanny-${status}`,
              phone: '+919876543210',
              isActive: status === 'verified',
              isVerified: true,
            },
            application: {
              id: `app-${status}`,
              status,
              submittedAt: status === 'draft' ? null : '2026-12-11T09:00:00Z',
              fullName: 'Worexa',
              city: 'Bengaluru',
              bio: 'Experienced infant caregiver.',
              serviceAreas: ['JP Nagar'],
              adminNote: status === 'rejected' ? 'Incomplete police clearance' : null,
            },
          };
        }
        return [];
      });

      let tree: ReactTestRenderer.ReactTestRenderer | undefined;
      try {
        await act(async () => {
          tree = ReactTestRenderer.create(
            <PartnerProvider>
              <Probe />
            </PartnerProvider>,
          );
        });
        await act(async () => {
          await new Promise<void>(r => setTimeout(r, 25));
        });
        return {
          phase: ctxRef!.phase,
          overallState: ctxRef!.profile!.verification.overallState,
          profileSubmitted: ctxRef!.profile!.profileSubmitted,
        };
      } finally {
        await act(async () => {
          tree?.unmount();
        });
      }
    };

    const draftRes = await runBootForStatus('draft');
    expect(draftRes.phase).toBe('REGISTRATION');
    expect(draftRes.profileSubmitted).toBe(false);

    const pendingRes = await runBootForStatus('pending');
    expect(pendingRes.phase).toBe('MAIN');
    expect(pendingRes.overallState).toBe('UNDER_REVIEW');

    const rejectedRes = await runBootForStatus('rejected');
    expect(rejectedRes.phase).toBe('MAIN');
    expect(rejectedRes.overallState).toBe('REJECTED');

    const verifiedRes = await runBootForStatus('verified');
    expect(verifiedRes.phase).toBe('MAIN');
    expect(verifiedRes.overallState).toBe('APPROVED');
  });
});
