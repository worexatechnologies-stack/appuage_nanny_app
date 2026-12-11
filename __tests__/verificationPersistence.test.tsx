import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { VerificationCentreContent } from '../src/components/verification/VerificationCentreModal';
import { PartnerProvider, usePartner } from '../src/context/PartnerContext';
import { DEMO_INCOMPLETE_PARTNER } from '../src/data/demoFixtures';
import {
  localPreferenceStorage,
  secureAuthStorage,
} from '../src/services/secureAuthStorage';
import { PartnerProfile } from '../src/types/domain';

const mockRequestFn = jest.fn();

jest.mock('../src/services/api/httpClient', () => ({
  PartnerHttpClient: jest.fn().mockImplementation(() => ({
    request: (...args: unknown[]) => mockRequestFn(...args),
  })),
}));

jest.mock('../src/services/api/kycUploadService', () => ({
  flushPendingKycUploads: jest.fn().mockResolvedValue({ uploaded: [], failed: [] }),
  uploadKycDocument: jest.fn().mockResolvedValue({
    success: true,
    document: {
      id: 'doc-police-1',
      docType: 'police_verification',
      reviewStatus: 'PENDING',
      mimeType: 'application/pdf',
      sizeBytes: 12000,
      fileUrl: '/api/v1/nanny/kyc/doc-police-1/file',
    },
  }),
  resolveAuthorizedImageSource: jest.fn(),
}));

jest.mock('../src/services/realtimeClient', () => ({
  realtimeChannel: {
    start: jest.fn(),
    stop: jest.fn(),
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

describe('Verification Persistence Across Backend / Reopen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('hydrates backend documents, references, consent, fitness, and police verification without resetting to 0 of 5', async () => {
    let ctxRef: ReturnType<typeof usePartner> | undefined;
    const Harness: React.FC = () => {
      const ctx = usePartner();
      ctxRef = ctx;
      if (!ctx.profile) return null;
      return (
        <VerificationCentreContent onClose={jest.fn()} />
      );
    };

    const liveSession = {
      partnerId: 'user-99',
      phone: '+919876543210',
      accessToken: 'tok-live',
      refreshToken: 'ref-live',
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
        throw new Error('404 fallback to nanny/me');
      }
      if (path === '/api/v1/nanny/me') {
        return {
          account: {
            id: 'user-99',
            phone: '+919876543210',
            email: 'nanny@example.com',
            isActive: true,
            isVerified: true,
          },
          application: {
            id: 'app-99',
            status: 'submitted',
            fullName: 'Meera Nair',
            city: 'Bengaluru',
            bio: 'Experienced infant care specialist in Bengaluru.',
            serviceAreas: ['Indiranagar'],
            languages: ['English', 'Kannada'],
            policeConsentAccepted: true,
            referenceContacts: [
              { name: 'Priya Menon', relation: 'Parent', phone: '9800112233' },
            ],
            documents: {
              identity_proof: {
                documentId: 'doc-1',
                name: 'aadhaar.pdf',
                reviewStatus: 'PENDING',
              },
              address_proof: {
                documentId: 'doc-2',
                name: 'bill.pdf',
                reviewStatus: 'PENDING',
              },
              medical_fitness: {
                documentId: 'doc-3',
                name: 'fitness.pdf',
                reviewStatus: 'PENDING',
              },
              police_verification: {
                documentId: 'doc-4',
                name: 'pcc_certificate.pdf',
                reviewStatus: 'PENDING',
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
            <Harness />
          </PartnerProvider>,
        );
      });
      await act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 30));
      });

      const resolvedCtx = ctxRef!;
      expect(resolvedCtx.workspaceError).toBeNull();
      expect(mockRequestFn.mock.calls.length).toBeGreaterThan(0);
      expect(resolvedCtx.profile).toBeTruthy();
      const text = collectText(tree!);
      expect(text).toContain('5 of 5 items');
      expect(text).toContain('Documents Submitted');
      expect(text).toContain('pcc_certificate.pdf');
      expect(text).not.toContain('0 of 5 items');
      expect(resolvedCtx.profile!.verification.overallState).toBe('UNDER_REVIEW');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('submitFitnessVerification and submitVerificationForReview fall back cleanly without corrupting profile state', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const liveSession = {
      partnerId: 'user-100',
      phone: '+919988776655',
      accessToken: 'tok-live-2',
      refreshToken: 'ref-live-2',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
    };

    const savedProfile: PartnerProfile = {
      ...DEMO_INCOMPLETE_PARTNER,
      id: 'user-100',
      profileSubmitted: true,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(liveSession);
    jest.spyOn(localPreferenceStorage, 'loadPartnerProfile').mockResolvedValue(savedProfile);
    const saveProfileSpy = jest
      .spyOn(localPreferenceStorage, 'savePartnerProfile')
      .mockResolvedValue(undefined);
    jest.spyOn(localPreferenceStorage, 'loadProfileChangeRequests').mockResolvedValue([]);

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path.includes('/verification/fitness') || path.includes('/verification/submit')) {
        return { success: true };
      }
      if (path === '/api/v1/nanny/me') {
        return {
          account: { id: 'user-100', phone: '+919988776655', isActive: true, isVerified: true },
          application: { id: 'app-100', status: 'pending', fullName: 'Asha', city: 'Bengaluru' },
        };
      }
      if (path === '/api/v1/partner/workspace') {
        throw new Error('404');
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
        await ctxRef!.submitFitnessVerification({
          generalFitnessDeclared: true,
          immunizationReady: true,
          hasFitnessNote: true,
        });
      });

      expect(ctxRef!.profile!.verification.fitnessVerification.status).toBe('SUBMITTED');
      expect(saveProfileSpy).toHaveBeenCalled();

      let submitted = false;
      await act(async () => {
        submitted = await ctxRef!.submitVerificationForReview();
      });

      expect(submitted).toBe(true);
      expect(ctxRef!.profile!.verification.overallState).toBe('UNDER_REVIEW');
      expect(ctxRef!.profile!.verification.statusHeadline).toBe('Documents Submitted');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });
});
