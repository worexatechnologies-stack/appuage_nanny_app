import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CalendarCheck,
  Home,
  Inbox,
  UserRound,
  Wallet,
} from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Spacing,
} from '../../theme';
import { triggerHaptic, useReducedMotion } from '../../utils/motion';

interface CustomBottomTabBarProps extends BottomTabBarProps {
  newEnquiryCount?: number;
  availabilityOffline?: boolean;
}

export const CustomBottomTabBar: React.FC<CustomBottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
  newEnquiryCount = 0,
  availabilityOffline = false,
}) => {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  const renderIcon = (routeName: string, focused: boolean) => {
    const color = focused ? Colors.forestDeep : Colors.inkSubtle;
    const strokeWidth = focused ? 2.1 : 1.7;
    const size = 19;

    switch (routeName) {
      case 'Home':
        return <Home size={size} color={color} strokeWidth={strokeWidth} />;
      case 'Requests':
      case 'Enquiries':
        return <Inbox size={size} color={color} strokeWidth={strokeWidth} />;
      case 'MyBookings':
        return (
          <CalendarCheck size={size} color={color} strokeWidth={strokeWidth} />
        );
      case 'Payments':
        return <Wallet size={size} color={color} strokeWidth={strokeWidth} />;
      case 'Profile':
      default:
        return <UserRound size={size} color={color} strokeWidth={strokeWidth} />;
    }
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {availabilityOffline ? (
        <View
          style={styles.offlineNotice}
          accessibilityLiveRegion="polite"
          testID="global-offline-status">
          <View style={styles.offlineDot} />
          <Text style={styles.offlineTitle}>You're Offline</Text>
          <Text style={styles.offlineDescription}>Not visible to parents</Text>
        </View>
      ) : null}
      <View style={styles.tabsRow} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title || route.name;
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              triggerHaptic('selection', reduceMotion);
              navigation.navigate(route.name);
            }
          };

          const showEnquiryBadge =
            (route.name === 'Requests' || route.name === 'Enquiries') &&
            newEnquiryCount > 0;

          return (
            <TouchableOpacity
              key={route.key}
              style={styles.tabItem}
              onPress={onPress}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={
                showEnquiryBadge
                  ? `${label}, ${newEnquiryCount} new`
                  : label
              }>
              <View style={styles.iconWrap}>
                {renderIcon(route.name, isFocused)}
                {showEnquiryBadge ? (
                  <View style={styles.badgePill}>
                    <Text style={styles.badgeText}>
                      {newEnquiryCount > 9 ? '9+' : newEnquiryCount}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
                numberOfLines={1}>
                {label}
              </Text>
              <View
                style={[
                  styles.activeDot,
                  isFocused && styles.activeDotVisible,
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth || 1,
    borderTopColor: Colors.coolSilver,
    paddingTop: 6,
    paddingHorizontal: Spacing.xs,
  },
  offlineNotice: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginHorizontal: Spacing.sm,
    marginBottom: 4,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radii.md,
    backgroundColor: Colors.softAqua,
  },
  offlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.slateBlue,
  },
  offlineTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    fontWeight: '700',
    color: Colors.midnightNavy,
  },
  offlineDescription: {
    fontFamily: FontFamilies.sans,
    fontSize: 10,
    color: Colors.slateBlue,
  },
  tabsRow: {
    flexDirection: 'row',
  },
  tabItem: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePill: {
    position: 'absolute',
    top: -4,
    right: -9,
    minWidth: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: Colors.terracotta,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 9,
    fontWeight: '700',
    color: Colors.inkInverse,
    lineHeight: 11,
  },
  tabLabel: {
    fontFamily: FontFamilies.sans,
    fontSize: 10,
    color: Colors.inkSubtle,
    marginTop: 1,
  },
  tabLabelActive: {
    fontFamily: FontFamilies.sansMedium,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'transparent',
    marginTop: 1,
  },
  activeDotVisible: {
    backgroundColor: Colors.forestDeep,
  },
});
