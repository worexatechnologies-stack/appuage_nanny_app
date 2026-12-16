import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, CheckCheck } from 'lucide-react-native';
import { Colors, MIN_TOUCH_TARGET, Radii, Spacing, Typography } from '../../theme';
import { EmptyStateView, NotificationRow } from '../ui';
import { PartnerNotification } from '../../types/domain';
import { usePartner } from '../../context/PartnerContext';

interface NotificationsModalProps {
  visible: boolean;
  onClose: () => void;
  onRouteNotification: (item: PartnerNotification) => void;
}

const FILTER_TABS = ['All'] as const;

type FilterTab = (typeof FILTER_TABS)[number];

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  visible,
  onClose,
  onRouteNotification,
}) => {
  const {
    notifications,
    enquiries,
    markNotificationRead,
    markAllNotificationsRead,
    refreshWorkspace,
  } = usePartner();

  const [refreshing, setRefreshing] = useState(false);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [locallyReadEnquiryIds, setLocallyReadEnquiryIds] = useState<
    Record<string, boolean>
  >({});
  const [tab, setTab] = useState<'ALL' | 'UNREAD'>('ALL');

  const mergedNotifications = useMemo<PartnerNotification[]>(() => {
    const enquiryNotifs: PartnerNotification[] = enquiries
      .filter(e => e.status === 'NEW')
      .filter(e => !notifications.some(n => n.id === `enq-notif-${e.id}`))
      .map(e => {
        const id = `enq-notif-${e.id}`;
        return {
          id,
          category: 'ENQUIRY',
          title: `New Booking Request: ${e.careCategory}`,
          body: `${e.dateText} · ${e.timeText} · ${e.approximateLocality}`,
          createdAt: e.createdAt || 'Just now',
          isRead: Boolean(locallyReadEnquiryIds[id]),
          targetScreen: 'ENQUIRIES',
        };
      });
    return [...enquiryNotifs, ...notifications];
  }, [enquiries, notifications, locallyReadEnquiryIds]);

  const unreadCount = useMemo(
    () => mergedNotifications.filter(n => !n.isRead).length,
    [mergedNotifications],
  );

  const filteredNotifications = useMemo(
    () =>
      tab === 'UNREAD'
        ? mergedNotifications.filter(n => !n.isRead)
        : mergedNotifications,
    [mergedNotifications, tab],
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshWorkspace();
    } finally {
      setRefreshing(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAllRead) {
      return;
    }
    const nextEnquiryRead: Record<string, boolean> = {};
    const apiIds: string[] = [];
    mergedNotifications.forEach(n => {
      if (n.id.startsWith('enq-notif-')) {
        nextEnquiryRead[n.id] = true;
      } else if (!n.isRead) {
        apiIds.push(n.id);
      }
    });
    setLocallyReadEnquiryIds(prev => ({ ...prev, ...nextEnquiryRead }));
    if (apiIds.length > 0) {
      setMarkingAllRead(true);
      try {
        await markAllNotificationsRead(apiIds);
      } finally {
        setMarkingAllRead(false);
      }
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        {/* Responsive Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Close notifications">
            <ArrowLeft size={20} color={Colors.midnightNavy} />
          </TouchableOpacity>

          <View style={styles.titleWrap}>
            <Text style={Typography.sectionTitle} numberOfLines={1}>
              Notifications
            </Text>
            {unreadCount > 0 ? (
              <View style={styles.unreadPill}>
                <Text style={styles.unreadPillText}>{unreadCount}</Text>
              </View>
            ) : null}
          </View>

          {unreadCount > 0 ? (
            <TouchableOpacity
              onPress={handleMarkAllRead}
              style={styles.markAllBtn}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read">
              <CheckCheck size={16} color={Colors.forestDeep} />
              <Text style={styles.markAllText}>Mark all</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Segmented Filter Bar */}
        <View style={styles.segmentWrap}>
          <View style={styles.segmentBar}>
            <TouchableOpacity
              style={[styles.segmentItem, tab === 'ALL' && styles.segmentItemActive]}
              onPress={() => setTab('ALL')}>
              <Text
                style={[
                  styles.segmentText,
                  tab === 'ALL' && styles.segmentTextActive,
                ]}>
                All ({mergedNotifications.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segmentItem, tab === 'UNREAD' && styles.segmentItemActive]}
              onPress={() => setTab('UNREAD')}>
              <Text
                style={[
                  styles.segmentText,
                  tab === 'UNREAD' && styles.segmentTextActive,
                ]}>
                Unread ({unreadCount})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Virtualized Notification List */}
        <FlatList
          data={filteredNotifications}
          keyExtractor={item => item.id}
          refreshing={Boolean(refreshing)}
          onRefresh={handleRefresh}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyStateView
              title="No notifications here"
              description="Booking requests, verification updates, and payout alerts will appear here."
            />
          }
          renderItem={({ item }) => (
            <NotificationRow
              item={item}
              onPress={() => {
                if (item.id.startsWith('enq-notif-')) {
                  setLocallyReadEnquiryIds(prev => ({ ...prev, [item.id]: true }));
                } else {
                  void markNotificationRead(item.id);
                }
                onClose();
                onRouteNotification(item);
              }}
            />
          )}
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.coolSilver,
    gap: Spacing.xs,
  },
  backBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  unreadPill: {
    backgroundColor: Colors.forestDeep,
    borderRadius: Radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  unreadPillText: {
    ...Typography.captionStrong,
    color: Colors.inkInverse,
    fontSize: 11,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: Spacing.xs,
  },
  markAllText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  filterBarWrap: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.coolSilver,
    backgroundColor: Colors.surface,
  },
  filterBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    backgroundColor: Colors.surface,
  },
  filterChipActive: {
    backgroundColor: Colors.midnightNavy,
    borderColor: Colors.midnightNavy,
  },
  filterChipText: {
    ...Typography.captionStrong,
    color: Colors.midnightNavy,
  },
  filterChipTextActive: {
    color: Colors.inkInverse,
  },
  segmentWrap: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  segmentBar: {
    flexDirection: 'row',
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.pill,
    padding: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  segmentItemActive: {
    backgroundColor: Colors.surface,
  },
  segmentText: {
    ...Typography.captionStrong,
    color: Colors.inkSecondary,
  },
  segmentTextActive: {
    color: Colors.dangerText,
  },
  listContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
    gap: Spacing.sm,
  },
});
