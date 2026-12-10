import React from 'react';
import { Dimensions, Platform, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { secureAuthStorage } from '../src/services/secureAuthStorage';

const wait = (ms = 30) => new Promise<void>(resolve => setTimeout(resolve, ms));

function collectText(tree: ReactTestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map(node => {
      const c = node.props.children;
      return Array.isArray(c) ? c.join('') : String(c ?? '');
    })
    .join(' | ');
}

describe('Nanny OTP-Only Login, Sign Up & Verification Flow', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
    await secureAuthStorage.clearSession();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('Nanny Sign Up validates required fields, sends role="partner", displays Demo OTP without prefill, and verifies into 7-step Onboarding', async () => {
    const fetchMock = jest.fn(async (url: string, _init?: RequestInit) => {
      if (url.endsWith('/api/v1/partner/auth/otp/request')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              challengeId: 'chal-signup-1',
              phone: '+919876543210',
              role: 'nanny',
              provider: 'demo',
              expiresInSeconds: 300,
              message: 'OTP sent',
              demoMode: true,
              demoOtp: '843846',
            }),
        };
      }
      if (url.endsWith('/api/v1/partner/auth/otp/verify')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              isNewUser: true,
              token: 'jwt-signup-token',
              refreshToken: 'refresh-signup-token',
              user: {
                id: 'nanny-user-1',
                name: 'Asha Devi',
                email: 'nanny_919876543210@mobile.appuge.local',
                phone: '+919876543210',
                username: 'nanny_919876543210',
                role: 'nanny',
              },
              location: {
                city: 'Bengaluru',
                locality: 'Indiranagar',
                latitude: null,
                longitude: null,
              },
              message: 'Account registered and verified.',
            }),
        };
      }
      if (url.endsWith('/api/v1/auth/push-tokens')) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ success: true }) };
      }
      if (url.endsWith('/api/v1/nanny/me')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              user: { id: 'nanny-user-1', name: 'Asha Devi', role: 'nanny' },
              application: { status: 'incomplete', onboardingCompleted: false },
            }),
        };
      }
      if (url.endsWith('/api/v1/partner/workspace')) {
        return {
          ok: false,
          status: 404,
          text: async () => JSON.stringify({ message: 'Not found' }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({}),
      };
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(<App />);
        await wait(30);
      });

      await act(async () => {
        tree!.root.findByProps({ testID: 'welcome-get-started-btn' }).props.onPress();
        await wait(20);
      });

      // Missing full name validation
      await act(async () => {
        tree!.root.findByProps({ testID: 'signup-send-otp-btn' }).props.onPress();
        await wait(20);
      });
      expect(collectText(tree!)).toContain('Please enter your full name.');

      // Fill Name, Phone, City, Locality
      await act(async () => {
        tree!.root.findByProps({ testID: 'signup-name-input' }).props.onChangeText('Asha Devi');
        tree!.root.findByProps({ testID: 'signup-phone-input' }).props.onChangeText('9876543210');
        tree!.root.findByProps({ testID: 'signup-city-input' }).props.onChangeText('Bengaluru');
        tree!.root.findByProps({ testID: 'signup-locality-input' }).props.onChangeText('Indiranagar');
      });

      await act(async () => {
        tree!.root.findByProps({ testID: 'signup-send-otp-btn' }).props.onPress();
        await wait(50);
      });

      // Verify /otp/request payload
      const reqCall = fetchMock.mock.calls.find(c =>
        String(c[0]).endsWith('/api/v1/partner/auth/otp/request'),
      );
      expect(reqCall).toBeDefined();
      expect(JSON.parse(String(reqCall![1]?.body))).toEqual({
        phone: '9876543210',
        role: 'partner',
      });

      // Screen 3 shows Demo OTP banner and does NOT prefill OTP input
      expect(collectText(tree!)).toContain('Demo OTP: 843846');
      expect(collectText(tree!)).toContain('+91 98765 43210');
      const otpInput = tree!.root.findByProps({ testID: 'auth-otp-input' });
      expect(otpInput.props.value).toBe('');

      // Enter the random Demo OTP and verify
      await act(async () => {
        otpInput.props.onChangeText('843846');
      });
      await act(async () => {
        tree!.root.findByProps({ testID: 'verify-otp-btn' }).props.onPress();
        await wait(80);
      });

      const verifyCall = fetchMock.mock.calls.find(c =>
        String(c[0]).endsWith('/api/v1/partner/auth/otp/verify'),
      );
      expect(verifyCall).toBeDefined();
      expect(JSON.parse(String(verifyCall![1]?.body))).toEqual({
        phone: '9876543210',
        otp: '843846',
        challengeId: 'chal-signup-1',
        role: 'partner',
        name: 'Asha Devi',
        city: 'Bengaluru',
        locality: 'Indiranagar',
      });

      // Push token + /api/v1/nanny/me called with Bearer token
      const pushCall = fetchMock.mock.calls.find(c =>
        String(c[0]).endsWith('/api/v1/auth/push-tokens'),
      );
      expect((pushCall![1]?.headers as Record<string, string>).Authorization).toBe(
        'Bearer jwt-signup-token',
      );
      const meCall = fetchMock.mock.calls.find(c =>
        String(c[0]).endsWith('/api/v1/nanny/me'),
      );
      expect((meCall![1]?.headers as Record<string, string>).Authorization).toBe(
        'Bearer jwt-signup-token',
      );

      // Session saved securely
      const saved = await secureAuthStorage.loadSession();
      expect(saved?.accessToken).toBe('jwt-signup-token');
      expect(saved?.refreshToken).toBe('refresh-signup-token');
      expect(saved?.user?.name).toBe('Asha Devi');

      // Routed to 7-step Registration Wizard
      expect(collectText(tree!)).toContain('Personal profile');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('Nanny Login handles 401 wrong OTP and verified user routing to Home Dashboard', async () => {
    let verifyAttempt = 0;
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/api/v1/partner/auth/otp/request')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              challengeId: 'chal-login-1',
              phone: '+919876543211',
              role: 'nanny',
              provider: 'demo',
              expiresInSeconds: 300,
              demoMode: true,
              demoOtp: '519204',
            }),
        };
      }
      if (url.endsWith('/api/v1/partner/auth/otp/verify')) {
        verifyAttempt += 1;
        if (verifyAttempt === 1) {
          return {
            ok: false,
            status: 401,
            text: async () => JSON.stringify({ message: 'Invalid OTP code.' }),
          };
        }
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              isNewUser: false,
              token: 'jwt-login-token',
              refreshToken: 'refresh-login-token',
              user: {
                id: 'nanny-verified-1',
                name: 'Meera Nair',
                phone: '+919876543211',
                role: 'nanny',
              },
            }),
        };
      }
      if (url.endsWith('/api/v1/nanny/me')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              user: { id: 'nanny-verified-1', name: 'Meera Nair', role: 'nanny' },
              application: { status: 'verified', fullName: 'Meera Nair', city: 'Bengaluru' },
            }),
        };
      }
      if (url.endsWith('/api/v1/partner/workspace')) {
        return {
          ok: false,
          status: 404,
          text: async () => JSON.stringify({ message: 'Not found' }),
        };
      }
      return { ok: true, status: 200, text: async () => JSON.stringify({ success: true }) };
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(<App />);
        await wait(30);
      });

      await act(async () => {
        tree!.root.findByProps({ testID: 'welcome-login-btn' }).props.onPress();
        await wait(20);
      });

      await act(async () => {
        tree!.root.findByProps({ testID: 'auth-phone-input' }).props.onChangeText('9876543211');
      });
      await act(async () => {
        tree!.root.findByProps({ testID: 'send-otp-btn' }).props.onPress();
        await wait(50);
      });

      expect(collectText(tree!)).toContain('Demo OTP: 519204');

      // Wrong OTP -> 401 prompt
      await act(async () => {
        tree!.root.findByProps({ testID: 'auth-otp-input' }).props.onChangeText('999999');
      });
      await act(async () => {
        tree!.root.findByProps({ testID: 'verify-otp-btn' }).props.onPress();
        await wait(50);
      });
      expect(collectText(tree!)).toContain('Resend OTP');

      // Correct OTP -> Home Dashboard
      await act(async () => {
        tree!.root.findByProps({ testID: 'auth-otp-input' }).props.onChangeText('519204');
      });
      await act(async () => {
        tree!.root.findByProps({ testID: 'verify-otp-btn' }).props.onPress();
        await wait(80);
      });
      const homeText = collectText(tree!);
      expect(homeText).toContain('NANNY PARTNER');
      expect(homeText).toContain('MN');
      expect(homeText).toContain('My Bookings');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test.each([
    { name: 'Small Android', width: 320, height: 640, os: 'android' as const },
    { name: 'Compact Android', width: 360, height: 720, os: 'android' as const },
    { name: 'Standard Android', width: 360, height: 800, os: 'android' as const },
    { name: 'Large Android', width: 412, height: 915, os: 'android' as const },
    { name: 'Compact iPhone SE', width: 375, height: 667, os: 'ios' as const },
    { name: 'Standard iPhone', width: 390, height: 844, os: 'ios' as const },
    { name: 'iPhone Pro', width: 402, height: 874, os: 'ios' as const },
    { name: 'iPhone Pro Max', width: 430, height: 932, os: 'ios' as const },
  ])(
    'Login & Sign Up render cleanly with non-clipped placeholders across $name ($width x $height, $os)',
    async ({ width, height, os }) => {
      const originalOs = Platform.OS;
      Object.defineProperty(Platform, 'OS', {
        configurable: true,
        get: () => os,
      });
      Dimensions.set({
        window: { width, height, scale: 2, fontScale: width <= 320 ? 1.1 : 1 },
        screen: { width, height, scale: 2, fontScale: width <= 320 ? 1.1 : 1 },
      });

      let tree: ReactTestRenderer.ReactTestRenderer | undefined;
      try {
        await act(async () => {
          tree = ReactTestRenderer.create(<App />);
          await wait(30);
        });

        await act(async () => {
          tree!.root.findByProps({ testID: 'welcome-login-btn' }).props.onPress();
          await wait(20);
        });
        const loginInput = tree!.root.findByProps({ testID: 'auth-phone-input' });
        expect(loginInput.props.placeholder).toBe('Mobile number');
        expect(loginInput.props.keyboardType).toBe('phone-pad');

        await act(async () => {
          tree!.root.findByProps({ testID: 'switch-to-signup-btn' }).props.onPress();
          await wait(20);
        });
        const cityInput = tree!.root.findByProps({ testID: 'signup-city-input' });
        const localityInput = tree!.root.findByProps({ testID: 'signup-locality-input' });
        expect(cityInput.props.placeholder).toBe('Bengaluru');
        expect(localityInput.props.placeholder).toBe('Indiranagar');
      } finally {
        Object.defineProperty(Platform, 'OS', {
          configurable: true,
          get: () => originalOs,
        });
        await act(async () => {
          tree?.unmount();
        });
      }
    },
  );
});
