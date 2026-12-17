import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';
import {
  AtelierButton,
  BottomSheetModal,
  EmptyStateView,
  StatusBadge,
} from '../../components/ui';
import { MainTabRoute, usePartner } from '../../context/PartnerContext';
import { ManagedBooking, ManagedBookingStatus } from '../../types/domain';
import { formatPaiseToINR } from '../../utils/formatting';

interface MyBookingsScreenProps {
  onNavigateTab: (tab: MainTabRoute) => void;
}

const BOOKING_PAGE_SIZE = 10;

const BOOKING_TABS: { key: ManagedBookingStatus; label: string }[] = [
  { key: 'UPCOMING', label: 'Upcoming' },
  { key: 'ONGOING', label: 'Ongoing' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const formatDurationHMS = (totalSeconds: number) => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map(v => String(v).padStart(2, '0')).join(':');
};

const BookingSessionTimer: React.FC<{
  checkedInAtIso?: string;
  bookedHours?: number;
  partnerPayout?: number;
}> = ({ checkedInAtIso, bookedHours = 2, partnerPayout = 500 }) => {
  const [now, setNow] = useState(() => Date.now());
  const startMs = useMemo(() => {
    if (checkedInAtIso) {
      const parsed = Date.parse(checkedInAtIso);
      if (!Number.isNaN(parsed)) {
        return parsed;
      }
    }
    return Date.now();
  }, [checkedInAtIso]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const elapsedSeconds = Math.max(0, Math.floor((now - startMs) / 1000));
  const bookedSeconds = Math.round(bookedHours * 3600);
  const isOvertime = elapsedSeconds > bookedSeconds;
  const overtimeSeconds = Math.max(0, elapsedSeconds - bookedSeconds);
  const hourlyRate = bookedHours > 0 ? partnerPayout / bookedHours : 0;
  const extraAmount = isOvertime
    ? Math.max(1, Math.ceil((overtimeSeconds / 3600) * hourlyRate))
    : 0;

  return (
    <View
      style={[
        styles.timerBox,
        isOvertime ? styles.timerBoxOvertime : styles.timerBoxNormal,
      ]}>
      <View style={styles.timerRow}>
        <Text style={Typography.caption}>
          Working time (Booked {bookedHours} {bookedHours === 1 ? 'hr' : 'hrs'})
        </Text>
        <Text
          style={[
            styles.timerValue,
            { color: isOvertime ? Colors.dangerText : Colors.midnightNavy },
          ]}>
          {formatDurationHMS(elapsedSeconds)}
        </Text>
      </View>
      {isOvertime ? (
        <Text style={[Typography.captionStrong, { color: Colors.dangerText }]}>
          Overtime +{formatDurationHMS(overtimeSeconds)} · Extra payable: ₹{extraAmount}
        </Text>
      ) : null}
    </View>
  );
};

export const MyBookingsScreen: React.FC<MyBookingsScreenProps> = ({
  onNavigateTab,
}) => {
  const insets = useSafeAreaInsets();
  const {
    profile,
    isEligibleForEnquiries,
    managedBookings,
    enquiries,
    isLoadingWorkspace,
    refreshWorkspace,
    startBookingWork,
    completeBookingWork,
    sendBookingMessage,
    submitIncident,
    openActiveSession,
    pendingCheckInOtpBookingId,
    setPendingCheckInOtpBookingId,
  } = usePartner();

  const [segment, setSegment] = useState<ManagedBookingStatus>('UPCOMING');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [checkInOtpModalOpen, setCheckInOtpModalOpen] = useState(false);
  const [checkInOtpInput, setCheckInOtpInput] = useState('');
  const [checkInOtpError, setCheckInOtpError] = useState<string | null>(null);
  const [checkInSuccessVisible, setCheckInSuccessVisible] = useState(false);

  useEffect(() => {
    if (!pendingCheckInOtpBookingId) {
      return;
    }
    const target =
      managedBookings.find(
        b => b.id === pendingCheckInOtpBookingId || b.enquiryId === pendingCheckInOtpBookingId,
      ) || managedBookings.find(b => b.status === 'UPCOMING');
    if (target) {
      setSelectedId(target.id);
      setCheckInOtpInput('');
      setCheckInOtpError(null);
      setCheckInOtpModalOpen(true);
      setPendingCheckInOtpBookingId(null);
    }
  }, [pendingCheckInOtpBookingId, managedBookings, setPendingCheckInOtpBookingId]);
  const [busy, setBusy] = useState(false);
  const [issueSheetOpen, setIssueSheetOpen] = useState(false);
  const [issueDesc, setIssueDesc] = useState('');
  const [preparationChecks, setPreparationChecks] = useState<
    Record<string, boolean>
  >({});

  const newRequestCount = useMemo(
    () =>
      profile?.isOnline && isEligibleForEnquiries
        ? enquiries.filter(e => e.status === 'NEW').length
        : 0,
    [enquiries, profile?.isOnline, isEligibleForEnquiries],
  );

  useEffect(() => {
    setPage(1);
  }, [segment, searchQuery]);

  const filteredBookings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return managedBookings.filter(b => {
      if (b.status !== segment) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        b.bookingReference.toLowerCase().includes(query) ||
        b.customerFirstName.toLowerCase().includes(query) ||
        b.serviceType.toLowerCase().includes(query) ||
        b.serviceArea.toLowerCase().includes(query)
      );
    });
  }, [managedBookings, segment, searchQuery]);

  const visibleBookings = useMemo(
    () => filteredBookings.slice(0, page * BOOKING_PAGE_SIZE),
    [filteredBookings, page],
  );
  const hasMoreBookings = visibleBookings.length < filteredBookings.length;

  const loadMoreBookings = useCallback(() => {
    if (hasMoreBookings) {
      setPage(prev => prev + 1);
    }
  }, [hasMoreBookings]);

  const selectedBooking: ManagedBooking | null = useMemo(
    () => managedBookings.find(b => b.id === selectedId) || null,
    [managedBookings, selectedId],
  );

  const renderStatusBadge = (status: ManagedBookingStatus) => {
    switch (status) {
      case 'UPCOMING':
        return <StatusBadge compact tone="active" icon="clock" label="Upcoming" />;
      case 'ONGOING':
        return <StatusBadge compact tone="gold" icon="clock" label="Ongoing" />;
      case 'COMPLETED':
        return (
          <StatusBadge compact tone="verified" icon="check" label="Completed" />
        );
      case 'CANCELLED':
        return (
          <StatusBadge compact tone="danger" icon="alert" label="Cancelled" />
        );
    }
  };

  const handleStartWork = async () => {
    if (!selectedBooking) {
      return;
    }
    const trimmedOtp = checkInOtpInput.trim();
    if (trimmedOtp.length < 4) {
      setCheckInOtpError('Please enter the 4-digit OTP given by the parent.');
      return;
    }
    setCheckInOtpError(null);
    setBusy(true);
    try {
      const checkedInId = selectedBooking.id;
      const ok = await startBookingWork(checkedInId);
      if (ok) {
        setCheckInOtpModalOpen(false);
        setCheckInOtpInput('');
        setCheckInSuccessVisible(true);
        setTimeout(() => {
          setCheckInSuccessVisible(false);
          setSelectedId(null);
          openActiveSession(checkedInId);
        }, 1500);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteWork = async () => {
    if (!selectedBooking) {
      return;
    }
    setBusy(true);
    try {
      const ok = await completeBookingWork(
        selectedBooking.id,
        selectedBooking.attendance.completionOtpRequired
          ? otpInput
          : undefined,
      );
      if (ok) {
        setOtpInput('');
        setSegment('COMPLETED');
      }
    } finally {
      setBusy(false);
    }
  };

  const detailScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const handleSendMessage = async () => {
    if (!selectedBooking || !messageInput.trim()) {
      return;
    }
    const text = messageInput;
    setMessageInput('');
    await sendBookingMessage(selectedBooking.id, text);
  };

  const handleReportIssue = async () => {
    if (!selectedBooking || !issueDesc.trim() || busy) {
      return;
    }
    setBusy(true);
    try {
      await submitIncident({
        category: 'Safety',
        title: `Booking Issue · ${selectedBooking.bookingReference}`,
        description: issueDesc.trim(),
      });
      setIssueDesc('');
      setIssueSheetOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={Typography.screenTitle}>My Bookings</Text>
          <Text style={Typography.caption}>
            Manage upcoming, ongoing, and completed care work
          </Text>
        </View>
        {newRequestCount > 0 ? (
          <TouchableOpacity
            style={styles.newReqPill}
            onPress={() => onNavigateTab('Requests')}
            accessibilityRole="button"
            testID="bookings-goto-requests-btn">
            <Text style={styles.newReqPillText} numberOfLines={1}>
              {newRequestCount} Request{newRequestCount > 1 ? 's' : ''}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Responsive 4-tab bar that fits any mobile screen width without clipping */}
      <View style={styles.segmentWrap}>
        {BOOKING_TABS.map(tab => {
          const active = segment === tab.key;
          const count = managedBookings.filter(b => b.status === tab.key).length;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.segmentTab, active && styles.segmentTabActive]}
              onPress={() => setSegment(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              testID={`bookings-tab-${tab.key.toLowerCase()}`}>
              <Text
                style={[
                  styles.segmentText,
                  active && styles.segmentTextActive,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}>
                {tab.label} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.searchBarWrap}>
        <Search size={16} color={Colors.inkMuted} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search booking ID, family name, or area..."
          placeholderTextColor={Colors.inkSubtle}
          returnKeyType="search"
          testID="bookings-search-input"
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Clear search">
            <X size={16} color={Colors.inkMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={visibleBookings}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        onEndReached={loadMoreBookings}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingWorkspace}
            onRefresh={refreshWorkspace}
            tintColor={Colors.forestDeep}
          />
        }
        ItemSeparatorComponent={() => <View style={{ height: Spacing.md }} />}
        ListEmptyComponent={
          <EmptyStateView
            illustration={<Calendar size={38} color={Colors.sage} />}
            title={
              searchQuery.trim()
                ? 'No matching bookings'
                : segment === 'COMPLETED'
                  ? 'No completed bookings yet'
                  : `No ${segment.toLowerCase()} bookings`
            }
            description={
              searchQuery.trim()
                ? 'Try clearing or refining your search filter.'
                : segment === 'UPCOMING'
                  ? 'Accept a customer request from Home or Requests to see your confirmed bookings here.'
                  : segment === 'COMPLETED'
                    ? 'When you finish a care session, your summary, earnings, and family review appear here.'
                    : 'Bookings in this stage will appear here automatically.'
            }
            actionLabel={
              searchQuery.trim()
                ? 'Clear Search'
                : segment === 'UPCOMING'
                  ? 'View Requests'
                  : undefined
            }
            onAction={
              searchQuery.trim()
                ? () => setSearchQuery('')
                : segment === 'UPCOMING'
                  ? () => onNavigateTab('Requests')
                  : undefined
            }
          />
        }
        ListFooterComponent={
          filteredBookings.length > 0 ? (
            <View style={styles.paginationFooter}>
              <Text style={styles.paginationLabel}>
                Showing {visibleBookings.length} of {filteredBookings.length} bookings
              </Text>
              {hasMoreBookings ? (
                <TouchableOpacity
                  onPress={loadMoreBookings}
                  style={styles.loadMorePill}
                  accessibilityRole="button">
                  <Text style={styles.loadMoreText}>Load more</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : undefined
        }
        renderItem={({ item: booking }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => setSelectedId(booking.id)}
            activeOpacity={0.85}
            accessibilityRole="button"
            testID={`booking-card-${booking.bookingReference}`}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={Typography.label}>
                  {booking.bookingReference} · {booking.customerFirstName}
                </Text>
                <Text style={Typography.cardTitle}>{booking.serviceType}</Text>
              </View>
              {renderStatusBadge(booking.status)}
            </View>

            <View style={styles.metaRow}>
              <Clock size={14} color={Colors.inkMuted} />
              <Text style={[Typography.caption, { flex: 1 }]}>
                {booking.dateLabel} · {booking.timeLabel} ({booking.durationLabel})
              </Text>
            </View>
            <View style={styles.metaRow}>
              <MapPin size={14} color={Colors.inkMuted} />
              <Text style={[Typography.caption, { flex: 1 }]}>
                {booking.serviceArea}
              </Text>
            </View>

            {booking.status === 'COMPLETED' &&
            typeof booking.finalEarningsPaise === 'number' ? (
              <View style={styles.completedStrip}>
                <Text style={Typography.captionStrong}>
                  Your earnings: {formatPaiseToINR(booking.finalEarningsPaise)}
                </Text>
                {booking.review ? (
                  <View style={styles.ratingInline}>
                    <Star
                      size={13}
                      color={Colors.champagneGold}
                      fill={Colors.champagneGold}
                    />
                    <Text style={Typography.captionStrong}>
                      {booking.review.rating}.0
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </TouchableOpacity>
        )}
      />

      {/* BOOKING DETAIL MODAL */}
      <Modal
        visible={Boolean(selectedBooking)}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedId(null)}>
        <SafeAreaView style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => setSelectedId(null)}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel="Close booking details">
              <ArrowLeft size={20} color={Colors.forestDeep} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {selectedBooking?.bookingReference || 'Booking Details'}
            </Text>
            <View style={styles.backBtnSpacer} />
          </View>

          {selectedBooking ? (
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              keyboardVerticalOffset={Platform.OS === 'ios' ? 56 : 24}>
              <ScrollView
                ref={detailScrollRef}
                contentContainerStyle={styles.modalScroll}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                showsVerticalScrollIndicator={false}>
              <View style={styles.detailHero}>
                <View style={styles.cardTop}>
                  <Text style={[Typography.sectionTitle, { flex: 1 }]}>
                    {selectedBooking.serviceType}
                  </Text>
                  {renderStatusBadge(selectedBooking.status)}
                </View>
                <Text style={Typography.caption}>
                  Family: {selectedBooking.customerFirstName} ·{' '}
                  {selectedBooking.childAgeGroup}
                </Text>
              </View>

              <View style={styles.detailCard}>
                <View style={styles.metaRow}>
                  <Clock size={15} color={Colors.forestDeep} />
                  <Text style={Typography.bodyStrong}>
                    {selectedBooking.dateLabel} · {selectedBooking.timeLabel} (
                    {selectedBooking.durationLabel})
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <MapPin size={15} color={Colors.forestDeep} />
                  <Text style={[Typography.body, { flex: 1 }]}>
                    {selectedBooking.exactAddress || selectedBooking.serviceArea}
                  </Text>
                </View>
                {selectedBooking.customerInstructions ? (
                  <Text style={Typography.caption}>
                    Instructions: {selectedBooking.customerInstructions}
                  </Text>
                ) : null}
              </View>

              {/* WORK TIMELINE */}
              <View style={styles.detailCard}>
                <Text style={Typography.label}>BOOKING LIFECYCLE</Text>
                {[
                  ['confirmed', 'Booking confirmed', `${selectedBooking.dateLabel} · ${selectedBooking.timeLabel}`],
                  ['preparation', 'Preparation', 'Review instructions and prepare for the visit'],
                  ['arrival', 'Arrival & check-in', selectedBooking.attendance.checkedInAtIso ? 'Attendance confirmed' : 'Arrive and request the parent OTP'],
                  ['started', 'Work started', selectedBooking.attendance.startedAtIso ? 'Session started' : 'Start work after check-in'],
                  ['completed', 'Work completed', selectedBooking.attendance.completedAtIso ? 'Session completed' : 'Complete after the booked session'],
                  ['credited', 'Earnings credited', selectedBooking.status === 'COMPLETED' ? 'Added to My Money' : 'After family payment confirmation'],
                ].map(([id, title, subtitle], index, stages) => {
                  let state: 'done' | 'active' | 'pending' = 'pending';
                  if (selectedBooking.status === 'CANCELLED') {
                    state = id === 'confirmed' ? 'done' : 'pending';
                  } else if (selectedBooking.status === 'COMPLETED') {
                    state = 'done';
                  } else if (selectedBooking.status === 'ONGOING') {
                    if (index <= 3) state = 'done';
                    else if (index === 4) state = 'active';
                  } else if (selectedBooking.status === 'UPCOMING') {
                    if (index === 0) state = 'done';
                    else if (index === 1) state = 'active';
                  }
                  return (
                    <View key={id} style={styles.lifecycleRow}>
                      <View
                        style={[
                          styles.lifecycleNode,
                          state === 'done' && styles.lifecycleNodeDone,
                          state === 'active' && styles.lifecycleNodeActive,
                        ]}>
                        {state === 'done' ? (
                          <CheckCircle2 size={13} color={Colors.inkInverse} />
                        ) : state === 'active' ? (
                          <Clock size={13} color={Colors.forestDeep} />
                        ) : (
                          <View style={styles.lifecycleNodeInner} />
                        )}
                      </View>
                      {index < stages.length - 1 ? (
                        <View style={styles.lifecycleConnector} />
                      ) : null}
                      <View style={styles.lifecycleCopy}>
                        <Text style={Typography.bodyStrong}>{title}</Text>
                        <Text style={Typography.caption}>{subtitle}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              {selectedBooking.status === 'UPCOMING' ? (
                <View style={styles.detailCard}>
                  <Text style={Typography.label}>VISIT PREPARATION</Text>
                  {[
                    ['instructions', 'Review family instructions'],
                    ['schedule', 'Confirm schedule'],
                    ['requirements', 'Review care requirements'],
                    ['location', 'Check travel and location'],
                    ['prepare', 'Prepare for the visit'],
                  ].map(([key, label]) => {
                    const checked = Boolean(preparationChecks[`${selectedBooking.id}-${key}`]);
                    return (
                      <TouchableOpacity
                        key={key}
                        style={styles.checklistRow}
                        onPress={() =>
                          setPreparationChecks(prev => ({
                            ...prev,
                            [`${selectedBooking.id}-${key}`]: !checked,
                          }))
                        }
                        activeOpacity={0.8}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}>
                        <View
                          style={[
                            styles.checklistBox,
                            checked && styles.checklistBoxChecked,
                          ]}>
                          {checked ? (
                            <CheckCircle2 size={15} color={Colors.inkInverse} />
                          ) : null}
                        </View>
                        <Text style={[Typography.body, { flex: 1 }]}>{label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  <Text style={Typography.caption}>
                    Local preparation checklist · Saved only for this preview session
                  </Text>
                </View>
              ) : null}

              {/* UPCOMING / ONGOING: ATTENDANCE & COMMUNICATION */}
              {(selectedBooking.status === 'UPCOMING' ||
                selectedBooking.status === 'ONGOING') && (
                <>
                  {/* Contact / Call when authorised */}
                  {selectedBooking.callAuthorized &&
                  selectedBooking.customerPhoneMasked ? (
                    <View style={styles.detailCard}>
                      <Text style={Typography.label}>CUSTOMER CONTACT</Text>
                      <View style={styles.contactRow}>
                        <Text style={Typography.bodyStrong}>
                          {selectedBooking.customerFirstName} ·{' '}
                          {selectedBooking.customerPhoneMasked}
                        </Text>
                        <TouchableOpacity
                          style={styles.callBtn}
                          onPress={() =>
                            Linking.openURL('tel:+919845000000').catch(() => {})
                          }
                          accessibilityRole="button">
                          <Phone size={15} color={Colors.inkInverse} />
                          <Text style={styles.callBtnText}>Call</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}

                  {/* Booking Chat */}
                  <View style={styles.detailCard}>
                    <View style={styles.metaRow}>
                      <MessageCircle size={15} color={Colors.forestDeep} />
                      <Text style={Typography.label}>BOOKING MESSAGES</Text>
                    </View>
                    {selectedBooking.messages.map(msg => (
                      <View
                        key={msg.id}
                        style={[
                          styles.msgBubble,
                          msg.sender === 'NANNY' && styles.msgBubbleNanny,
                          msg.sender === 'SYSTEM' && styles.msgBubbleSystem,
                        ]}>
                        <Text style={Typography.body}>{msg.text}</Text>
                        <Text style={Typography.caption}>
                          {msg.timestampLabel}
                        </Text>
                      </View>
                    ))}
                    <View style={styles.msgInputRow}>
                      <TextInput
                        style={styles.msgInput}
                        value={messageInput}
                        onFocus={() => {
                          setTimeout(() => {
                            detailScrollRef.current?.scrollToEnd({ animated: true });
                          }, 140);
                        }}
                        onChangeText={setMessageInput}
                        placeholder="Send a short update to the family..."
                        placeholderTextColor={Colors.inkSubtle}
                        testID="booking-chat-input"
                      />
                      <TouchableOpacity
                        style={styles.sendBtn}
                        onPress={handleSendMessage}
                        accessibilityRole="button"
                        testID="booking-chat-send-btn">
                        <Send size={16} color={Colors.inkInverse} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Attendance Actions */}
                  {selectedBooking.status === 'UPCOMING' ? (
                    <AtelierButton
                      label="Start Work & Check In"
                      onPress={() => {
                        setCheckInOtpInput('');
                        setCheckInOtpError(null);
                        setCheckInOtpModalOpen(true);
                      }}
                      loading={busy}
                      testID="start-work-btn"
                    />
                  ) : (
                    <View style={styles.stack}>
                      <BookingSessionTimer
                        checkedInAtIso={selectedBooking.attendance?.checkedInAtIso}
                        bookedHours={2}
                        partnerPayout={500}
                      />
                      <View style={styles.attendanceBanner}>
                        <CheckCircle2 size={18} color={Colors.verifiedText} />
                        <Text style={[Typography.captionStrong, { flex: 1 }]}>
                          Attendance confirmed · Work is currently ongoing
                        </Text>
                      </View>

                      {selectedBooking.attendance.completionOtpRequired ? (
                        <TextInput
                          style={styles.otpInput}
                          value={otpInput}
                          onChangeText={setOtpInput}
                          keyboardType="number-pad"
                          placeholder="Enter 4-digit family completion code"
                          placeholderTextColor={Colors.inkSubtle}
                        />
                      ) : null}

                      <AtelierButton
                        label="Mark Work Completed"
                        onPress={handleCompleteWork}
                        loading={busy}
                        testID="complete-work-btn"
                      />

                      <TouchableOpacity
                        style={styles.issueBtn}
                        onPress={() => setIssueSheetOpen(true)}
                        accessibilityRole="button">
                        <AlertTriangle size={15} color={Colors.dangerText} />
                        <Text style={styles.issueBtnText}>
                          Report an attendance or safety issue
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              )}

              {/* COMPLETED: EARNINGS, COMMISSION & REVIEW */}
              {selectedBooking.status === 'COMPLETED' && (
                <View style={styles.stack}>
                  <View style={styles.detailCard}>
                    <Text style={Typography.label}>EARNINGS SUMMARY</Text>
                    <View style={styles.breakRow}>
                      <Text style={Typography.body}>Your final earnings</Text>
                      <Text style={styles.earningsHero}>
                        {formatPaiseToINR(
                          selectedBooking.finalEarningsPaise ?? 0,
                        )}
                      </Text>
                    </View>
                    {typeof selectedBooking.commissionAmountPaise ===
                    'number' ? (
                      <View style={styles.breakRow}>
                        <Text style={Typography.caption}>
                          Appuge service fee (
                          {selectedBooking.commissionPercent ?? 0}%)
                        </Text>
                        <Text style={Typography.captionStrong}>
                          -
                          {formatPaiseToINR(
                            selectedBooking.commissionAmountPaise,
                          )}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.breakRow}>
                      <Text style={Typography.caption}>Wallet status</Text>
                      <StatusBadge
                        compact
                        tone={
                          selectedBooking.walletCreditStatus === 'AVAILABLE'
                            ? 'verified'
                            : 'gold'
                        }
                        icon={
                          selectedBooking.walletCreditStatus === 'AVAILABLE'
                            ? 'check'
                            : 'clock'
                        }
                        label={
                          selectedBooking.walletCreditStatus === 'AVAILABLE'
                            ? 'Ready to withdraw'
                            : 'Waiting for payment'
                        }
                      />
                    </View>
                  </View>

                  {selectedBooking.review ? (
                    <View style={styles.detailCard}>
                      <Text style={Typography.label}>FAMILY REVIEW</Text>
                      <View style={styles.ratingInline}>
                        <Star
                          size={16}
                          color={Colors.champagneGold}
                          fill={Colors.champagneGold}
                        />
                        <Text style={Typography.bodyStrong}>
                          {selectedBooking.review.rating}.0 ·{' '}
                          {selectedBooking.review.customerFirstName}
                        </Text>
                      </View>
                      <Text style={Typography.body}>
                        "{selectedBooking.review.comment}"
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}

              {/* CANCELLED */}
              {selectedBooking.status === 'CANCELLED' && (
                <View style={styles.detailCard}>
                  <Text style={Typography.label}>CANCELLATION DETAILS</Text>
                  <Text style={Typography.bodyStrong}>
                    {selectedBooking.cancellationReason ||
                      'Cancelled before booking start.'}
                  </Text>
                  {selectedBooking.cancellationDateLabel ? (
                    <Text style={Typography.caption}>
                      Cancelled on {selectedBooking.cancellationDateLabel}
                    </Text>
                  ) : null}
                  {selectedBooking.refundOrPaymentNote ? (
                    <View style={styles.attendanceBanner}>
                      <ShieldCheck size={16} color={Colors.verifiedText} />
                      <Text style={[Typography.caption, { flex: 1 }]}>
                        {selectedBooking.refundOrPaymentNote}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
              </ScrollView>
            </KeyboardAvoidingView>
          ) : null}

          <BottomSheetModal
            visible={issueSheetOpen}
            onClose={() => setIssueSheetOpen(false)}
            title="Report Issue">
            <View style={{ gap: Spacing.md }}>
              <Text style={Typography.caption}>
                Describe what happened. Appuge Trust & Safety will review immediately.
              </Text>
              <TextInput
                style={styles.issueInput}
                value={issueDesc}
                onChangeText={setIssueDesc}
                multiline
                placeholder="Write a short note..."
                placeholderTextColor={Colors.inkSubtle}
              />
              <AtelierButton
                label="Submit to Appuge Support"
                onPress={handleReportIssue}
              />
            </View>
          </BottomSheetModal>

          <Modal
            visible={checkInOtpModalOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setCheckInOtpModalOpen(false)}>
            <KeyboardAvoidingView
              style={styles.otpBackdrop}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <View style={styles.otpDialogCard}>
                <View style={styles.otpDialogHeader}>
                  <Text style={Typography.sectionTitle}>Parent Check-In OTP</Text>
                  <TouchableOpacity onPress={() => setCheckInOtpModalOpen(false)}>
                    <Text style={[Typography.captionStrong, { color: Colors.inkSecondary }]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.otpModalBody}>
                  <View style={styles.otpInfoBanner}>
                    <ShieldCheck size={18} color={Colors.forestDeep} />
                    <Text style={[Typography.caption, { flex: 1 }]}>
                      Ask the parent for the 4-digit check-in code to verify your arrival and start work.
                    </Text>
                  </View>

                  <TextInput
                    style={styles.otpPinInput}
                    value={checkInOtpInput}
                    onChangeText={val => {
                      const digitsOnly = val.replace(/[^0-9]/g, '');
                      setCheckInOtpInput(digitsOnly);
                      if (checkInOtpError) {
                        setCheckInOtpError(null);
                      }
                    }}
                    keyboardType="number-pad"
                    maxLength={4}
                    autoFocus
                    placeholder="• • • •"
                    placeholderTextColor={Colors.inkSubtle}
                    testID="checkin-otp-input"
                  />

                  {checkInOtpError ? (
                    <Text style={[Typography.captionStrong, { color: Colors.dangerText, textAlign: 'center' }]}>
                      {checkInOtpError}
                    </Text>
                  ) : null}

                  <AtelierButton
                    label="Verify OTP & Start Work"
                    onPress={handleStartWork}
                    loading={busy}
                    testID="verify-checkin-otp-btn"
                  />
                </View>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        </SafeAreaView>
      </Modal>

      <Modal visible={checkInSuccessVisible} animationType="fade">
        <View style={styles.checkInFlashScreen}>
          <View style={styles.checkInFlashBadge}>
            <CheckCircle2 size={54} color={Colors.inkInverse} />
          </View>
          <Text style={styles.checkInFlashTitle}>You're Checked In!</Text>
          <Text style={styles.checkInFlashSubtitle}>
            Session started · Redirecting to Active Session...
          </Text>
        </View>
      </Modal>
    </View>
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
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  newReqPill: {
    flexShrink: 0,
    backgroundColor: Colors.forestSoft,
    borderRadius: Radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  newReqPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkInverse,
  },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.sm + 2,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.pill,
    padding: 3,
    gap: 2,
  },
  segmentTab: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: 6,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentTabActive: {
    backgroundColor: Colors.surface,
    ...Shadows.soft,
  },
  segmentText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11.5,
    color: Colors.inkSecondary,
    textAlign: 'center',
  },
  segmentTextActive: {
    fontWeight: '700',
    color: Colors.forestSoft,
  },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xxxl,
  },
  stack: {
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: 8,
    ...Shadows.soft,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  completedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    marginTop: 4,
  },
  ratingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  backBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnSpacer: {
    width: MIN_TOUCH_TARGET,
  },
  modalTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: Colors.forestDeep,
  },
  modalScroll: {
    padding: Spacing.base,
    gap: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  detailHero: {
    gap: 4,
  },
  detailCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    ...Shadows.soft,
  },
  lifecycleRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
  },
  lifecycleNode: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.ivoryWarm,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lifecycleNodeDone: {
    backgroundColor: Colors.forest,
    borderColor: Colors.forest,
  },
  lifecycleNodeActive: {
    backgroundColor: Colors.sagePale,
    borderColor: Colors.forestDeep,
  },
  lifecycleNodeInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.inkMuted,
  },
  lifecycleConnector: {
    position: 'absolute',
    left: 13,
    top: 40,
    bottom: -24,
    width: 1,
    backgroundColor: Colors.border,
  },
  lifecycleCopy: {
    flex: 1,
    gap: 2,
    marginLeft: Spacing.sm,
  },
  checklistRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  checklistBox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistBoxChecked: {
    backgroundColor: Colors.forest,
    borderColor: Colors.forest,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.forestSoft,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  callBtnText: {
    ...Typography.captionStrong,
    color: Colors.inkInverse,
  },
  msgBubble: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.sm + 2,
    gap: 2,
  },
  msgBubbleNanny: {
    backgroundColor: Colors.sagePale,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  msgBubbleSystem: {
    backgroundColor: Colors.goldPale,
  },
  msgInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  msgInput: {
    flex: 1,
    minHeight: 44,
    backgroundColor: Colors.ivory,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: Spacing.md,
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: Colors.inkPrimary,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.forestSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attendanceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.verifiedBg,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  timerBox: {
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    gap: 4,
  },
  timerBoxNormal: {
    backgroundColor: Colors.softAqua,
    borderColor: Colors.coolSilver,
  },
  timerBoxOvertime: {
    backgroundColor: Colors.dangerBg,
    borderColor: Colors.dangerText,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerValue: {
    ...Typography.captionStrong,
    fontVariant: ['tabular-nums'],
  },
  otpBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.55)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  otpDialogCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  otpDialogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkInFlashScreen: {
    flex: 1,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  checkInFlashBadge: {
    width: 92,
    height: 92,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInFlashTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 28,
    color: Colors.inkInverse,
    textAlign: 'center',
  },
  checkInFlashSubtitle: {
    ...Typography.body,
    color: Colors.inkInverse,
    opacity: 0.9,
    textAlign: 'center',
  },
  otpModalBody: {
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  otpInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.softAqua,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
  },
  otpPinInput: {
    backgroundColor: Colors.softAqua,
    borderWidth: 1.5,
    borderColor: Colors.forestDeep,
    borderRadius: Radii.xl,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 14,
    textAlign: 'center',
    color: Colors.midnightNavy,
  },
  otpInput: {
    minHeight: 48,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: Spacing.md,
    fontFamily: FontFamilies.sans,
    fontSize: 15,
    color: Colors.inkPrimary,
  },
  issueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  issueBtnText: {
    ...Typography.captionStrong,
    color: Colors.dangerText,
  },
  breakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  earningsHero: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    color: Colors.forestSoft,
  },
  issueInput: {
    minHeight: 88,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    textAlignVertical: 'top',
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: Colors.inkPrimary,
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    minHeight: 42,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamilies.sans,
    fontSize: 13.5,
    color: Colors.inkPrimary,
    paddingVertical: 6,
  },
  paginationFooter: {
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
  },
  paginationLabel: {
    ...Typography.caption,
    color: Colors.inkMuted,
  },
  loadMorePill: {
    backgroundColor: Colors.ivoryWarm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  loadMoreText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
});
