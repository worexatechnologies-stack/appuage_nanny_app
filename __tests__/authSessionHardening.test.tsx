import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import { PartnerProvider, usePartner } from '../src/context/PartnerContext';
import { PhoneAuthScreen } from '../src/screens/auth/PhoneAuthScreen';
import {
  localPreferenceStorage,
  secureAuthStorage,
} from '../src/services/secureAuthStorage';
import { PartnerApiError } from '../src/services/api/errors';
import { DEMO_VERIFIED_PARTNER } from '../src/data/demoFixtures';
import { realtimeChannel } from '../src/services/realtimeClient';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
    signIn: jest.fn().mockResolvedValue({ data: { idToken: 'google-id-tok-hardening' } }),
    signOut: jest.fn().mockResolvedValue(null),
  },
  statusCodes: {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
    IN_PROGRESS: 'IN_PROGRESS',
    PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  },
}));

const mockRequestFn = jest.fn();

jest.mock('../src/services/api/httpClient', () => {
  const actual = jest.requireActual('../src/services/api/httpClient');
  return {
    ...actual,
    PartnerHttpClient: jest.fn().mockImplementation(() => ({
      request: (...args: unknown[]) => mockRequestFn(...args),
    })),
  };
});

jest.mock('../src/services/api/kycUploadService', () => ({
  flushPendingKycUploads: jest.fn().mockResolvedValue({ uploaded: [], failed: [] }),
  clearPendingKycQueue: jest.fn(),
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

function makeWorkspace(id: string, fullName: string) {
  return {
    profile: {
      ...DEMO_VERIFIED_PARTNER,
      id,
      fullName,
      applicationStatus: 'verified',
      accountActive: true,
    },
    enquiries: [],
    upcomingSessions: [],
    managedBookings: [],
    incidents: [],
    notifications: [],
    payments: {
      wallet: { availableBalancePaise: 0 },
      transactions: [],
      payoutMethods: [],
    },
  };
}

describe('Auth, Refresh, Logout & Session Cleanup Hardening', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('login stores tokens only in Keychain, never AsyncStorage, and cleans partial state on Keychain error', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      const ctx = usePartner();
      ctxRef = ctx;
      if (ctx.phase === 'BOOTING') return null;
      return <PhoneAuthScreen />;
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(null);
    const keychainSetSpy = jest.spyOn(Keychain, 'setGenericPassword');
    const clearSpy = jest.spyOn(secureAuthStorage, 'clearSession').mockResolvedValue(undefined);
    const asyncSetSpy = jest.spyOn(AsyncStorage, 'setItem');

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/auth/login') {
        return {
          token: 'secret-access-jwt',
          refreshToken: 'secret-refresh-jwt',
          user: { id: 'nanny-k1', fullName: 'Anita', role: 'nanny' },
        };
      }
      if (path === '/api/v1/nanny/me') {
        return {
          hasApplication: true,
          applicationStatus: 'verified',
          accountActive: true,
          application: { id: 'app-k1', status: 'verified', fullName: 'Anita', city: 'Bengaluru' },
        };
      }
      return {};
    });

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SpyConsumer />
          </PartnerProvider>,
        );
      });

      // Partial persistence failure: Keychain fails -> no authenticated session left around
      keychainSetSpy.mockRejectedValueOnce(new Error('Keystore locked'));
      let caughtPersistErr: unknown;
      await act(async () => {
        try {
          await ctxRef!.loginWithPassword('anita@example.com', 'Password123!');
        } catch (err) {
          caughtPersistErr = err;
        }
      });
      expect(caughtPersistErr).toBeInstanceOf(Error);
      expect((caughtPersistErr as Error).message).toBe('Keystore locked');
      expect(clearSpy).toHaveBeenCalled();
      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.phase).toBe('AUTH');

      // Healthy login: persists in Keychain, never writes tokens to AsyncStorage
      keychainSetSpy.mockResolvedValue(true as never);
      await act(async () => {
        await ctxRef!.loginWithPassword('anita@example.com', 'Password123!');
      });

      expect(ctxRef!.phase).toBe('MAIN');
      expect(ctxRef!.session?.accessToken).toBe('secret-access-jwt');
      expect(keychainSetSpy).toHaveBeenCalled();
      const asyncWrites = asyncSetSpy.mock.calls.map(c => c[1]).join(' ');
      expect(asyncWrites).not.toContain('secret-access-jwt');
      expect(asyncWrites).not.toContain('secret-refresh-jwt');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('MFA / OTP challenge on password login keeps user unauthenticated in OtpVerificationScreen and maps OTP errors', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      const ctx = usePartner();
      ctxRef = ctx;
      if (ctx.phase === 'BOOTING') return null;
      return <PhoneAuthScreen />;
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(null);
    jest.spyOn(secureAuthStorage, 'saveSession').mockResolvedValue(undefined);

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/auth/login') {
        return {
          requiresOtp: true,
          challengeId: 'chl-mfa-9',
          user: { phone: '+919876543210' },
        };
      }
      if (path === '/api/v1/partner/auth/otp/verify') {
        throw new PartnerApiError(
          'RATE_LIMITED',
          'Too many attempts. Please wait 30 seconds before trying again.',
          { status: 429, retryable: true, retryAfterSeconds: 30 },
        );
      }
      return {};
    });

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SpyConsumer />
          </PartnerProvider>,
        );
      });

      const phoneInput = tree!.root.findByProps({ testID: 'mobile-login-input' });
      const pwInput = tree!.root.findByProps({ testID: 'login-password-input' });
      const loginBtn = tree!.root.findByProps({ testID: 'mobile-login-btn' });

      await act(async () => {
        phoneInput.props.onChangeText('9876543210');
        pwInput.props.onChangeText('Pass@123');
      });

      await act(async () => {
        await loginBtn.props.onPress();
      });

      // Must NOT authenticate yet; should render OTP verification challenge
      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.phase).toBe('AUTH');
      const otpInput = tree!.root.findByProps({ testID: 'auth-otp-input' });
      expect(otpInput).toBeTruthy();

      const verifyBtn = tree!.root.findByProps({ testID: 'verify-otp-btn' });
      await act(async () => {
        otpInput.props.onChangeText('123456');
      });
      await act(async () => {
        await verifyBtn.props.onPress();
      });

      const allText = tree!.root
        .findAllByType(require('react-native').Text)
        .map(n => (Array.isArray(n.props.children) ? n.props.children.join('') : n.props.children))
        .join(' ');
      expect(allText).toContain('30 seconds');
      expect(ctxRef!.session).toBeNull();
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('concurrent 401 responses share one single-flight refresh, rotate tokens, and retry once without loop', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const initialSession = {
      partnerId: 'nanny-rf-1',
      phone: '+919876543210',
      accessToken: 'expired-access-1',
      refreshToken: 'refresh-token-1',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
      isOnboardingToken: false,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(initialSession);
    const saveSpy = jest.spyOn(secureAuthStorage, 'saveSession').mockResolvedValue(undefined);
    jest.spyOn(secureAuthStorage, 'clearSession').mockResolvedValue(undefined);

    let refreshCallCount = 0;
    let patchAttempts = 0;
    let availAttempts = 0;

    mockRequestFn.mockImplementation(async (path: string, opts?: { token?: string }) => {
      if (path === '/api/v1/partner/workspace') {
        return makeWorkspace('nanny-rf-1', 'Kavya');
      }
      if (path === '/api/v1/auth/refresh') {
        refreshCallCount += 1;
        await new Promise<void>(resolve => setTimeout(() => resolve(), 20));
        return {
          token: 'fresh-access-2',
          refreshToken: 'rotated-refresh-2',
          sessionId: 'fam-2',
        };
      }
      if (path === '/api/v1/nanny/profile') {
        patchAttempts += 1;
        if (opts?.token === 'expired-access-1') {
          throw new PartnerApiError('UNAUTHORIZED', 'Token expired', { status: 401 });
        }
        return { success: true };
      }
      if (path === '/api/v1/nanny/me') {
        return {
          hasApplication: true,
          applicationStatus: 'verified',
          accountActive: true,
          application: { id: 'nanny-rf-1', status: 'verified', fullName: 'Kavya' },
        };
      }
      if (path === '/api/v1/partner/availability/status') {
        availAttempts += 1;
        if (opts?.token === 'expired-access-1') {
          throw new PartnerApiError('UNAUTHORIZED', 'Token expired', { status: 401 });
        }
        return { isOnline: false };
      }
      return {};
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
        await Promise.all([
          ctxRef!.patchNannyProfile({ bio: 'Updated bio' }),
          ctxRef!.toggleOnlineStatus(false),
        ]);
      });

      expect(refreshCallCount).toBe(1);
      expect(patchAttempts).toBe(2);
      expect(availAttempts).toBe(2);
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          accessToken: 'fresh-access-2',
          refreshToken: 'rotated-refresh-2',
          sessionId: 'fam-2',
        }),
      );
      expect(ctxRef!.session?.accessToken).toBe('fresh-access-2');
      expect(ctxRef!.session?.refreshToken).toBe('rotated-refresh-2');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('network error during refresh does NOT log out, while revoked refresh clears session; 403/500 never refresh', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const initialSession = {
      partnerId: 'nanny-rf-2',
      phone: '+919876543211',
      accessToken: 'tok-live-2',
      refreshToken: 'ref-live-2',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
      isOnboardingToken: false,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(initialSession);
    jest.spyOn(secureAuthStorage, 'saveSession').mockResolvedValue(undefined);
    const clearSpy = jest.spyOn(secureAuthStorage, 'clearSession').mockResolvedValue(undefined);

    let mode: '403' | 'network_refresh' | 'revoked_refresh' = '403';
    let refreshCalls = 0;

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/workspace') {
        return makeWorkspace('nanny-rf-2', 'Meera');
      }
      if (path === '/api/v1/auth/refresh') {
        refreshCalls += 1;
        if (mode === 'network_refresh') {
          throw new PartnerApiError('NETWORK_OFFLINE', 'Offline', { retryable: true });
        }
        throw new PartnerApiError('UNAUTHORIZED', 'Refresh token revoked', {
          status: 401,
          backendCode: 'SESSION_REVOKED',
        });
      }
      if (path === '/api/v1/nanny/profile') {
        if (mode === '403') {
          throw new PartnerApiError('FORBIDDEN_ROLE', 'Account suspended.', { status: 403 });
        }
        throw new PartnerApiError('UNAUTHORIZED', 'Expired', { status: 401 });
      }
      return {};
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

      // 403 never refreshes
      let err403: unknown;
      await act(async () => {
        try {
          await ctxRef!.patchNannyProfile({ bio: 'test' });
        } catch (e) {
          err403 = e;
        }
      });
      expect(err403).toMatchObject({ code: 'FORBIDDEN_ROLE' });
      expect(refreshCalls).toBe(0);
      expect(ctxRef!.session).not.toBeNull();

      // Network error during refresh preserves session
      mode = 'network_refresh';
      let errNet: unknown;
      await act(async () => {
        try {
          await ctxRef!.patchNannyProfile({ bio: 'test' });
        } catch (e) {
          errNet = e;
        }
      });
      expect(errNet).toMatchObject({ code: 'NETWORK_OFFLINE' });
      expect(refreshCalls).toBe(1);
      expect(ctxRef!.session).not.toBeNull();
      expect(ctxRef!.phase).toBe('MAIN');
      expect(clearSpy).not.toHaveBeenCalled();

      // Revoked refresh clears session & routes to AUTH
      mode = 'revoked_refresh';
      let errRevoked: unknown;
      await act(async () => {
        try {
          await ctxRef!.patchNannyProfile({ bio: 'test' });
        } catch (e) {
          errRevoked = e;
        }
      });
      expect(errRevoked).toMatchObject({ code: 'UNAUTHORIZED' });
      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.phase).toBe('AUTH');
      expect(clearSpy).toHaveBeenCalled();
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('logout is idempotent on concurrent taps, reports offline unconfirmed revocation truthfully, clears private caches, and preserves prefs', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const initialSession = {
      partnerId: 'nanny-out-1',
      phone: '+919876543212',
      accessToken: 'tok-logout-1',
      refreshToken: 'ref-logout-1',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(initialSession);
    const clearSessionSpy = jest.spyOn(secureAuthStorage, 'clearSession').mockResolvedValue(undefined);
    const clearPrivateSpy = jest
      .spyOn(localPreferenceStorage, 'clearPartnerPrivateCache')
      .mockResolvedValue(undefined);

    let logoutCalls = 0;
    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/workspace') {
        return makeWorkspace('nanny-out-1', 'Lakshmi');
      }
      if (path.includes('/logout')) {
        logoutCalls += 1;
        await new Promise<void>(resolve => setTimeout(() => resolve(), 15));
        throw new PartnerApiError('TIMEOUT', 'Timed out', { retryable: true });
      }
      return {};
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

      let r1!: { serverRevoked: boolean; message: string };
      let r2!: { serverRevoked: boolean; message: string };
      await act(async () => {
        [r1, r2] = await Promise.all([ctxRef!.signOut(), ctxRef!.signOut()]);
      });

      // Concurrent taps deduplicated to 1 backend request
      expect(logoutCalls).toBe(1);
      expect(r1.serverRevoked).toBe(false);
      expect(r2.serverRevoked).toBe(false);
      expect(r1.message).toContain('Server revocation could not be confirmed offline');
      expect(ctxRef!.bannerMessage?.text).toContain('could not be confirmed offline');
      expect(clearSessionSpy).toHaveBeenCalled();
      expect(clearPrivateSpy).toHaveBeenCalledWith('nanny-out-1');
      expect(realtimeChannel.stop).toHaveBeenCalled();
      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.profile).toBeNull();
      expect(ctxRef!.phase).toBe('AUTH');
      expect(ctxRef!.authMode).toBe('LOGIN');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('account switching clears previous session before installing new session and drops stale responses', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const sessionA = {
      partnerId: 'nanny-A',
      phone: '+919000000001',
      accessToken: 'tok-A',
      refreshToken: 'ref-A',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(sessionA);
    jest.spyOn(secureAuthStorage, 'saveSession').mockResolvedValue(undefined);
    const clearPrivateSpy = jest
      .spyOn(localPreferenceStorage, 'clearPartnerPrivateCache')
      .mockResolvedValue(undefined);

    let workspaceACount = 0;
    let resolveSlowWorkspaceA!: (val: unknown) => void;
    const slowWorkspaceAPromise = new Promise(resolve => {
      resolveSlowWorkspaceA = resolve;
    });

    mockRequestFn.mockImplementation(async (path: string, opts?: { token?: string }) => {
      if (path === '/api/v1/partner/workspace') {
        if (opts?.token === 'tok-A') {
          workspaceACount += 1;
          if (workspaceACount === 1) {
            return makeWorkspace('nanny-A', 'Nanny A');
          }
          return slowWorkspaceAPromise;
        }
        return makeWorkspace('nanny-B', 'Nanny B');
      }
      if (path === '/api/v1/partner/auth/login') {
        return {
          token: 'tok-B',
          refreshToken: 'ref-B',
          user: { id: 'nanny-B', fullName: 'Nanny B', phone: '+919000000002', role: 'nanny' },
        };
      }
      if (path === '/api/v1/nanny/me') {
        return {
          hasApplication: true,
          applicationStatus: 'verified',
          accountActive: true,
          application: { id: 'app-B', status: 'verified', fullName: 'Nanny B', city: 'Bengaluru' },
        };
      }
      return {};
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
      expect(ctxRef!.profile?.id).toBe('nanny-A');

      // Start an in-flight workspace refresh for Nanny A (won't settle immediately)
      let pendingWorkspacePromise!: Promise<void>;
      await act(async () => {
        pendingWorkspacePromise = ctxRef!.refreshWorkspace();
      });
      // Now force switch to Nanny B while Nanny A is in flight
      await act(async () => {
        await ctxRef!.loginWithPassword('b@example.com', 'PasswordB!');
      });

      expect(clearPrivateSpy).toHaveBeenCalledWith('nanny-A');
      expect(ctxRef!.session?.partnerId).toBe('nanny-B');
      expect(ctxRef!.profile?.id).toBe('nanny-B');

      // Resolve delayed Nanny A response AFTER Nanny B is active -> must NOT overwrite Nanny B
      await act(async () => {
        resolveSlowWorkspaceA(makeWorkspace('nanny-A', 'Stale Nanny A'));
        await pendingWorkspacePromise.catch(() => {});
      });

      expect(ctxRef!.session?.partnerId).toBe('nanny-B');
      expect(ctxRef!.profile?.id).toBe('nanny-B');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('failed credentials preserve form input, wrong-role Google rejects, and valid Google login succeeds', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      const ctx = usePartner();
      ctxRef = ctx;
      if (ctx.phase === 'BOOTING') return null;
      return <PhoneAuthScreen />;
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(null);
    jest.spyOn(secureAuthStorage, 'saveSession').mockResolvedValue(undefined);

    let googleShouldBeCustomer = true;
    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/auth/login') {
        throw new PartnerApiError('UNAUTHORIZED', 'Invalid phone/email or password.', {
          status: 401,
          backendCode: 'INVALID_CREDENTIALS',
        });
      }
      if (path === '/api/v1/partner/auth/google/id-token') {
        if (googleShouldBeCustomer) {
          return {
            token: 'cust-tok',
            user: { id: 'cust-1', email: 'c@example.com', role: 'customer' },
          };
        }
        return {
          token: 'google-nanny-tok',
          refreshToken: 'google-nanny-ref',
          user: { id: 'nanny-g1', fullName: 'Geeta', email: 'geeta@example.com', role: 'nanny' },
        };
      }
      if (path === '/api/v1/nanny/me') {
        return {
          hasApplication: true,
          applicationStatus: 'verified',
          accountActive: true,
          application: { id: 'app-g1', status: 'verified', fullName: 'Geeta', city: 'Bengaluru' },
        };
      }
      return {};
    });

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(
          <PartnerProvider>
            <SpyConsumer />
          </PartnerProvider>,
        );
      });

      // Switch to Email login tab, enter credentials, fail with 401
      const emailTab = tree!.root.findByProps({ testID: 'method-email-tab' });
      await act(async () => {
        emailTab.props.onPress();
      });
      const emailInput = tree!.root.findByProps({ testID: 'email-login-input' });
      const pwInput = tree!.root.findByProps({ testID: 'login-password-input' });
      await act(async () => {
        emailInput.props.onChangeText('geeta@example.com');
        pwInput.props.onChangeText('WrongPass1');
      });
      const emailLoginBtn = tree!.root.findByProps({ testID: 'email-login-btn' });
      await act(async () => {
        await emailLoginBtn.props.onPress();
      });

      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.phase).toBe('AUTH');
      // Entered email & password preserved on failure
      expect(tree!.root.findByProps({ testID: 'email-login-input' }).props.value).toBe('geeta@example.com');
      expect(tree!.root.findByProps({ testID: 'login-password-input' }).props.value).toBe('WrongPass1');

      // Google login with customer role rejected without creating session
      const googleBtn = tree!.root.findByProps({ testID: 'google-login-btn' });
      await act(async () => {
        await googleBtn.props.onPress();
      });
      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.phase).toBe('AUTH');

      // Valid Google login for nanny authenticates cleanly
      googleShouldBeCustomer = false;
      await act(async () => {
        await tree!.root.findByProps({ testID: 'google-login-btn' }).props.onPress();
      });
      expect(ctxRef!.session?.accessToken).toBe('google-nanny-tok');
      expect(ctxRef!.phase).toBe('MAIN');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('post-refresh 401 retries at most once, stops loop, and clears session while logout preserves non-private prefs', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const initialSession = {
      partnerId: 'nanny-loop-1',
      phone: '+919876543299',
      accessToken: 'expired-tok-1',
      refreshToken: 'valid-ref-1',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(initialSession);
    jest.spyOn(secureAuthStorage, 'saveSession').mockResolvedValue(undefined);
    const asyncRemoveSpy = jest.spyOn(AsyncStorage, 'removeItem');
    const asyncClearSpy = jest.spyOn(AsyncStorage, 'clear');

    let refreshCount = 0;
    let profilePatchCount = 0;

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path === '/api/v1/partner/workspace') {
        return makeWorkspace('nanny-loop-1', 'Sita');
      }
      if (path === '/api/v1/auth/refresh') {
        refreshCount += 1;
        return {
          token: `new-tok-${refreshCount}`,
          refreshToken: `new-ref-${refreshCount}`,
        };
      }
      if (path === '/api/v1/nanny/profile') {
        profilePatchCount += 1;
        throw new PartnerApiError('UNAUTHORIZED', 'Still rejected', { status: 401 });
      }
      return {};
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

      let errAfterRetry: unknown;
      await act(async () => {
        try {
          await ctxRef!.patchNannyProfile({ bio: 'Loop check' });
        } catch (e) {
          errAfterRetry = e;
        }
      });

      expect(errAfterRetry).toMatchObject({ code: 'UNAUTHORIZED' });
      // Initial attempt + 1 retry = 2 total, and only 1 refresh
      expect(refreshCount).toBe(1);
      expect(profilePatchCount).toBe(2);
      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.phase).toBe('AUTH');

      // AsyncStorage.clear() is NEVER called and public/non-secret preference keys are preserved
      expect(asyncClearSpy).not.toHaveBeenCalled();
      const removedKeys = asyncRemoveSpy.mock.calls.map(c => c[0]);
      expect(removedKeys).not.toContain('@appuge_partner/onboarding_seen_v1');
      expect(removedKeys).not.toContain('@appuge_partner/notification_prefs_v1');
      expect(removedKeys).not.toContain('@appuge_partner/stable_device_id_v1');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('notifications map snake_case is_read/read_at, refresh token on 401 mark-read, and rollback on backend error', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const initialSession = {
      partnerId: 'nanny-notif-1',
      phone: '+919876543288',
      accessToken: 'notif-tok-1',
      refreshToken: 'notif-ref-1',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
      isOnboardingToken: false,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(initialSession);
    jest.spyOn(secureAuthStorage, 'saveSession').mockResolvedValue(undefined);

    let markOneCalls = 0;
    let markAllFail = false;

    mockRequestFn.mockImplementation(async (path: string, opts?: { token?: string }) => {
      if (path === '/api/v1/partner/workspace') {
        return {
          ...makeWorkspace('nanny-notif-1', 'Neha'),
          notifications: [
            {
              id: 'n-unread',
              category: 'VERIFICATION',
              title: 'Document approved',
              body: 'Identity approved',
              created_at: '2026-12-12T05:00:00Z',
              is_read: false,
            },
            {
              id: 'n-snake-read',
              category: 'VERIFICATION',
              title: 'Earlier update',
              body: 'Already read on server',
              created_at: '2026-12-11T10:00:00Z',
              is_read: true,
              read_at: '2026-12-11T11:00:00Z',
            },
          ],
        };
      }
      if (path === '/api/v1/auth/refresh') {
        return { token: 'notif-tok-2', refreshToken: 'notif-ref-2' };
      }
      if (path === '/api/v1/notifications/n-unread/read') {
        markOneCalls += 1;
        if (opts?.token === 'notif-tok-1') {
          throw new PartnerApiError('UNAUTHORIZED', 'Token expired', { status: 401 });
        }
        return { success: true };
      }
      if (path === '/api/v1/notifications/read-all') {
        if (markAllFail) {
          throw new PartnerApiError('SERVER_ERROR', 'Temporarily unavailable', {
            status: 503,
            retryable: true,
          });
        }
        return { success: true };
      }
      return {};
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

      expect(ctxRef!.notifications.find(n => n.id === 'n-unread')?.isRead).toBe(false);
      expect(ctxRef!.notifications.find(n => n.id === 'n-snake-read')?.isRead).toBe(true);

      // Single markNotificationRead hits 401 -> refreshes token once -> retries & persists
      await act(async () => {
        await ctxRef!.markNotificationRead('n-unread');
      });
      expect(markOneCalls).toBe(2);
      expect(ctxRef!.session?.accessToken).toBe('notif-tok-2');
      expect(ctxRef!.notifications.find(n => n.id === 'n-unread')?.isRead).toBe(true);

      // Reset unread locally via refresh & test markAllNotificationsRead failure rollback
      await act(async () => {
        await ctxRef!.refreshWorkspace();
      });
      expect(ctxRef!.notifications.find(n => n.id === 'n-unread')?.isRead).toBe(false);

      markAllFail = true;
      await act(async () => {
        await ctxRef!.markAllNotificationsRead(['n-unread']);
      });
      expect(ctxRef!.notifications.find(n => n.id === 'n-unread')?.isRead).toBe(false);
      expect(ctxRef!.bannerMessage?.tone).toBe('error');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });
});
