import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { StyleSheet, Text } from 'react-native';
import App from '../App';
import {
  localPreferenceStorage,
  secureAuthStorage,
} from '../src/services/secureAuthStorage';
import { DEMO_VERIFIED_PARTNER } from '../src/data/demoFixtures';
import { Colors } from '../src/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';

beforeEach(async () => {
  await AsyncStorage.clear();
  await secureAuthStorage.clearSession();
});

function collectAllText(tree: ReactTestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(require('react-native').Text)
    .map(n => n.props.children)
    .flat()
    .join(' ');
}

test('renders Welcome screen, 5-tab workspace, Enquiries privacy, Subscription ₹29, Availability, and Profile', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;

  try {
    await localPreferenceStorage.savePartnerProfile(DEMO_VERIFIED_PARTNER);
    const addNetInfoListener = jest.requireMock(
      '@react-native-community/netinfo',
    ).addEventListener as jest.Mock;
    addNetInfoListener.mockImplementationOnce(
      (
        listener: (state: {
          isConnected: boolean;
          isInternetReachable: boolean;
        }) => void,
      ) => {
        listener({ isConnected: false, isInternetReachable: false });
        return jest.fn();
      },
    );

    await act(async () => {
      tree = ReactTestRenderer.create(<App />);
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });

    // Verify new serene Welcome screen copy
    const welcomeText = collectAllText(tree!);
    expect(welcomeText).toContain('Welcome to Appuge');
    expect(welcomeText).toContain('Your care journey starts here.');

    // Advance from Welcome -> Partner Login
    const getStartedBtn = tree!.root.findByProps({
      testID: 'welcome-get-started-btn',
    });
    await act(async () => {
      getStartedBtn.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    });

    // Sign in via Demo Verified & Active Partner preset
    const demoVerifiedBtn = tree!.root.findByProps({
      testID: 'demo-verified-btn',
    });
    await act(async () => {
      demoVerifiedBtn.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 750));
    });

    // Verify Redesigned Home + 5 bottom navigation tabs (Home | Requests | My Bookings | My Money | Profile)
    const homeTexts = collectAllText(tree!);
    expect(homeTexts).toContain('Lakshmi');
    expect(homeTexts).toContain(
      "You're available for work and visible to parents.",
    );
    expect(homeTexts).toContain("TODAY'S OVERVIEW");
    expect(homeTexts).toContain('New Booking Requests');
    expect(homeTexts).toContain('Upcoming Bookings');
    expect(homeTexts).toContain('My Money');
    expect(homeTexts).toContain('PROFILE & PERFORMANCE');
    expect(homeTexts).toContain('Home');
    expect(homeTexts).toContain('Requests');
    expect(homeTexts).toContain('My Bookings');
    expect(homeTexts).toContain('Profile');

    const availabilityToggle = tree!.root.find(
      node =>
        node.props?.testID === 'home-online-switch' &&
        typeof node.props?.onPress === 'function',
    );
    expect(
      StyleSheet.flatten(availabilityToggle.props.style).backgroundColor,
    ).toBe(Colors.success);
    const onlineStateLabel = tree!.root
      .findAllByType(Text)
      .find(node => node.props.children === 'ONLINE · VISIBLE TO PARENTS');
    expect(
      StyleSheet.flatten(onlineStateLabel?.props.style).color,
    ).toBe(Colors.success);
    const scheduleLink = tree!.root
      .findAllByType(Text)
      .find(node => node.props.children === 'Schedule & Service Areas →');
    expect(StyleSheet.flatten(scheduleLink?.props.style).color).toBe(
      Colors.success,
    );
    await act(async () => {
      availabilityToggle.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 750));
    });

    const offlineHomeTexts = collectAllText(tree!);
    expect(offlineHomeTexts).toContain('You’re Offline');
    expect(offlineHomeTexts).toContain(
      'Parents cannot see your profile or send you new booking requests.',
    );
    expect(offlineHomeTexts).toContain('GO ONLINE');
    expect(offlineHomeTexts).toContain('Ready to work again?');
    expect(offlineHomeTexts).not.toContain("TODAY'S OVERVIEW");
    expect(offlineHomeTexts).not.toContain('New Booking Requests');
    expect(offlineHomeTexts).not.toContain('ACCEPT REQUEST');
    expect(offlineHomeTexts).not.toContain('Upcoming Bookings');
    expect(offlineHomeTexts).not.toContain('Ongoing Work');
    expect(offlineHomeTexts).not.toContain('AVAILABLE TO WITHDRAW');
    expect(offlineHomeTexts).not.toContain('APG-CARE-8840');
    expect(offlineHomeTexts).toContain('Home');
    expect(offlineHomeTexts).toContain('Requests');
    expect(offlineHomeTexts).toContain('My Bookings');
    expect(offlineHomeTexts).toContain('My Money');
    expect(offlineHomeTexts).toContain('Profile');

    const requestsTabOffline = tree!.root.findAll(
      node =>
        node.props?.accessibilityRole === 'tab' &&
        typeof node.props?.accessibilityLabel === 'string' &&
        node.props.accessibilityLabel.startsWith('Requests'),
    )[0];
    await act(async () => {
      requestsTabOffline.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });
    const offlineRequestsTexts = collectAllText(tree!);
    expect(offlineRequestsTexts).toContain("You're Offline");
    expect(offlineRequestsTexts).toContain(
      "New booking requests are hidden while you're offline.",
    );
    expect(offlineRequestsTexts).not.toContain('ACCEPT REQUEST');

    const bookingsTabOffline = tree!.root.findAll(
      node =>
        node.props?.accessibilityRole === 'tab' &&
        node.props?.accessibilityLabel === 'My Bookings',
    )[0];
    await act(async () => {
      bookingsTabOffline.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });
    expect(collectAllText(tree!)).toContain('APG-CARE-8840');
    expect(
      tree!.root.findByProps({ testID: 'global-offline-status' }),
    ).toBeDefined();

    const moneyTabOffline = tree!.root.findAll(
      node =>
        node.props?.accessibilityRole === 'tab' &&
        node.props?.accessibilityLabel === 'My Money',
    )[0];
    await act(async () => {
      moneyTabOffline.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });
    expect(
      tree!.root.findByProps({ testID: 'global-offline-status' }),
    ).toBeDefined();

    const profileTabOffline = tree!.root.findAll(
      node =>
        node.props?.accessibilityRole === 'tab' &&
        node.props?.accessibilityLabel === 'Profile',
    )[0];
    await act(async () => {
      profileTabOffline.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });
    expect(
      tree!.root.findByProps({ testID: 'global-offline-status' }),
    ).toBeDefined();

    const homeTabOffline = tree!.root.findAll(
      node =>
        node.props?.accessibilityRole === 'tab' &&
        node.props?.accessibilityLabel === 'Home',
    )[0];
    await act(async () => {
      homeTabOffline.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });
    await act(async () => {
      tree!.root
        .find(
          node =>
            node.props?.testID === 'offline-go-online-btn' &&
            typeof node.props?.onPress === 'function',
        )
        .props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 750));
    });
    const backOnlineText = collectAllText(tree!);
    expect(backOnlineText).toContain('TODAY\'S OVERVIEW');
    expect(backOnlineText).toContain('New Booking Requests');

    // Navigate to Requests and verify approximate locality & pre-auth address masking + ACCEPT/REJECT
    const requestsTab = tree!.root.findAll(
      node =>
        node.props?.accessibilityRole === 'tab' &&
        typeof node.props?.accessibilityLabel === 'string' &&
        node.props.accessibilityLabel.startsWith('Requests'),
    )[0];
    await act(async () => {
      requestsTab.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });

    const enquiriesText = collectAllText(tree!);
    expect(enquiriesText).toContain('Newborn & Postpartum Care');
    expect(enquiriesText).toContain('Indiranagar (100ft Rd Zone)');
    expect(enquiriesText).toContain('ACCEPT REQUEST');
    expect(enquiriesText).toContain('REJECT');
    expect(enquiriesText).not.toContain('Flat 304');
    expect(enquiriesText).not.toContain('98452');

    // Open first enquiry detail modal
    const firstEnquiryItem = tree!.root.findByProps({
      testID: 'enquiry-item-enq-501',
    });
    await act(async () => {
      firstEnquiryItem.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });

    const detailTexts = collectAllText(tree!);
    expect(detailTexts).toContain('Verified Family');
    expect(detailTexts).toContain('SCHEDULE');
    expect(detailTexts).toContain('CARE REQUIREMENTS');
    expect(detailTexts).toContain('Location & privacy protection');

    const closeDetailBtn = tree!.root.findByProps({
      accessibilityLabel: 'Close enquiry details',
    });
    await act(async () => {
      closeDetailBtn.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    });

    // Verify My Bookings tab (Upcoming / Ongoing / Completed / Cancelled)
    const bookingsTab = tree!.root.findAll(
      node =>
        node.props?.accessibilityRole === 'tab' &&
        node.props?.accessibilityLabel === 'My Bookings',
    )[0];
    await act(async () => {
      bookingsTab.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    });
    const bookingsTexts = collectAllText(tree!);
    expect(bookingsTexts).toContain('My Bookings');
    expect(bookingsTexts).toContain('APG-CARE-8840');
    expect(bookingsTexts).toContain('Newborn Morning Support');

    // Verify Profile and Subscription ₹29 modal
    const profileTab = tree!.root.findAll(
      node =>
        node.props?.accessibilityRole === 'tab' &&
        node.props?.accessibilityLabel === 'Profile',
    )[0];
    await act(async () => {
      profileTab.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    });
    const profileTexts = collectAllText(tree!);
    expect(profileTexts).toContain('Verification centre');
    expect(profileTexts).toContain('Availability settings');
    expect(profileTexts).toContain('Subscription history');
    expect(profileTexts).toContain('Payments & wallet');
    expect(profileTexts).toContain('Logout');

    const subRow = tree!.root.findByProps({
      accessibilityLabel: 'Subscription history',
    });
    await act(async () => {
      subRow.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });
    const subTexts = collectAllText(tree!);
    expect(subTexts).toContain('Appuge Partner Membership');
    expect(subTexts).toContain('₹29');
    expect(subTexts).toContain('Payment History');

    const closeSubBtn = tree!.root.findByProps({
      accessibilityLabel: 'Close subscription',
    });
    await act(async () => {
      closeSubBtn.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    });

    // Switch to My Money tab and verify Wallet, Booking Earnings, and History filters
    const paymentsTab = tree!.root.findAll(
      node =>
        node.props?.accessibilityRole === 'tab' &&
        node.props?.accessibilityLabel === 'My Money',
    )[0];
    await act(async () => {
      paymentsTab.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });

    const paymentsOverviewTexts = collectAllText(tree!);
    expect(paymentsOverviewTexts).toContain('My Money');
    expect(paymentsOverviewTexts).toContain('Your earnings from Appuge');
    expect(paymentsOverviewTexts).toContain('MONEY YOU CAN WITHDRAW');
    expect(paymentsOverviewTexts).toContain('WITHDRAW MONEY');
    expect(paymentsOverviewTexts).toContain('WAITING FOR PAYMENT');
    expect(paymentsOverviewTexts).toContain('TOTAL MONEY RECEIVED');
    expect(paymentsOverviewTexts).toContain('Recent Payments');

    // Open a Recent Payment to verify Payment Details calculation layout
    const recentRow = tree!.root.findByProps({
      testID: 'recent-payment-APG-CARE-8835',
    });
    await act(async () => {
      recentRow.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    });
    const detailSheetTexts = collectAllText(tree!);
    expect(detailSheetTexts).toContain('Payment Details');
    expect(detailSheetTexts).toContain('Booking amount');
    expect(detailSheetTexts).toContain('Appuge service fee');
    expect(detailSheetTexts).toContain('Other deductions');
    expect(detailSheetTexts).toContain('Your earnings');
    expect(detailSheetTexts).toContain('This is the amount you earned from this booking.');

    // Open Payment History via "View all payments" and test Waiting filter
    const viewAllBtn = tree!.root.findByProps({
      testID: 'view-all-payments-btn',
    });
    await act(async () => {
      viewAllBtn.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    });
    const waitingFilter = tree!.root.findByProps({
      testID: 'history-filter-waiting',
    });
    await act(async () => {
      waitingFilter.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    });
    const historyTexts = collectAllText(tree!);
    expect(historyTexts).toContain('Payment History');
    expect(historyTexts).toContain('Waiting for payment');
  } finally {
    if (tree) {
      await act(async () => {
        tree!.unmount();
      });
    }
  }
});

test('Under Review partner sees State B on Home and can open full Verification Centre checklist', async () => {
  await AsyncStorage.setItem('@appuge_partner/onboarding_seen_v1', 'true');

  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  try {
    await act(async () => {
      tree = ReactTestRenderer.create(<App />);
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });

    const demoPendingBtn = tree!.root.findByProps({
      testID: 'demo-pending-btn',
    });
    await act(async () => {
      demoPendingBtn.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 750));
    });

    const homeTexts = collectAllText(tree!);
    expect(homeTexts).toContain("You're Offline");
    expect(homeTexts).toContain(
      'Your profile must be approved before parents can see it.',
    );

    const openVerifBtn = tree!.root
      .findAllByProps({ testID: 'offline-eligibility-action-btn' })
      .find(node => typeof node.props.onPress === 'function');
    expect(openVerifBtn).toBeDefined();
    await act(async () => {
      openVerifBtn!.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 30));
    });

    const verifTexts = collectAllText(tree!);
    expect(verifTexts).toContain('Your Verification');
    expect(verifTexts).toContain('Identity proof');
    expect(verifTexts).toContain('Address proof');
    expect(verifTexts).toContain('Employer references');
    expect(verifTexts).toContain('Background verification consent');
    expect(verifTexts).toContain('Fitness verification');

    const approvedDemoBtn = tree!.root.findByProps({
      testID: 'demo-auto-approve-btn',
    });
    await act(async () => {
      approvedDemoBtn.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 750));
    });

    const approvedHomeTexts = collectAllText(tree!);
    expect(approvedHomeTexts).toContain('Deepa');
    expect(approvedHomeTexts).toContain('You’re Online');
    expect(approvedHomeTexts).toContain('New Booking Requests');
  } finally {
    if (tree) {
      await act(async () => {
        tree!.unmount();
      });
    }
  }
});
