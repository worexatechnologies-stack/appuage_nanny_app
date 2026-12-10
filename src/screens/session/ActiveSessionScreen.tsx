import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Baby,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  Radii,
  Spacing,
  Typography,
} from '../../theme';
import { AtelierButton, StatusBadge } from '../../components/ui';
import { LiveLocationCard } from '../../components/session/LiveLocationCard';
import { usePartner } from '../../context/PartnerContext';
import { EarlyCheckoutRequestState } from '../../types/earlyCheckout';
import { EarlyCheckoutModal } from './EarlyCheckoutModal';

interface ActiveSessionScreenProps {
  bookingId: string;
  onClose: () => void;
}

interface TimelineEvent {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
}

const ROOM_OPTIONS = [
  'Living Room',
  'Bedroom',
  'Kitchen',
  'Nursery / Play Area',
  'Other Area',
] as const;

const formatHMS = (totalSeconds: number) => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map(v => String(v).padStart(2, '0')).join(':');
};

const formatTimeNow = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export const ActiveSessionScreen: React.FC<ActiveSessionScreenProps> = ({
  bookingId,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const {
    profile,
    managedBookings,
    completeBookingWork,
    sendBookingMessage,
    sessionRoom,
    sessionLocationUpdatedAt,
    updateSessionRoom,
  } = usePartner();

  const booking = useMemo(
    () => managedBookings.find(b => b.id === bookingId),
    [managedBookings, bookingId],
  );

  const [now, setNow] = useState(() => Date.now());
  const [locationActive, setLocationActive] = useState(true);
  const [parentExpanded, setParentExpanded] = useState(false);
  const [childExpanded, setChildExpanded] = useState(false);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkoutConfirmOpen, setCheckoutConfirmOpen] = useState(false);
  const [earlyCheckoutModalOpen, setEarlyCheckoutModalOpen] = useState(false);
  const [earlyCheckoutState, setEarlyCheckoutState] =
    useState<EarlyCheckoutRequestState | null>(null);

  const [timeline, setTimeline] = useState<TimelineEvent[]>(() => [
    {
      id: 'evt-gps',
      title: 'Location sharing started',
      detail: 'Live GPS updates active for this booking',
      timeLabel: formatTimeNow(),
    },
    {
      id: 'evt-checkin',
      title: 'Nanny checked in',
      detail: 'Verified with parent OTP',
      timeLabel: formatTimeNow(),
    },
    {
      id: 'evt-started',
      title: 'Session started',
      detail: 'Active childcare session in progress',
      timeLabel: formatTimeNow(),
    },
  ]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!booking) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.emptyWrap}>
          <Text style={Typography.sectionTitle}>Session Completed</Text>
          <Text style={Typography.caption}>
            This booking is no longer active.
          </Text>
          <AtelierButton label="Back to Home" onPress={onClose} />
        </View>
      </SafeAreaView>
    );
  }

  const bookedHours = 2;
  const startMs = booking.attendance?.checkedInAtIso
    ? Date.parse(booking.attendance.checkedInAtIso) || Date.now()
    : Date.now();
  const elapsedSeconds = Math.max(0, Math.floor((now - startMs) / 1000));
  const bookedSeconds = bookedHours * 3600;
  const isOvertime = elapsedSeconds > bookedSeconds;
  const remainingSeconds = Math.max(0, bookedSeconds - elapsedSeconds);
  const overtimeSeconds = Math.max(0, elapsedSeconds - bookedSeconds);

  const handleRoomUpdate = async (room: string) => {
    if (room === sessionRoom) {
      return;
    }
    updateSessionRoom(room);
    const timeLabel = formatTimeNow();
    setTimeline(prev => [
      {
        id: `evt-room-${Date.now()}`,
        title: `Moved to ${room}`,
        detail: 'Nanny-confirmed room update · Parent notified',
        timeLabel,
      },
      ...prev,
    ]);
    try {
      await sendBookingMessage(booking.id, `Room update: Nanny is now in the ${room}.`);
    } catch {
      // Offline/demo fallback
    }
  };

  const handleCheckout = () => {
    if (busy) {
      return;
    }
    setCheckoutConfirmOpen(true);
  };

  const confirmCheckout = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      setLocationActive(false);
      const ok = await completeBookingWork(booking.id);
      if (ok) {
        setCheckoutConfirmOpen(false);
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  const visibleTimeline = showAllActivity ? timeline : timeline.slice(0, 3);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* A. Compact Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Back to Home">
          <ArrowLeft size={20} color={Colors.midnightNavy} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Active Session</Text>
          <Text style={Typography.caption}>
            {booking.bookingReference} · {booking.timeLabel}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <StatusBadge compact tone="verified" label="LIVE" />
          <Text
            style={[
              styles.headerCountdown,
              { color: isOvertime ? Colors.dangerText : Colors.forestDeep },
            ]}>
            {isOvertime
              ? `+${formatHMS(overtimeSeconds)}`
              : formatHMS(remainingSeconds)}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 130 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}>
        {/* B. Live Location – Main Hero Section */}
        <LiveLocationCard
          sessionRoom={sessionRoom}
          lastUpdatedAt={sessionLocationUpdatedAt}
          locationActive={locationActive}
          showRoomControls
          onSelectRoom={handleRoomUpdate}
        />

        {/* C. Compact Session Overview */}
        <View style={styles.overviewStrip}>
          <View style={styles.overviewCell}>
            <Text style={Typography.caption}>Nanny</Text>
            <Text style={Typography.bodyStrong} numberOfLines={1}>
              {profile?.fullName || 'Verified Nanny'}
            </Text>
            <View style={styles.rowGap}>
              <ShieldCheck size={12} color={Colors.forestDeep} />
              <Text style={Typography.caption}>Verified</Text>
            </View>
          </View>
          <View style={styles.overviewDivider} />
          <View style={styles.overviewCell}>
            <Text style={Typography.caption}>Parent & Child</Text>
            <Text style={Typography.bodyStrong} numberOfLines={1}>
              {booking.customerFirstName}
            </Text>
            <Text style={Typography.caption} numberOfLines={1}>
              {booking.childAgeGroup || 'Infant'}
            </Text>
          </View>
          <View style={styles.overviewDivider} />
          <View style={styles.overviewCell}>
            <Text style={Typography.caption}>Schedule</Text>
            <Text style={Typography.bodyStrong} numberOfLines={1}>
              {booking.dateLabel}
            </Text>
            <Text style={Typography.caption} numberOfLines={1}>
              {bookedHours} hrs booked
            </Text>
          </View>
        </View>

        {/* D. Expandable Parent Details */}
        <View style={styles.accordionCard}>
          <TouchableOpacity
            style={styles.accordionHeader}
            onPress={() => setParentExpanded(v => !v)}>
            <View style={styles.rowGap}>
              <User size={16} color={Colors.forestDeep} />
              <Text style={Typography.bodyStrong}>Parent Details</Text>
            </View>
            {parentExpanded ? (
              <ChevronUp size={18} color={Colors.inkSecondary} />
            ) : (
              <ChevronDown size={18} color={Colors.inkSecondary} />
            )}
          </TouchableOpacity>
          {parentExpanded ? (
            <View style={styles.accordionBody}>
              <Text style={Typography.caption}>
                Name: {booking.customerFirstName}
              </Text>
              <Text style={Typography.caption}>
                Phone: {booking.customerPhoneMasked}
              </Text>
              <TouchableOpacity
                style={styles.callBtn}
                onPress={() => Linking.openURL(`tel:${booking.customerPhoneMasked}`)}>
                <Phone size={14} color={Colors.inkInverse} />
                <Text style={styles.callBtnText}>Call Parent</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {/* E. Expandable Child Details */}
        <View style={styles.accordionCard}>
          <TouchableOpacity
            style={styles.accordionHeader}
            onPress={() => setChildExpanded(v => !v)}>
            <View style={styles.rowGap}>
              <Baby size={16} color={Colors.forestDeep} />
              <Text style={Typography.bodyStrong}>Child Details</Text>
            </View>
            {childExpanded ? (
              <ChevronUp size={18} color={Colors.inkSecondary} />
            ) : (
              <ChevronDown size={18} color={Colors.inkSecondary} />
            )}
          </TouchableOpacity>
          {childExpanded ? (
            <View style={styles.accordionBody}>
              <Text style={Typography.caption}>
                Service: {booking.serviceType}
              </Text>
              <Text style={Typography.caption}>
                Age group: {booking.childAgeGroup || 'Infant / Toddler'}
              </Text>
              <Text style={Typography.caption}>
                Care notes: Follow parent care instructions and keep the family updated.
              </Text>
            </View>
          ) : null}
        </View>

        {/* F. Minimal Activity Timeline */}
        <View style={styles.accordionCard}>
          <View style={styles.accordionHeader}>
            <Text style={Typography.label}>ACTIVITY TIMELINE</Text>
            {timeline.length > 3 ? (
              <TouchableOpacity onPress={() => setShowAllActivity(v => !v)}>
                <Text style={[Typography.captionStrong, { color: Colors.forestDeep }]}>
                  {showAllActivity ? 'Show Less' : 'View All Activity'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={styles.timelineList}>
            {visibleTimeline.map(evt => (
              <View key={evt.id} style={styles.timelineItem}>
                <CheckCircle2 size={15} color={Colors.forestDeep} />
                <View style={{ flex: 1 }}>
                  <Text style={Typography.bodyStrong}>{evt.title}</Text>
                  <Text style={Typography.caption}>{evt.detail}</Text>
                </View>
                <Text style={Typography.caption}>{evt.timeLabel}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* G. Fixed-Bottom Session Actions */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, Spacing.md) },
        ]}>
        <View style={{ gap: Spacing.xs }}>
          <AtelierButton
            label="Complete Session & Check Out"
            onPress={handleCheckout}
            loading={busy}
            testID="active-session-checkout-btn"
          />
          <AtelierButton
            label={
              earlyCheckoutState
                ? `Early Checkout: ${earlyCheckoutState.stage1Status.replace(/_/g, ' ')}`
                : 'Request Early Checkout'
            }
            variant="secondary"
            onPress={() => setEarlyCheckoutModalOpen(true)}
            testID="request-early-checkout-btn"
          />
        </View>
      </View>

      <Modal
        visible={checkoutConfirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCheckoutConfirmOpen(false)}>
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIconBadge}>
              <CheckCircle2 size={28} color={Colors.forestDeep} />
            </View>
            <Text style={styles.confirmTitle}>Complete Session & Check Out?</Text>
            <Text style={[Typography.body, { textAlign: 'center', color: Colors.inkSecondary }]}>
              Live GPS location sharing and the session timer will stop immediately, and your completed work will be recorded.
            </Text>
            <View style={{ width: '100%', gap: Spacing.xs, marginTop: Spacing.xs }}>
              <AtelierButton
                label="Complete & Check Out"
                onPress={confirmCheckout}
                loading={busy}
                testID="confirm-checkout-btn"
              />
              <AtelierButton
                label="Keep Session Active"
                variant="secondary"
                onPress={() => setCheckoutConfirmOpen(false)}
              />
            </View>
          </View>
        </View>
      </Modal>

      <EarlyCheckoutModal
        visible={earlyCheckoutModalOpen}
        bookingId={booking.id}
        bookingReference={booking.bookingReference}
        customerFirstName={booking.customerFirstName}
        requestState={earlyCheckoutState}
        onUpdateRequestState={setEarlyCheckoutState}
        onNotifyParent={async msg => {
          try {
            await sendBookingMessage(booking.id, msg);
          } catch {
            // Offline/demo fallback
          }
        }}
        onCompleteOriginalCheckout={async () => {
          setLocationActive(false);
          const ok = await completeBookingWork(booking.id);
          if (ok) {
            onClose();
          }
        }}
        onClose={() => setEarlyCheckoutModalOpen(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.coolSilver,
    backgroundColor: Colors.surface,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softAqua,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 18,
    color: Colors.midnightNavy,
  },
  headerRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  headerCountdown: {
    ...Typography.captionStrong,
    fontVariant: ['tabular-nums'],
  },
  scrollContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  heroMapCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: Spacing.sm,
  },
  heroMapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroMapCanvas: {
    height: 190,
    borderRadius: Radii.lg,
    backgroundColor: Colors.softAqua,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: Spacing.md,
  },
  markerPulse: {
    width: 48,
    height: 48,
    borderRadius: Radii.pill,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  roomChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    backgroundColor: Colors.surface,
  },
  roomChipSelected: {
    backgroundColor: Colors.forestDeep,
    borderColor: Colors.forestDeep,
  },
  roomChipText: {
    ...Typography.caption,
    color: Colors.midnightNavy,
  },
  roomChipTextSelected: {
    color: Colors.inkInverse,
  },
  overviewStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  overviewCell: {
    flex: 1,
    gap: 2,
    paddingHorizontal: Spacing.xs,
  },
  overviewDivider: {
    width: 1,
    height: 36,
    backgroundColor: Colors.coolSilver,
  },
  accordionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  accordionBody: {
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.coolSilver,
    gap: 6,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: Colors.forestDeep,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    marginTop: 2,
  },
  callBtnText: {
    ...Typography.captionStrong,
    color: Colors.inkInverse,
  },
  timelineList: {
    gap: Spacing.xs,
    paddingTop: 4,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.coolSilver,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.55)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  confirmCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  confirmIconBadge: {
    width: 56,
    height: 56,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softAqua,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  confirmTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    color: Colors.midnightNavy,
    textAlign: 'center',
  },
});
