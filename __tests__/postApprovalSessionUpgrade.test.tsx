import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { PartnerProvider, usePartner } from '../src/context/PartnerContext';
import { EditNannyProfileModal } from '../src/components/profile/EditNannyProfileModal';
import {
  APPROVED_RELOGIN_MESSAGE,
  PartnerApiError,
  isNannyNotApprovedError,
  isOnboardingScopeError,
} from '../src/services/api/errors';
import {
  localPreferenceStorage,
  secureAuthStorage,
} from '../src/services/secureAuthStorage';
import { DEMO_VERIFIED_PARTNER } from '../src/data/demoFixtures';
import { PartnerSession } from '../src/types/domain';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
    signIn: jest.fn(),
    signOut: jest.fn().mockResolvedValue(null),
  },
  statusCodes: {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
    IN_PROGRESS: 'IN_PROGRESS',
    PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  },
}));

const mockRequestFn = jest.fn();

jest.mock('../src/services/api/httpClient', () => ({
  PartnerHttpClient: jest.fn().mockImplementation(() => ({
    request: mockRequestFn,
    uploadFormData: jest.fn(),
  })),
}));

jest.mock('../src/services/api/kycUploadService', () => ({
  flushPendingKycUploads: jest.fn().mockResolvedValue({ uploaded: [], failed: [] }),
  clearPendingKycQueue: jest.fn().mockResolvedValue(undefined),
}));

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

function makeVerifiedMeResponse(partnerId = 'nanny-1') {
  return {
    hasApplication: true,
    applicationStatus: 'verified',
    accountActive: true,
    account: {
      id: partnerId,
      firstName: 'Lakshmi',
      lastName: 'Devi',
      phone: '+919876543210',
      isActive: true,
    },
    application: {
      id: 'app-1',
      status: 'verified',
      fullName: 'Lakshmi Devi',
      phone: '+919876543210',
      city: 'Bengaluru',
    },
  };
}

describe('Post-approval session upgrade & pricing gating', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('error matchers distinguish ONBOARDING_SESSION_LIMITED, NANNY_PROFILE_NOT_APPROVED, and arbitrary 403s', () => {
    expect(
      isOnboardingScopeError(
        new PartnerApiError(
          'FORBIDDEN_ROLE',
          'This session is limited to nanny application review and document updates.',
          { status: 403, backendCode: 'ONBOARDING_SESSION_LIMITED' },
        ),
      ),
    ).toBe(true);

    expect(
      isOnboardingScopeError(
        new PartnerApiError('FORBIDDEN_ROLE', 'Account suspended by admin.', {
          status: 403,
          backendCode: 'ACCOUNT_SUSPENDED',
        }),
      ),
    ).toBe(false);

    expect(
      isNannyNotApprovedError(
        new PartnerApiError(
          'FORBIDDEN_ROLE',
          'Your nanny profile is not approved yet.',
          { status: 403, backendCode: 'NANNY_PROFILE_NOT_APPROVED' },
        ),
      ),
    ).toBe(true);
  });

  test('upgrades onboarding session atomically once on verified /nanny/me and re-fetches /nanny/me with new token', async () => {
    const onboardingToken = 'onboarding-tok-1';
    const fullToken = 'full-tok-2';

    const savedSession: PartnerSession = {
      accessToken: onboardingToken,
      refreshToken: 'refresh-tok-1',
      sessionId: 'sess-old',
      partnerId: 'nanny-1',
      phone: '+919876543210',
      role: 'PARTNER_NANNY',
      mode: 'LIVE',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      isOnboardingToken: true,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(savedSession);
    const saveSessionSpy = jest
      .spyOn(secureAuthStorage, 'saveSession')
      .mockResolvedValue(undefined);

    const meTokensUsed: string[] = [];
    let upgradeCalls = 0;

    mockRequestFn.mockImplementation(
      async (path: string, opts?: { token?: string; body?: unknown }) => {
        if (path === '/api/v1/nanny/me') {
          if (opts?.token) {
            meTokensUsed.push(opts.token);
          }
          return makeVerifiedMeResponse('nanny-1');
        }
        if (path === '/api/v1/auth/nanny/upgrade-session') {
          upgradeCalls += 1;
          expect(opts?.token).toBe(onboardingToken);
          expect(opts?.body).toEqual({});
          return {
            success: true,
            upgraded: true,
            token: fullToken,
            accessToken: fullToken,
            refreshToken: 'refresh-tok-2',
            sessionId: 'sess-new',
            user: {
              id: 'nanny-1',
              fullName: 'Lakshmi Devi',
              phone: '+919876543210',
              role: 'nanny',
            },
            application: { status: 'verified' },
            message: 'Your profile is approved. Full nanny app access is ready.',
          };
        }
        return {};
      },
    );

    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SpyConsumer />
          </PartnerProvider>,
        );
      });

      // Trigger concurrent refreshWorkspace calls to verify single-flight guard
      await act(async () => {
        await Promise.all([
          ctxRef!.refreshWorkspace(),
          ctxRef!.refreshWorkspace(),
        ]);
      });

      expect(upgradeCalls).toBe(1);
      expect(meTokensUsed).toContain(onboardingToken);
      expect(meTokensUsed).toContain(fullToken);
      expect(ctxRef!.session).toEqual(
        expect.objectContaining({
          accessToken: fullToken,
          refreshToken: 'refresh-tok-2',
          sessionId: 'sess-new',
          isOnboardingToken: false,
        }),
      );
      expect(ctxRef!.isFullSessionReady).toBe(true);
      expect(ctxRef!.needsPostApprovalRelogin).toBe(false);
      expect(saveSessionSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          accessToken: fullToken,
          refreshToken: 'refresh-tok-2',
          sessionId: 'sess-new',
          isOnboardingToken: false,
        }),
      );
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('NANNY_PROFILE_NOT_APPROVED keeps onboarding state and does not retry in a loop', async () => {
    const onboardingToken = 'onboarding-tok-not-approved';
    const savedSession: PartnerSession = {
      accessToken: onboardingToken,
      refreshToken: 'refresh-1',
      partnerId: 'nanny-2',
      phone: '+919876543210',
      role: 'PARTNER_NANNY',
      mode: 'LIVE',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      isOnboardingToken: true,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(savedSession);

    let upgradeCalls = 0;
    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/nanny/me') {
        return makeVerifiedMeResponse('nanny-2');
      }
      if (path === '/api/v1/auth/nanny/upgrade-session') {
        upgradeCalls += 1;
        throw new PartnerApiError(
          'FORBIDDEN_ROLE',
          'Your nanny profile is not approved yet. You can continue checking your application status.',
          { status: 403, backendCode: 'NANNY_PROFILE_NOT_APPROVED' },
        );
      }
      return {};
    });

    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SpyConsumer />
          </PartnerProvider>,
        );
      });

      // Subsequent workspace polls must NOT loop upgrade calls
      await act(async () => {
        await ctxRef!.refreshWorkspace();
        await ctxRef!.refreshWorkspace();
      });

      expect(upgradeCalls).toBe(1);
      expect(ctxRef!.session?.isOnboardingToken).toBe(true);
      expect(ctxRef!.sessionUpgradeState).toBe('not_approved');
      expect(ctxRef!.isFullSessionReady).toBe(false);
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('does not blindly retry consumed/timed-out upgrade token and guides nanny to sign in again', async () => {
    const onboardingToken = 'onboarding-tok-timeout';
    const savedSession: PartnerSession = {
      accessToken: onboardingToken,
      refreshToken: 'refresh-1',
      partnerId: 'nanny-3',
      phone: '+919876543210',
      role: 'PARTNER_NANNY',
      mode: 'LIVE',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      isOnboardingToken: true,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(savedSession);

    let upgradeCalls = 0;
    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/nanny/me') {
        return makeVerifiedMeResponse('nanny-3');
      }
      if (path === '/api/v1/auth/nanny/upgrade-session') {
        upgradeCalls += 1;
        throw new PartnerApiError(
          'TIMEOUT',
          'Connection timed out. Check your mobile network and retry.',
          { retryable: true },
        );
      }
      return {};
    });

    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SpyConsumer />
          </PartnerProvider>,
        );
      });

      await act(async () => {
        await ctxRef!.refreshWorkspace();
        await ctxRef!.retryApprovedSessionUpgrade();
      });

      expect(upgradeCalls).toBe(1);
      expect(ctxRef!.sessionUpgradeState).toBe('relogin_required');
      expect(ctxRef!.needsPostApprovalRelogin).toBe(true);
      expect(ctxRef!.sessionUpgradeError).toBe(APPROVED_RELOGIN_MESSAGE);
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('retries failed pricing save at most once after ONBOARDING_SESSION_LIMITED triggers verified upgrade', async () => {
    const onboardingToken = 'onboarding-tok-4';
    const upgradedToken = 'full-tok-4';
    const savedSession: PartnerSession = {
      accessToken: onboardingToken,
      refreshToken: 'refresh-4',
      partnerId: 'nanny-4',
      phone: '+919876543210',
      role: 'PARTNER_NANNY',
      mode: 'LIVE',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      isOnboardingToken: true,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(savedSession);
    jest.spyOn(secureAuthStorage, 'saveSession').mockResolvedValue(undefined);

    let meCallIndex = 0;
    let patchAttempts = 0;
    let upgradeCalls = 0;

    mockRequestFn.mockImplementation(
      async (path: string, opts?: { token?: string }) => {
        if (path === '/api/v1/nanny/me') {
          meCallIndex += 1;
          // Initial boot still pending; later becomes verified when Save is called
          if (meCallIndex === 1) {
            return {
              hasApplication: true,
              applicationStatus: 'pending',
              accountActive: false,
              application: {
                id: 'app-4',
                status: 'pending',
                fullName: 'Lakshmi Devi',
                phone: '+919876543210',
                city: 'Bengaluru',
              },
            };
          }
          return makeVerifiedMeResponse('nanny-4');
        }
        if (path === '/api/v1/auth/nanny/upgrade-session') {
          upgradeCalls += 1;
          return {
            success: true,
            upgraded: true,
            token: upgradedToken,
            accessToken: upgradedToken,
            refreshToken: 'refresh-4-new',
            sessionId: 'sess-4-new',
            application: { status: 'verified' },
          };
        }
        if (path === '/api/v1/nanny/profile') {
          patchAttempts += 1;
          if (opts?.token === onboardingToken) {
            throw new PartnerApiError(
              'FORBIDDEN_ROLE',
              'This session is limited to nanny application review and document updates.',
              { status: 403, backendCode: 'ONBOARDING_SESSION_LIMITED' },
            );
          }
          return { success: true };
        }
        return {};
      },
    );

    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SpyConsumer />
          </PartnerProvider>,
        );
      });

      expect(ctxRef!.session?.isOnboardingToken).toBe(true);
      expect(upgradeCalls).toBe(0);

      await act(async () => {
        await ctxRef!.patchNannyProfile({ hourlyRate: '150.00' });
      });

      expect(upgradeCalls).toBe(1);
      expect(patchAttempts).toBe(2);
      expect(ctxRef!.session?.accessToken).toBe(upgradedToken);
      expect(ctxRef!.session?.isOnboardingToken).toBe(false);
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('logout calls logout route and clears tokens, session state, and private profile cache', async () => {
    const savedSession: PartnerSession = {
      accessToken: 'full-tok-logout',
      refreshToken: 'refresh-tok-logout',
      sessionId: 'sess-logout',
      partnerId: 'nanny-5',
      phone: '+919876543210',
      role: 'PARTNER_NANNY',
      mode: 'LIVE',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      isOnboardingToken: false,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(savedSession);
    const clearSessionSpy = jest
      .spyOn(secureAuthStorage, 'clearSession')
      .mockResolvedValue(undefined);
    const clearCacheSpy = jest
      .spyOn(localPreferenceStorage, 'clearPartnerPrivateCache')
      .mockResolvedValue(undefined);

    let logoutCalled = false;
    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/nanny/me') {
        return makeVerifiedMeResponse('nanny-5');
      }
      if (path === '/api/v1/partner/auth/logout') {
        logoutCalled = true;
        return { success: true };
      }
      return {};
    });

    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SpyConsumer />
          </PartnerProvider>,
        );
      });

      await act(async () => {
        await ctxRef!.signOut();
      });

      expect(logoutCalled).toBe(true);
      expect(clearSessionSpy).toHaveBeenCalledTimes(1);
      expect(clearCacheSpy).toHaveBeenCalledWith('nanny-5');
      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.profile).toBeNull();
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('EditNannyProfileModal gates pricing behind isOnboardingToken === false and shows activating/recovery states', async () => {
    const signOut = jest.fn().mockResolvedValue(undefined);
    const onClose = jest.fn();
    const partnerCtxMod = require('../src/context/PartnerContext');

    // 1. Verified profile + onboarding token upgrading -> shows "Activating approved account…" and hides editable pricing form
    const spy = jest.spyOn(partnerCtxMod, 'usePartner').mockReturnValue({
      session: {
        accessToken: 'onb-tok',
        refreshToken: 'ref-tok',
        partnerId: 'nan-lakshmi',
        phone: '+919845022190',
        role: 'PARTNER_NANNY',
        mode: 'LIVE',
        expiresAt: new Date(Date.now() + 60000).toISOString(),
        isOnboardingToken: true,
      },
      profile: { ...DEMO_VERIFIED_PARTNER, applicationStatus: 'verified' },
      needsPostApprovalRelogin: false,
      sessionUpgradeState: 'upgrading',
      sessionUpgradeError: null,
      retryApprovedSessionUpgrade: jest.fn().mockResolvedValue(false),
      patchNannyProfile: jest.fn(),
      submitProfileChangeRequest: jest.fn(),
      refreshWorkspace: jest.fn().mockResolvedValue(undefined),
      signOut,
    });

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <EditNannyProfileModal
            visible={true}
            initialTab="pricing"
            onClose={onClose}
          />,
        );
      });

      const activatingBanner = tree!.root.findByProps({
        testID: 'edit-profile-activating-banner',
      });
      expect(activatingBanner).toBeTruthy();
      const txt = collectText(tree!);
      expect(txt).toContain('Activating approved account…');
      expect(txt).not.toContain('Part-Time / Hourly');

      // 2. Upgrade failed -> shows Sign In Again recovery without raw backend 403 text
      spy.mockReturnValue({
        session: {
          accessToken: 'onb-tok',
          refreshToken: 'ref-tok',
          partnerId: 'nan-lakshmi',
          phone: '+919845022190',
          role: 'PARTNER_NANNY',
          mode: 'LIVE',
          expiresAt: new Date(Date.now() + 60000).toISOString(),
          isOnboardingToken: true,
        },
        profile: { ...DEMO_VERIFIED_PARTNER, applicationStatus: 'verified' },
        needsPostApprovalRelogin: true,
        sessionUpgradeState: 'relogin_required',
        sessionUpgradeError: APPROVED_RELOGIN_MESSAGE,
        retryApprovedSessionUpgrade: jest.fn().mockResolvedValue(false),
        patchNannyProfile: jest.fn(),
        submitProfileChangeRequest: jest.fn(),
        refreshWorkspace: jest.fn().mockResolvedValue(undefined),
        signOut,
      });

      await act(async () => {
        tree!.update(
          <EditNannyProfileModal
            visible={true}
            initialTab="pricing"
            onClose={onClose}
          />,
        );
      });

      const reloginBanner = tree!.root.findByProps({
        testID: 'edit-profile-relogin-banner',
      });
      expect(reloginBanner).toBeTruthy();
      expect(collectText(tree!)).not.toContain(
        'This session is limited to nanny application review and document updates.',
      );

      const reloginBtn = tree!.root.findByProps({
        testID: 'edit-profile-relogin-btn',
      });
      await act(async () => {
        reloginBtn.props.onPress();
      });

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(signOut).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('automatically signs out to Login when an action gets 401 UNAUTHORIZED and refresh fails', async () => {
    const savedSession: PartnerSession = {
      accessToken: 'expired-tok-6',
      refreshToken: 'expired-ref-6',
      partnerId: 'nanny-6',
      phone: '+919876543210',
      role: 'PARTNER_NANNY',
      mode: 'LIVE',
      expiresAt: new Date(Date.now() - 1000).toISOString(),
      isOnboardingToken: false,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(savedSession);
    const clearSessionSpy = jest
      .spyOn(secureAuthStorage, 'clearSession')
      .mockResolvedValue(undefined);
    const clearCacheSpy = jest
      .spyOn(localPreferenceStorage, 'clearPartnerPrivateCache')
      .mockResolvedValue(undefined);

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/nanny/me') {
        return makeVerifiedMeResponse('nanny-6');
      }
      if (path === '/api/v1/auth/refresh') {
        throw new PartnerApiError('UNAUTHORIZED', 'Refresh token expired.', {
          status: 401,
        });
      }
      if (path === '/api/v1/nanny/verification/references') {
        throw new PartnerApiError(
          'UNAUTHORIZED',
          'Session expired. Please sign in again.',
          { status: 401 },
        );
      }
      return {};
    });

    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SpyConsumer />
          </PartnerProvider>,
        );
      });

      await act(async () => {
        ctxRef!.openVerificationCentre();
      });
      expect(ctxRef!.verificationModalVisible).toBe(true);
      expect(ctxRef!.phase).toBe('MAIN');

      let caught: unknown;
      await act(async () => {
        try {
          await ctxRef!.saveEmployerReferences({
            notApplicable: true,
            items: [],
          });
        } catch (err) {
          caught = err;
        }
      });

      expect(caught).toBeInstanceOf(PartnerApiError);
      expect(clearSessionSpy).toHaveBeenCalled();
      expect(clearCacheSpy).toHaveBeenCalledWith('nanny-6');
      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.profile).toBeNull();
      expect(ctxRef!.verificationModalVisible).toBe(false);
      expect(ctxRef!.phase).toBe('AUTH');
      expect(ctxRef!.authMode).toBe('LOGIN');
      expect(ctxRef!.bannerMessage).toEqual({
        tone: 'error',
        text: 'Session expired. Please sign in again.',
      });
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('EditNannyProfileModal omits salaryNegotiable when unselected, retries if ignored, and displays error popup instead of top-only banner', async () => {
    const partnerCtxMod = require('../src/context/PartnerContext');
    const patchNannyProfile = jest.fn().mockResolvedValue(undefined);
    const refreshWorkspace = jest.fn().mockResolvedValue(undefined);
    const spy = jest.spyOn(partnerCtxMod, 'usePartner').mockReturnValue({
      session: {
        accessToken: 'full-tok',
        refreshToken: 'ref-tok',
        partnerId: 'nan-lakshmi',
        phone: '+919845022190',
        role: 'PARTNER_NANNY',
        mode: 'LIVE',
        expiresAt: new Date(Date.now() + 60000).toISOString(),
        isOnboardingToken: false,
      },
      profile: {
        ...DEMO_VERIFIED_PARTNER,
        applicationStatus: 'verified',
        salaryNegotiable: false,
        workArrangements: [],
        hourlyRate: undefined,
      },
      needsPostApprovalRelogin: false,
      sessionUpgradeState: 'idle',
      sessionUpgradeError: null,
      retryApprovedSessionUpgrade: jest.fn().mockResolvedValue(true),
      patchNannyProfile,
      submitProfileChangeRequest: jest.fn(),
      refreshWorkspace,
      signOut: jest.fn(),
    });

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <EditNannyProfileModal
            visible={true}
            initialTab="pricing"
            onClose={jest.fn()}
          />,
        );
      });

      // Expand Part-Time / Hourly (Configure Pricing button)
      const configButtons = tree!.root
        .findAllByType(require('react-native').TouchableOpacity)
        .filter(btn => {
          const texts = btn
            .findAllByType(require('react-native').Text)
            .map(n => (Array.isArray(n.props.children) ? n.props.children.join('') : n.props.children))
            .join('');
          return texts.includes('Configure Pricing');
        });
      await act(async () => {
        configButtons[0].props.onPress();
      });

      // Tap Save Pricing without entering hourly rate -> shows centered error popup instead of top banner
      const saveButtons = tree!.root
        .findAllByProps({ label: 'Save Pricing' });
      await act(async () => {
        await saveButtons[0].props.onPress();
      });

      const popup = tree!.root.findByProps({ testID: 'edit-profile-error-popup' });
      expect(popup).toBeTruthy();
      expect(collectText(tree!)).toContain('Please enter your Expected hourly rate');

      const closePopupBtn = tree!.root.findByProps({
        testID: 'edit-profile-error-popup-close',
      });
      await act(async () => {
        closePopupBtn.props.onPress();
      });
      expect(
        tree!.root.findAllByProps({ testID: 'edit-profile-error-popup' }),
      ).toHaveLength(0);

      // Enter hourly rate with Negotiable still OFF and save -> salaryNegotiable must be omitted
      const inputs = tree!.root.findAllByType(require('react-native').TextInput);
      const hourlyInput = inputs.find(i => i.props.placeholder === '150');
      await act(async () => {
        hourlyInput!.props.onChangeText('250');
      });
      await act(async () => {
        await tree!.root.findAllByProps({ label: 'Save Pricing' })[0].props.onPress();
      });

      expect(patchNannyProfile).toHaveBeenCalledTimes(1);
      expect(patchNannyProfile.mock.calls[0][0]).not.toHaveProperty(
        'salaryNegotiable',
      );
      expect(patchNannyProfile.mock.calls[0][0].hourlyRate).toBe('250.00');
    } finally {
      spy.mockRestore();
      await act(async () => {
        tree?.unmount();
      });
    }
  });
});
