import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  BottomTabBarProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import { Colors, FontFamilies, Radii, Shadows, Spacing } from '../theme';
import { MainTabRoute, usePartner } from '../context/PartnerContext';
import { PartnerNotification } from '../types/domain';
import { SplashRevealScreen } from '../screens/onboarding/SplashRevealScreen';
import { OnboardingScreen } from '../screens/onboarding/OnboardingScreen';
import { PhoneAuthScreen } from '../screens/auth/PhoneAuthScreen';
import { RegistrationWizardScreen } from '../screens/onboarding/RegistrationWizardScreen';
import { ActiveSessionScreen } from '../screens/session/ActiveSessionScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { EnquiriesScreen } from '../screens/enquiries/EnquiriesScreen';
import { MyBookingsScreen } from '../screens/bookings/MyBookingsScreen';
import { PaymentsScreen } from '../screens/payments/PaymentsScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { CustomBottomTabBar } from '../components/navigation/CustomBottomTabBar';
import { NotificationsModal } from '../components/notifications/NotificationsModal';
import { PaymentsModal } from '../components/payments/PaymentsModal';
import { SubscriptionModal } from '../components/subscription/SubscriptionModal';
import { AvailabilityModal } from '../components/availability/AvailabilityModal';
import { ReviewsModal } from '../components/reviews/ReviewsModal';
import { VerificationCentreModal } from '../components/verification/VerificationCentreModal';
import { parsePartnerDeepLink } from '../services/deepLinkService';
import { isDevelopmentPreviewAvailable } from '../config/developmentPreview';
import {
  canAccessApprovedHome,
  isRegistrationCompleteAndSubmitted,
} from '../utils/navigationGuards';

const IS_TEST =
  (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env
    ?.NODE_ENV === 'test';

export type MainTabParamList = {
  Home: undefined;
  Requests: undefined;
  MyBookings: undefined;
  Payments: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();
export const navigationRef = createNavigationContainerRef<MainTabParamList>();

const FloatingBannerToast: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { bannerMessage, clearBanner } = usePartner();

  useEffect(() => {
    if (!bannerMessage) {
      return;
    }
    const timer = setTimeout(clearBanner, 3800);
    return () => clearTimeout(timer);
  }, [bannerMessage, clearBanner]);

  if (!bannerMessage) {
    return null;
  }

  const isError = bannerMessage.tone === 'error';
  const isSuccess = bannerMessage.tone === 'success';

  const bg = isError
    ? Colors.dangerBg
    : isSuccess
      ? Colors.verifiedBg
      : Colors.ivoryWarm;
  const fg = isError
    ? Colors.dangerText
    : isSuccess
      ? Colors.verifiedText
      : Colors.forestDeep;

  return (
    <View
      style={[styles.toastWrap, { top: Math.max(insets.top + 8, 18) }]}
      pointerEvents="box-none">
      <View
        style={[styles.toastCard, { backgroundColor: bg }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite">
        {isError ? (
          <AlertCircle size={16} color={fg} />
        ) : isSuccess ? (
          <CheckCircle2 size={16} color={fg} />
        ) : (
          <Info size={16} color={fg} />
        )}
        <Text style={[styles.toastText, { color: fg }]} numberOfLines={3}>
          {bannerMessage.text}
        </Text>
        <TouchableOpacity
          onPress={clearBanner}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification">
          <X size={15} color={fg} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const navigateMainTab = (tab: MainTabRoute) => {
  if (navigationRef.isReady()) {
    navigationRef.navigate(tab as never);
  }
};

const HomeTabRoute: React.FC = () => (
  <HomeScreen onNavigateTab={navigateMainTab} />
);

const RequestsTabRoute: React.FC = () => (
  <EnquiriesScreen onNavigateTab={navigateMainTab} />
);

const MyBookingsTabRoute: React.FC = () => (
  <MyBookingsScreen onNavigateTab={navigateMainTab} />
);

const ProfileTabRoute: React.FC = () => (
  <ProfileScreen onNavigateTab={navigateMainTab} />
);

const PartnerTabBar: React.FC<BottomTabBarProps> = props => {
  const {
    enquiries,
    profile,
    isEligibleForEnquiries,
    developmentPreviewEnabled,
  } = usePartner();
  const availabilityOffline = Boolean(
    profile &&
      !profile.isOnline &&
      !developmentPreviewEnabled,
  );
  const newEnquiryCount =
    isEligibleForEnquiries && profile?.isOnline
    ? enquiries.filter(e => e.status === 'NEW').length
    : 0;
  return (
    <CustomBottomTabBar
    {...props}
    newEnquiryCount={newEnquiryCount}
    availabilityOffline={availabilityOffline}
    />
  );
};

export const PartnerAppRoot: React.FC = () => {
  const {
    phase,
    session,
    profile,
    completeOnboarding,
    verificationModalVisible,
    setHighlightedVerificationDocType,
    refreshWorkspace,
    activeSessionBookingId,
    closeActiveSession,
    openVerificationCentre,
    closeVerificationCentre,
    notificationsModalVisible,
    openNotificationsCentre,
    closeNotificationsCentre,
    paymentsModalVisible,
    paymentsInitialTab,
    closePaymentsModal,
    subscriptionModalVisible,
    openSubscriptionModal,
    closeSubscriptionModal,
    availabilityModalVisible,
    openAvailabilityModal,
    closeAvailabilityModal,
    reviewsModalVisible,
    openReviewsModal,
    closeReviewsModal,
    setSelectedEnquiryIdFromNav,
    developmentPreviewEnabled,
  } = usePartner();

  const [splashDone, setSplashDone] = useState(IS_TEST);

  // Handle incoming deep links (`appugepartner://...`) once authenticated in MAIN
  useEffect(() => {
    if (phase !== 'MAIN') {
      return;
    }

    const handleUrl = (url: string | null | undefined) => {
      const target = parsePartnerDeepLink(url);
      if (!target || !navigationRef.isReady()) {
        return;
      }
      navigationRef.navigate(target.tab as never);
      if (target.tab === 'Requests' && target.enquiryId) {
        setSelectedEnquiryIdFromNav(target.enquiryId);
      }
      if (target.tab === 'Home') {
        if (target.openVerification) {
          openVerificationCentre();
        } else if (target.openNotifications) {
          openNotificationsCentre();
        } else if (target.openAvailability) {
          openAvailabilityModal();
        }
      }
      if (target.tab === 'Profile' && target.section === 'payments') {
        navigateMainTab('Payments');
      } else if (target.tab === 'Profile' && target.section === 'subscription') {
        openSubscriptionModal();
      } else if (target.tab === 'Profile' && target.section === 'reviews') {
        openReviewsModal();
      }
    };

    Linking.getInitialURL()
      .then(handleUrl)
      .catch(() => {});

    const sub = Linking.addEventListener('url', event => {
      handleUrl(event.url);
    });

    return () => sub.remove();
  }, [
    phase,
    session,
    profile,
    openAvailabilityModal,
    openNotificationsCentre,
    openReviewsModal,
    openSubscriptionModal,
    openVerificationCentre,
    setSelectedEnquiryIdFromNav,
  ]);

  const isApprovedNanny = canAccessApprovedHome(
    profile,
    developmentPreviewEnabled,
    isDevelopmentPreviewAvailable,
  );

  const handleRouteNotification = useCallback(
    (item: PartnerNotification) => {
      const affectedDoc =
        item.affectedDocType || item.docType || item.documentType || null;
      if (affectedDoc) {
        setHighlightedVerificationDocType(affectedDoc);
      }
      if (
        item.targetScreen === 'VERIFICATION' ||
        item.category === 'VERIFICATION' ||
        !isApprovedNanny
      ) {
        openVerificationCentre();
        void refreshWorkspace();
        return;
      }
      if (item.targetScreen === 'ENQUIRIES') {
        if (item.relatedEnquiryId) {
          setSelectedEnquiryIdFromNav(item.relatedEnquiryId);
        }
        navigateMainTab('Requests');
        return;
      }
      if (item.targetScreen === 'BOOKINGS') {
        navigateMainTab('MyBookings');
        return;
      }
      if (item.targetScreen === 'PAYMENTS') {
        navigateMainTab('Payments');
        return;
      }
      if (item.targetScreen === 'REVIEWS') {
        openReviewsModal();
        return;
      }
      if (item.targetScreen === 'SUBSCRIPTION') {
        openSubscriptionModal();
        return;
      }
      if (item.targetScreen === 'AVAILABILITY') {
        openAvailabilityModal();
        return;
      }
      if (item.targetScreen === 'PROFILE') {
        navigateMainTab('Profile');
        return;
      }
      navigateMainTab('Home');
    },
    [
      isApprovedNanny,
      openAvailabilityModal,
      openReviewsModal,
      openSubscriptionModal,
      openVerificationCentre,
      refreshWorkspace,
      setHighlightedVerificationDocType,
      setSelectedEnquiryIdFromNav,
    ],
  );

  const renderTabBar = useCallback(
    (props: BottomTabBarProps) => <PartnerTabBar {...props} />,
    [],
  );

  const renderContent = () => {
    if (!splashDone || phase === 'BOOTING') {
      return (
        <SplashRevealScreen
          onFinish={() => setSplashDone(true)}
          durationMs={900}
        />
      );
    }

    if (phase === 'ONBOARDING') {
      return <OnboardingScreen onComplete={completeOnboarding} />;
    }

    if (phase === 'AUTH') {
      return <PhoneAuthScreen />;
    }

    if (
      phase === 'REGISTRATION' ||
      (session && !isRegistrationCompleteAndSubmitted(profile))
    ) {
      return <RegistrationWizardScreen />;
    }

    return (
      <>
        <NavigationContainer ref={navigationRef}>
          <Tab.Navigator
            initialRouteName="Home"
            backBehavior="initialRoute"
            screenOptions={{ headerShown: false }}
            tabBar={renderTabBar}>
            <Tab.Screen
              name="Home"
              component={HomeTabRoute}
              options={{ tabBarLabel: isApprovedNanny ? 'Home' : 'Status' }}
            />
            {isApprovedNanny ? (
              <>
                <Tab.Screen name="Requests" component={RequestsTabRoute} />
                <Tab.Screen
                  name="MyBookings"
                  component={MyBookingsTabRoute}
                  options={{ tabBarLabel: 'My Bookings' }}
                />
                <Tab.Screen
                  name="Payments"
                  component={PaymentsScreen}
                  options={{ tabBarLabel: 'My Money' }}
                />
              </>
            ) : null}
            <Tab.Screen name="Profile" component={ProfileTabRoute} />
          </Tab.Navigator>
        </NavigationContainer>

        <Modal
        visible={Boolean(activeSessionBookingId)}
        animationType="slide"
        onRequestClose={closeActiveSession}>
        {activeSessionBookingId ? (
          <ActiveSessionScreen
            bookingId={activeSessionBookingId}
            onClose={closeActiveSession}
          />
        ) : null}
      </Modal>

        {notificationsModalVisible ? (
          <NotificationsModal
            visible={notificationsModalVisible}
            onClose={closeNotificationsCentre}
            onRouteNotification={handleRouteNotification}
          />
        ) : null}

        {paymentsModalVisible ? (
          <PaymentsModal
            visible={paymentsModalVisible}
            initialTab={paymentsInitialTab}
            onClose={closePaymentsModal}
          />
        ) : null}

        {subscriptionModalVisible ? (
          <SubscriptionModal
            visible={subscriptionModalVisible}
            onClose={closeSubscriptionModal}
          />
        ) : null}

        {verificationModalVisible ? (
          <VerificationCentreModal
            visible
            onClose={closeVerificationCentre}
          />
        ) : null}

        {availabilityModalVisible ? (
          <AvailabilityModal
            visible={availabilityModalVisible}
            onClose={closeAvailabilityModal}
            onNavigateTab={navigateMainTab}
          />
        ) : null}

        {reviewsModalVisible ? (
          <ReviewsModal
            visible={reviewsModalVisible}
            onClose={closeReviewsModal}
          />
        ) : null}
      </>
    );
  };

  return (
    <View style={styles.root}>
      {renderContent()}
      <FloatingBannerToast />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  toastWrap: {
    position: 'absolute',
    left: Spacing.base,
    right: Spacing.base,
    zIndex: 999,
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.md,
    ...Shadows.card,
  },
  toastText: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    fontWeight: '600',
  },
});
