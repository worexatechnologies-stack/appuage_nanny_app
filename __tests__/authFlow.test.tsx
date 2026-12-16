import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { PhoneAuthScreen } from '../src/screens/auth/PhoneAuthScreen';
import { PartnerProvider, usePartner } from '../src/context/PartnerContext';
import { secureAuthStorage, localPreferenceStorage } from '../src/services/secureAuthStorage';
import { DEMO_VERIFIED_PARTNER } from '../src/data/demoFixtures';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
    signIn: jest.fn().mockResolvedValue({ data: { idToken: 'google-id-tok' } }),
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
  })),
}));

jest.mock('../src/services/api/kycUploadService', () => ({
  flushPendingKycUploads: jest.fn().mockResolvedValue({ uploaded: [], failed: [] }),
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

describe('Login & Logout Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('PhoneAuthScreen lands directly on Welcome Back and handles Google needsRegistration handoff to Sign Up', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const SpyConsumer: React.FC = () => {
      const ctx = usePartner();
      ctxRef = ctx;
      if (ctx.phase === 'BOOTING') return null;
      return <PhoneAuthScreen />;
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(null);

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path.includes('google/id-token')) {
        return {
          needsRegistration: true,
          user: { fullName: 'Anita Rao', email: 'anita@example.com' },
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

      const initialText = collectText(tree!);
      expect(ctxRef!.phase).toBe('AUTH');
      expect(initialText).toContain('Welcome Back');
      expect(initialText).not.toContain('Send OTP');
      expect(initialText).not.toContain('Welcome to Appuge Care');

      const googleBtn = tree!.root.findByProps({ testID: 'google-login-btn' });
      await act(async () => {
        await googleBtn.props.onPress();
      });

      expect(ctxRef!.authMode).toBe('SIGNUP');
      const signupText = collectText(tree!);
      expect(signupText).toContain('Create Your Account');
      expect(signupText).toContain('No existing account found for this Google email');
      const inputs = tree!.root.findAllByType(require('react-native').TextInput);
      const inputVals = inputs.map(i => i.props.value);
      expect(inputVals).toContain('Anita Rao');
      expect(inputVals).toContain('anita@example.com');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('signOut calls backend logout, clears session & state, and returns cleanly to Login', async () => {
    let ctxRef: ReturnType<typeof usePartner> | null = null;
    const Probe: React.FC = () => {
      ctxRef = usePartner();
      return null;
    };

    const savedSession = {
      partnerId: 'user-77',
      phone: '+919876543210',
      accessToken: 'live-access-token',
      refreshToken: 'live-refresh-token',
      role: 'PARTNER_NANNY' as const,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'LIVE' as const,
    };

    jest.spyOn(localPreferenceStorage, 'hasSeenOnboarding').mockResolvedValue(true);
    jest.spyOn(secureAuthStorage, 'loadSession').mockResolvedValue(savedSession);
    const clearSpy = jest.spyOn(secureAuthStorage, 'clearSession').mockResolvedValue(undefined);
    const markSeenSpy = jest
      .spyOn(localPreferenceStorage, 'markOnboardingSeen')
      .mockResolvedValue(undefined);

    mockRequestFn.mockImplementation(async (path: string) => {
      if (path.includes('/workspace')) {
        return {
          profile: DEMO_VERIFIED_PARTNER,
          enquiries: [],
          upcomingSessions: [],
          managedBookings: [],
          incidents: [],
          notifications: [],
          payments: { wallet: { availableBalancePaise: 0 }, transactions: [], payoutMethods: [] },
        };
      }
      if (path.includes('/logout')) {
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

      expect(ctxRef!.phase).toBe('MAIN');
      expect(ctxRef!.session?.accessToken).toBe('live-access-token');

      await act(async () => {
        await ctxRef!.signOut();
      });

      expect(mockRequestFn).toHaveBeenCalledWith(
        '/api/v1/partner/auth/logout',
        expect.objectContaining({
          method: 'POST',
          token: 'live-access-token',
        }),
      );
      expect(clearSpy).toHaveBeenCalled();
      expect(markSeenSpy).toHaveBeenCalled();
      expect(ctxRef!.session).toBeNull();
      expect(ctxRef!.profile).toBeNull();
      expect(ctxRef!.phase).toBe('AUTH');
      expect(ctxRef!.authMode).toBe('LOGIN');
      expect(ctxRef!.bannerMessage?.text).toContain('Signed out successfully');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('Mobile Number login uses password instead of OTP', async () => {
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
          token: 'pw-access-token',
          refreshToken: 'pw-refresh-token',
          user: {
            id: 'nanny-pw-1',
            fullName: 'Pavan Test',
            phone: '+917483876831',
            role: 'nanny',
          },
        };
      }
      if (path === '/api/v1/nanny/me') {
        return {
          hasApplication: true,
          applicationStatus: 'verified',
          accountActive: true,
          application: {
            id: 'app-pw-1',
            status: 'verified',
            fullName: 'Pavan Test',
            phone: '+917483876831',
            city: 'Bengaluru',
          },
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

      const phoneInput = tree!.root.findByProps({ testID: 'mobile-login-input' });
      const passwordInput = tree!.root.findByProps({ testID: 'login-password-input' });
      const loginBtn = tree!.root.findByProps({ testID: 'mobile-login-btn' });

      await act(async () => {
        phoneInput.props.onChangeText('7483876831');
        passwordInput.props.onChangeText('Secret@123');
      });

      await act(async () => {
        await loginBtn.props.onPress();
      });

      expect(mockRequestFn).toHaveBeenCalledWith(
        '/api/v1/partner/auth/login',
        expect.objectContaining({
          method: 'POST',
          body: { phoneOrEmail: '+917483876831', password: 'Secret@123' },
        }),
      );
      expect(mockRequestFn).not.toHaveBeenCalledWith(
        '/api/v1/partner/auth/otp/request',
        expect.anything(),
      );
      expect(ctxRef!.phase).toBe('MAIN');
      expect(ctxRef!.session?.accessToken).toBe('pw-access-token');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });
});
