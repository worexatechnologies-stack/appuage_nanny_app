import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { PARTNER_ENV_CONFIG } from '../src/services/api/config';
import {
  fetchProtectedDocumentInfo,
  resolveAuthorizedImageSource,
  uploadKycDocument,
} from '../src/services/api/kycUploadService';
import { ProtectedDocumentPreview } from '../src/components/verification/ProtectedDocumentPreview';
import { PartnerProvider, usePartner } from '../src/context/PartnerContext';
import { VerificationCentreContent } from '../src/components/verification/VerificationCentreModal';
import {
  localPreferenceStorage,
  secureAuthStorage,
} from '../src/services/secureAuthStorage';
import { PartnerApiError } from '../src/services/api/errors';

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

describe('KYC Document Viewing, Headers & Pending Fallback', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test('resolves relative dataUrl against apiBaseUrl and attaches Authorization + X-Appuge-Client without Origin', () => {
    const base = PARTNER_ENV_CONFIG.apiBaseUrl!.replace(/\/+$/, '');
    const source = resolveAuthorizedImageSource(
      '/api/v1/nanny/kyc/doc-abc/file',
      'pending-tok-123',
      '2026-12-11T10:00:00Z',
    );

    expect(source).toBeDefined();
    expect(source!.uri).toBe(
      `${base}/api/v1/nanny/kyc/doc-abc/file?v=2026-12-11T10%3A00%3A00Z`,
    );
    expect(source!.headers).toEqual({
      Authorization: 'Bearer pending-tok-123',
      'X-Appuge-Client': 'AppugeNannyPartner',
    });
    expect(source!.headers).not.toHaveProperty('Origin');
  });

  test('fetchProtectedDocumentInfo sends auth headers and omits Origin, handling retryable errors cleanly', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        headers: { get: () => 'application/json' },
        json: async () => ({ message: 'Pending onboarding restriction' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (key: string) =>
            key.toLowerCase() === 'content-type'
              ? 'application/pdf'
              : key.toLowerCase() === 'content-length'
                ? '4096'
                : null,
        },
        arrayBuffer: async () => new ArrayBuffer(4096),
      });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      fetchProtectedDocumentInfo('/api/v1/nanny/kyc/doc-99/file', 'tok-onboarding'),
    ).rejects.toThrow('Pending onboarding restriction');

    const okResult = await fetchProtectedDocumentInfo(
      '/api/v1/nanny/kyc/doc-99/file',
      'tok-onboarding',
    );
    expect(okResult.mimeType).toBe('application/pdf');
    expect(okResult.sizeBytes).toBe(4096);

    const [, init] = fetchMock.mock.calls[1];
    expect(init.headers.Authorization).toBe('Bearer tok-onboarding');
    expect(init.headers['X-Appuge-Client']).toBe('AppugeNannyPartner');
    expect(init.headers.Origin).toBeUndefined();
    expect(init.credentials).toBe('omit');
  });

  test('ProtectedDocumentPreview displays error, retries cleanly, and invokes replace callback', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        headers: { get: () => 'application/json' },
        json: async () => ({ message: 'Document missing' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (key: string) =>
            key.toLowerCase() === 'content-type'
              ? 'application/pdf'
              : key.toLowerCase() === 'content-length'
                ? '2048'
                : null,
        },
        arrayBuffer: async () => new ArrayBuffer(2048),
      });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const onReplace = jest.fn();
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <ProtectedDocumentPreview
            label="Police Verification"
            record={{
              documentId: 'doc-pcc',
              docType: 'police_verification',
              name: 'pcc.pdf',
              mimeType: 'application/pdf',
              dataUrl: '/api/v1/nanny/kyc/doc-pcc/file',
              reviewStatus: 'REJECTED',
              reviewNote: 'Upload clear stamp',
            }}
            accessToken="tok-1"
            onReplace={onReplace}
          />,
        );
      });

      const openBtn = tree!.root.findByProps({ testID: 'doc-open-police_verification' });
      await act(async () => {
        await openBtn.props.onPress();
      });
      expect(collectText(tree!)).toContain('Document missing');

      const retryBtn = tree!.root.findByProps({ testID: 'doc-retry-police_verification' });
      await act(async () => {
        await retryBtn.props.onPress();
      });
      const textAfterRetry = collectText(tree!);
      expect(textAfterRetry).toContain('Verified on server (application/pdf · 2 KB)');

      const replaceBtn = tree!.root.findByProps({ testID: 'doc-replace-police_verification' });
      await act(async () => {
        replaceBtn.props.onPress();
      });
      expect(onReplace).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('uploadKycDocument attaches Accept + Authorization + X-Appuge-Client headers and pending uploadProfilePhoto falls back to POST /api/v1/nanny/me on 403', async () => {
    const fetchMock = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ message: 'Pending session cannot access /kyc/upload' }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      uploadKycDocument('pending-jwt', 'police_verification', {
        uri: 'file:///tmp/pcc.pdf',
        fileName: 'pcc.pdf',
        type: 'application/pdf',
      }),
    ).rejects.toThrow(PartnerApiError);

    const [, kycInit] = fetchMock.mock.calls[0];
    expect(kycInit.headers.Accept).toBe('application/json');
    expect(kycInit.headers.Authorization).toBe('Bearer pending-jwt');
    expect(kycInit.headers['X-Appuge-Client']).toBe('AppugeNannyPartner');
    expect(kycInit.headers.Origin).toBeUndefined();

    // Now verify full PartnerContext uploadProfilePhoto fallback to POST /api/v1/nanny/me & VerificationCentreModal reviewNote rendering
    let ctxRef: ReturnType<typeof usePartner> | undefined;
    const Harness: React.FC = () => {
      const ctx = usePartner();
      ctxRef = ctx;
      if (!ctx.profile) return null;
      return <VerificationCentreContent onClose={jest.fn()} />;
    };

    const liveSession = {
      partnerId: 'user-55',
      phone: '+919800001122',
      accessToken: 'pending-jwt',
      refreshToken: '',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(liveSession);
    jest.spyOn(localPreferenceStorage, 'loadPartnerProfile').mockResolvedValue(null);
    jest.spyOn(localPreferenceStorage, 'savePartnerProfile').mockResolvedValue(undefined);
    jest.spyOn(localPreferenceStorage, 'loadProfileChangeRequests').mockResolvedValue([]);

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/workspace') {
        throw new Error('404');
      }
      if (path === '/api/v1/nanny/me') {
        return {
          account: {
            id: 'user-55',
            phone: '+919800001122',
            isActive: false,
            isVerified: true,
          },
          application: {
            id: 'app-55',
            status: 'pending',
            fullName: 'Sunita Devi',
            city: 'Bengaluru',
            documents: {
              police_verification: {
                documentId: 'doc-pcc-1',
                name: 'pcc_old.pdf',
                mimeType: 'application/pdf',
                dataUrl: '/api/v1/nanny/kyc/doc-pcc-1/file',
                reviewStatus: 'REJECTED',
                reviewNote: 'Stamp is blurry, please re-upload',
              },
            },
          },
        };
      }
      return [];
    });
    mockUploadFormDataFn.mockResolvedValue({ success: true });
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ message: 'Pending session cannot access /kyc/upload' }),
    });

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <Harness />
          </PartnerProvider>,
        );
      });
      await act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 25));
      });

      const uiText = collectText(tree!);
      expect(uiText).toContain('Action Required');
      expect(uiText).toContain('Stamp is blurry, please re-upload');
      expect(uiText).toContain('Needs update');

      await act(async () => {
        await ctxRef!.uploadProfilePhoto({
          uri: 'file:///tmp/pcc_new.pdf',
          fileName: 'pcc_new.pdf',
          type: 'application/pdf',
          documentType: 'POLICE_VERIFICATION',
        });
      });

      expect(mockUploadFormDataFn).toHaveBeenCalledWith(
        '/api/v1/nanny/me',
        expect.anything(),
        { token: 'pending-jwt' },
      );
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('routes wrapped pending application with address/rates to MAIN (never Step 1 of 7) and does not regress to REGISTRATION on /nanny/me errors', async () => {
    let ctxRef: ReturnType<typeof usePartner> | undefined;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const liveSession = {
      partnerId: 'user-56',
      phone: '+919187233625',
      accessToken: 'tok-worexa',
      refreshToken: '',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(liveSession);
    jest.spyOn(localPreferenceStorage, 'loadPartnerProfile').mockResolvedValue(null);
    jest.spyOn(localPreferenceStorage, 'savePartnerProfile').mockResolvedValue(undefined);
    jest.spyOn(localPreferenceStorage, 'loadProfileChangeRequests').mockResolvedValue([]);

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/workspace') {
        throw new Error('404');
      }
      if (path === '/api/v1/nanny/me') {
        return {
          data: {
            account: {
              id: 'user-56',
              phone: '+919187233625',
              isActive: true,
              isVerified: true,
            },
            application: {
              id: 'app-56',
              status: 'pending',
              fullName: 'Worexa',
              address: 'JP Nagar',
              city: 'Bengaluru',
              hourlyRate: '1500.00',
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
            <Probe />
          </PartnerProvider>,
        );
      });
      await act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 25));
      });

      expect(ctxRef!.phase).toBe('MAIN');
      expect(ctxRef!.profile!.fullName).toBe('Worexa');
      expect(ctxRef!.profile!.profileSubmitted).toBe(true);
      expect(ctxRef!.profile!.eligibilityConfirmed).toBe(true);
      expect(ctxRef!.profile!.hourlyRate).toBe('1500.00');
      expect(ctxRef!.profile!.verification.overallState).toBe('UNDER_REVIEW');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }

    // Now simulate a 500 error on /nanny/me with a fresh partnerId & no local cache
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue({
      ...liveSession,
      partnerId: 'user-57',
    });
    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/workspace') {
        throw new Error('404');
      }
      if (path === '/api/v1/nanny/me') {
        throw new PartnerApiError('SERVER_ERROR', 'Internal backend failure', {
          status: 500,
        });
      }
      return [];
    });

    let errTree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        errTree = ReactTestRenderer.create(
          <PartnerProvider>
            <Probe />
          </PartnerProvider>,
        );
      });
      await act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 25));
      });

      expect(ctxRef!.phase).toBe('MAIN');
      expect(ctxRef!.workspaceError).toContain('Internal backend failure');
    } finally {
      await act(async () => {
        errTree?.unmount();
      });
    }
  });

  test('patchNannyProfile rejects non-empty ignoredFields and refreshes GET /api/v1/nanny/me on success', async () => {
    let ctxRef: ReturnType<typeof usePartner> | undefined;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const liveSession = {
      partnerId: 'user-58',
      phone: '+919187233625',
      accessToken: 'tok-58',
      refreshToken: '',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(liveSession);
    jest.spyOn(localPreferenceStorage, 'loadPartnerProfile').mockResolvedValue(null);
    jest.spyOn(localPreferenceStorage, 'savePartnerProfile').mockResolvedValue(undefined);
    jest.spyOn(localPreferenceStorage, 'loadProfileChangeRequests').mockResolvedValue([]);

    let meCallCount = 0;
    let patchCallCount = 0;
    mockRequestFn.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/api/v1/partner/workspace') {
        throw new Error('404');
      }
      if (path === '/api/v1/nanny/me') {
        meCallCount += 1;
        return {
          account: {
            id: 'user-58',
            phone: '+919187233625',
            isActive: true,
            isVerified: true,
          },
          application: {
            id: 'app-58',
            status: 'verified',
            fullName: meCallCount > 1 ? 'Worexa Updated' : 'Worexa',
            city: 'Bengaluru',
            gender: meCallCount > 1 ? 'Female' : null,
            availabilitySchedule: {
              days: ['monday', 'tuesday'],
              timings: ['09:00-17:00'],
            },
          },
        };
      }
      if (path === '/api/v1/nanny/profile' && opts?.method === 'PATCH') {
        patchCallCount += 1;
        return patchCallCount === 1
          ? { success: true, ignoredFields: ['unknownLegacyKey'] }
          : { success: true, ignoredFields: [] };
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
        await new Promise<void>(resolve => setTimeout(resolve, 25));
      });

      await expect(
        ctxRef!.patchNannyProfile({ gender: 'Female' }),
      ).rejects.toThrow('unknownLegacyKey');

      await act(async () => {
        await ctxRef!.patchNannyProfile({ fullName: 'Worexa Updated', gender: 'Female' });
      });

      expect(ctxRef!.profile!.fullName).toBe('Worexa Updated');
      expect(ctxRef!.profile!.gender).toBe('Female');
      expect(ctxRef!.profile!.availabilitySchedule?.timings).toBe('09:00-17:00');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('signup OTP -> immediate draft /partner/auth/register -> stepwise save -> submitApplication -> post-approval relogin flag', async () => {
    let ctxRef: ReturnType<typeof usePartner> | undefined;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(null);
    const saveSessionSpy = jest
      .spyOn(secureAuthStorage, 'saveSession')
      .mockResolvedValue(undefined);
    jest.spyOn(localPreferenceStorage, 'loadPartnerProfile').mockResolvedValue(null);
    jest.spyOn(localPreferenceStorage, 'savePartnerProfile').mockResolvedValue(undefined);
    jest.spyOn(localPreferenceStorage, 'loadProfileChangeRequests').mockResolvedValue([]);

    let appStatus: 'draft' | 'pending' | 'verified' = 'draft';
    let submittedAt: string | null = null;
    mockRequestFn.mockImplementation(async (path: string, opts?: { body?: Record<string, unknown>; method?: string }) => {
      if (path === '/api/v1/partner/auth/otp/verify') {
        return {
          success: true,
          phoneVerificationToken: 'pvt-30m-token',
          user: { id: 'pending-u', phone: '+919876543210', role: 'nanny' },
        };
      }
      if (path === '/api/v1/partner/auth/register') {
        expect(opts?.body?.submitApplication).toBe(false);
        return {
          success: true,
          token: 'onboarding-jwt-901',
          applicationStatus: 'draft',
          user: { id: 'nanny-901', phone: '+919876543210', role: 'nanny' },
        };
      }
      if (path === '/api/v1/nanny/application/submit') {
        appStatus = 'pending';
        submittedAt = '2026-12-11T10:30:00Z';
        return { success: true };
      }
      if (path === '/api/v1/partner/workspace') {
        throw new Error('404');
      }
      if (path === '/api/v1/nanny/me') {
        if (opts?.method === 'POST') {
          return { success: true };
        }
        return {
          account: {
            id: 'nanny-901',
            phone: '+919876543210',
            isActive: appStatus === 'verified',
            isVerified: true,
          },
          application: {
            id: 'app-901',
            status: appStatus,
            submittedAt,
            fullName: 'Worexa',
            city: 'Bengaluru',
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
        await new Promise<void>(resolve => setTimeout(resolve, 25));
      });

      expect(ctxRef!.phase).toBe('AUTH');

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
      expect(ctxRef!.session?.isOnboardingToken).toBe(true);
      expect(saveSessionSpy).toHaveBeenCalled();

      await act(async () => {
        await ctxRef!.submitNannyApplication({
          informationAccuracyAccepted: true,
          policeConsentAccepted: true,
        });
      });

      expect(ctxRef!.phase).toBe('MAIN');
      expect(ctxRef!.needsPostApprovalRelogin).toBe(false);

      // Admin approves profile -> refresh workspace flags post-approval relogin
      appStatus = 'verified';
      await act(async () => {
        await ctxRef!.refreshWorkspace();
      });
      expect(ctxRef!.needsPostApprovalRelogin).toBe(true);
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });
});
