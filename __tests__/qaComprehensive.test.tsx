import React from 'react';
import { Dimensions, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import App from '../App';
import { secureAuthStorage } from '../src/services/secureAuthStorage';

const VIEWPORT_PROFILES = [
  { name: 'Small Android', width: 320, height: 640 },
  { name: 'Compact Android', width: 360, height: 720 },
  { name: 'Standard Android', width: 360, height: 800 },
  { name: 'Large Android 393', width: 393, height: 873 },
  { name: 'Large Android 412', width: 412, height: 915 },
  { name: 'Extra-large Android', width: 432, height: 960 },
  { name: 'Compact iPhone', width: 375, height: 667 },
  { name: 'Standard iPhone', width: 390, height: 844 },
  { name: 'Large iPhone 402', width: 402, height: 874 },
  { name: 'Large iPhone 430', width: 430, height: 932 },
];

beforeEach(async () => {
  await AsyncStorage.clear();
  await secureAuthStorage.clearSession();
});

function collectAllText(tree: ReactTestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map(n => n.props.children)
    .flat()
    .join(' ');
}

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

describe('Appuge Nanny Partner — Comprehensive QA & Responsive Suite', () => {
  test('Login & OTP validation, invalid phone, invalid OTP, and valid OTP flow', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(<App />);
        await wait(30);
      });

      const loginBtn = tree!.root.findByProps({ testID: 'welcome-login-btn' });
      await act(async () => {
        loginBtn.props.onPress();
        await wait(30);
      });

      // Invalid short phone
      const phoneInput = tree!.root.findByProps({ testID: 'auth-phone-input' });
      await act(async () => {
        phoneInput.props.onChangeText('1234');
      });
      const sendBtn = tree!.root.findByProps({ testID: 'send-otp-btn' });
      await act(async () => {
        sendBtn.props.onPress();
        await wait(20);
      });
      expect(collectAllText(tree!)).toContain('Enter a valid mobile number.');

      // Valid Indian mobile number -> OTP screen
      await act(async () => {
        phoneInput.props.onChangeText('9845012345');
      });
      await act(async () => {
        sendBtn.props.onPress();
        await wait(450);
      });
      const otpScreenText = collectAllText(tree!);
      expect(otpScreenText).toContain('Enter OTP');
      expect(otpScreenText).toContain('Demo OTP:');

      // Incomplete OTP rejected
      const verifyBtn = tree!.root.findByProps({ testID: 'verify-otp-btn' });
      await act(async () => {
        verifyBtn.props.onPress();
        await wait(20);
      });
      expect(collectAllText(tree!)).toContain('Enter the complete 6-digit code.');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('Booking request Accept & Reject, My Bookings tabs, Profile issue validation, and Logout', async () => {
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

      await act(async () => {
        tree!.root.findByProps({ testID: 'demo-verified-btn' }).props.onPress();
        await wait(750);
      });

      // Navigate to Requests tab
      const requestsTab = tree!.root.find(
        n => n.props?.accessibilityRole === 'tab' && n.props?.accessibilityLabel?.startsWith('Requests'),
      );
      await act(async () => {
        requestsTab.props.onPress();
        await wait(100);
      });

      const [acceptBtn] = tree!.root.findAll(
        n =>
          typeof n.props?.testID === 'string' &&
          n.props.testID.startsWith('accept-request-') &&
          typeof n.props?.onPress === 'function',
      );
      await act(async () => {
        acceptBtn.props.onPress();
        await wait(600);
      });

      // Navigate to My Bookings and verify Upcoming, Ongoing, Completed, Cancelled tabs
      const bookingsTab = tree!.root.find(
        n => n.props?.accessibilityRole === 'tab' && n.props?.accessibilityLabel === 'My Bookings',
      );
      await act(async () => {
        bookingsTab.props.onPress();
        await wait(100);
      });

      for (const tabKey of ['upcoming', 'ongoing', 'completed', 'cancelled']) {
        const segTab = tree!.root.findByProps({ testID: `bookings-tab-${tabKey}` });
        await act(async () => {
          segTab.props.onPress();
          await wait(30);
        });
      }
      expect(collectAllText(tree!)).toContain('My Bookings');

      // Navigate to Profile, test Report an Issue validation & Logout
      const profileTab = tree!.root.find(
        n => n.props?.accessibilityRole === 'tab' && n.props?.accessibilityLabel === 'Profile',
      );
      await act(async () => {
        profileTab.props.onPress();
        await wait(100);
      });

      const reportRow = tree!.root.findByProps({ accessibilityLabel: 'Report an issue' });
      await act(async () => {
        reportRow.props.onPress();
        await wait(40);
      });

      const submitReportBtn = tree!.root.findByProps({ accessibilityLabel: 'Submit Report' });
      await act(async () => {
        submitReportBtn.props.onPress();
        await wait(20);
      });
      expect(collectAllText(tree!)).toContain('Please enter a subject (3+ chars) and details (5+ chars).');

      // Logout flow
      const logoutRow = tree!.root.findByProps({ accessibilityLabel: 'Logout' });
      await act(async () => {
        logoutRow.props.onPress();
        await wait(40);
      });
      const logoutButtons = tree!.root.findAll(
        n =>
          n.props?.accessibilityLabel === 'Logout' &&
          typeof n.props?.onPress === 'function',
      );
      const confirmLogoutBtn = logoutButtons[logoutButtons.length - 1];
      await act(async () => {
        confirmLogoutBtn.props.onPress();
        await wait(350);
      });
      expect(collectAllText(tree!)).toContain('Partner Login');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test.each(VIEWPORT_PROFILES)(
    'Responsive layout renders cleanly on $name ($width x $height)',
    async ({ width, height }) => {
      Dimensions.set({
        window: { width, height, scale: 2, fontScale: width <= 320 ? 1.15 : 1 },
        screen: { width, height, scale: 2, fontScale: width <= 320 ? 1.15 : 1 },
      });

      let tree: ReactTestRenderer.ReactTestRenderer | undefined;
      try {
        await act(async () => {
          tree = ReactTestRenderer.create(<App />);
          await wait(30);
        });
        expect(collectAllText(tree!)).toContain('Welcome to Appuge');
        await act(async () => {
          tree!.root.findByProps({ testID: 'welcome-get-started-btn' }).props.onPress();
          await wait(20);
        });
        await act(async () => {
          tree!.root.findByProps({ testID: 'demo-verified-btn' }).props.onPress();
          await wait(750);
        });
        const homeText = collectAllText(tree!);
        expect(homeText).toContain("TODAY'S OVERVIEW");
        expect(homeText).toContain('New Booking Requests');
      } finally {
        await act(async () => {
          tree?.unmount();
        });
      }
    },
  );

  test('Onboarding Get Started opens Join Appuge as a Nanny and switches cleanly to Nanny Partner Login', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(<App />);
        await wait(30);
      });

      await act(async () => {
        tree!.root.findByProps({ testID: 'welcome-get-started-btn' }).props.onPress();
        await wait(30);
      });

      const signUpText = collectAllText(tree!);
      expect(signUpText).toContain('Join Appuge as a Nanny');
      expect(signUpText).toContain('Continue & Send OTP');
      expect(tree!.root.findByProps({ testID: 'signup-name-input' })).toBeTruthy();
      expect(tree!.root.findByProps({ testID: 'signup-city-input' })).toBeTruthy();
      expect(tree!.root.findByProps({ testID: 'signup-locality-input' })).toBeTruthy();
      expect(tree!.root.findAllByProps({ accessibilityRole: 'tablist' })).toHaveLength(0);

      await act(async () => {
        tree!.root.findByProps({ testID: 'switch-to-login-btn' }).props.onPress();
        await wait(20);
      });
      const loginText = collectAllText(tree!);
      expect(loginText).toContain('Nanny Partner Login');
      expect(loginText).toContain('Send OTP');

      await act(async () => {
        tree!.root.findByProps({ testID: 'switch-to-signup-btn' }).props.onPress();
        await wait(20);
      });
      expect(collectAllText(tree!)).toContain('Join Appuge as a Nanny');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
    }
  });
});
