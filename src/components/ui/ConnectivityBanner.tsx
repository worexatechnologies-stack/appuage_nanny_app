import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { RefreshCw, WifiOff } from 'lucide-react-native';
import { Colors, FontFamilies, MIN_TOUCH_TARGET, Radii, Spacing } from '../../theme';

export type ConnectionState = 'CONNECTED' | 'RECONNECTING' | 'OFFLINE' | 'DEMO_SANDBOX';

interface ConnectivityBannerProps {
  connectionState: ConnectionState;
  isDemoMode?: boolean;
  onRetry?: () => void;
}

/**
 * Minimal offline/reconnecting strip. Never adds promotional or sandbox noise
 * onto primary tabs during normal operation.
 */
export const ConnectivityBanner: React.FC<ConnectivityBannerProps> = ({
  connectionState,
  onRetry,
}) => {
  if (connectionState !== 'OFFLINE' && connectionState !== 'RECONNECTING') {
    return null;
  }

  const isOffline = connectionState === 'OFFLINE';

  return (
    <View
      style={styles.offlineBanner}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite">
      <View style={styles.leftRow}>
        <WifiOff size={15} color={Colors.dangerText} />
        <Text style={styles.offlineTitle} numberOfLines={1}>
          {isOffline ? 'Offline · Last synced view' : 'Reconnecting…'}
        </Text>
      </View>
      {onRetry ? (
        <TouchableOpacity
          onPress={onRetry}
          style={styles.retryBtn}
          accessibilityRole="button"
          accessibilityLabel="Retry connection">
          <RefreshCw size={13} color={Colors.forestDeep} />
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export const DemoMicroBadge: React.FC<{ visible: boolean }> = ({ visible }) => {
  if (!visible) {
    return null;
  }
  return (
    <View style={styles.demoChip}>
      <View style={styles.demoDot} />
      <Text style={styles.demoLabel}>Demo</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.md,
    backgroundColor: Colors.dangerBg,
    gap: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  offlineTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.dangerText,
  },
  retryBtn: {
    minHeight: MIN_TOUCH_TARGET - 14,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivory,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  retryText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  demoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    backgroundColor: Colors.goldPale,
  },
  demoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.gold,
  },
  demoLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    fontWeight: '600',
    color: Colors.goldDeep,
  },
});
