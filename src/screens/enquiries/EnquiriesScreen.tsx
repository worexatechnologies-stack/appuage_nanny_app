import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Baby,
  BadgeCheck,
  ChevronRight,
  Clock,
  FlaskConical,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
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
  ConnectivityBanner,
  EmptyStateView,
  HairlineDivider,
  StatusBadge,
} from '../../components/ui';
import { FamilySanctuaryIllustration } from '../../components/illustrations/CareIllustrations';
import { MainTabRoute, usePartner } from '../../context/PartnerContext';
import { CustomerEnquiry, EnquiryStatus } from '../../types/domain';
import {
  formatApproximateZone,
  formatPaiseToINR,
  getRemainingTimeLabel,
} from '../../utils/formatting';
import { EnquiryDetailModal } from '../../components/enquiries/EnquiryDetailModal';
import { getRequestMatchSummary } from '../../data/frontendPreviewData';

interface EnquiriesScreenProps {
  onNavigateTab: (tab: MainTabRoute) => void;
}

const PAGE_SIZE = 10;

const SEGMENTS: { key: EnquiryStatus; label: string }[] = [
  { key: 'NEW', label: 'New' },
  { key: 'INTERESTED', label: 'Interested' },
  { key: 'RESPONDED', label: 'Responded' },
  { key: 'CLOSED', label: 'Closed' },
];

export const EnquiriesScreen: React.FC<EnquiriesScreenProps> = () => {
  const insets = useSafeAreaInsets();
  const {
    session,
    profile,
    isEligibleForEnquiries,
    isUpdatingAvailability,
    toggleOnlineStatus,
    enquiries,
    inFlightEnquiryIds,
    connectionState,
    isLoadingWorkspace,
    selectedEnquiryIdFromNav,
    setSelectedEnquiryIdFromNav,
    refreshWorkspace,
    expressEnquiryInterest,
    acceptBookingRequest,
    rejectBookingRequest,
    openSubscriptionModal,
    openAvailabilityModal,
    respondToEnquiry,
    declineEnquiry,
    openVerificationCentre,
    openProfileWizard,
    simulateDemoIncomingEnquiry,
  } = usePartner();

  const [segment, setSegment] = useState<EnquiryStatus>('NEW');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [detailEnquiry, setDetailEnquiry] = useState<CustomerEnquiry | null>(
    null,
  );
  const isOnline = Boolean(profile?.isOnline && isEligibleForEnquiries);

  // Open deep-linked enquiry notification directly
  useEffect(() => {
    if (!selectedEnquiryIdFromNav) {
      return;
    }
    const found = enquiries.find(e => e.id === selectedEnquiryIdFromNav);
    if (found && (found.status !== 'NEW' || isOnline)) {
      setSegment(found.status);
      setDetailEnquiry(found);
    }
    setSelectedEnquiryIdFromNav(null);
  }, [
    selectedEnquiryIdFromNav,
    enquiries,
    isOnline,
    setSelectedEnquiryIdFromNav,
  ]);

  useEffect(() => {
    if (!isOnline && detailEnquiry?.status === 'NEW') {
      setDetailEnquiry(null);
    }
  }, [detailEnquiry, isOnline]);

  const counts = useMemo(
    () => ({
      NEW: isOnline ? enquiries.filter(e => e.status === 'NEW').length : 0,
      INTERESTED: enquiries.filter(e => e.status === 'INTERESTED').length,
      RESPONDED: enquiries.filter(e => e.status === 'RESPONDED').length,
      CLOSED: enquiries.filter(e => e.status === 'CLOSED').length,
    }),
    [enquiries, isOnline],
  );

  useEffect(() => {
    setPage(1);
  }, [segment, searchQuery]);

  const filteredList = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return enquiries.filter(e => {
      if (e.status !== segment || (segment === 'NEW' && !isOnline)) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        e.careCategory.toLowerCase().includes(query) ||
        e.childAgeGroup.toLowerCase().includes(query) ||
        e.approximateLocality.toLowerCase().includes(query) ||
        e.shortSummary.toLowerCase().includes(query) ||
        e.requirementTags.some(tag => tag.toLowerCase().includes(query))
      );
    });
  }, [enquiries, segment, isOnline, searchQuery]);

  const visibleList = useMemo(
    () => filteredList.slice(0, page * PAGE_SIZE),
    [filteredList, page],
  );
  const hasMoreEnquiries = visibleList.length < filteredList.length;

  const loadMoreEnquiries = useCallback(() => {
    if (hasMoreEnquiries) {
      setPage(prev => prev + 1);
    }
  }, [hasMoreEnquiries]);

  const renderEligibilityGate = () => {
    if (!profile?.profileSubmitted) {
      return (
        <EmptyStateView
          illustration={<FamilySanctuaryIllustration size={146} />}
          title="Complete your profile first"
          description="Submit your 7-step caregiver profile so Appuge Trust & Safety can verify you for enquiries."
          actionLabel="Continue Profile"
          onAction={openProfileWizard}
        />
      );
    }
    if (profile.verification.overallState !== 'APPROVED') {
      return (
        <EmptyStateView
          illustration={<ShieldCheck size={48} color={Colors.sageDeep} />}
          title="Verification needed for enquiries"
          description="Only approved Nanny Partners can browse and respond to verified Bengaluru family enquiries."
          actionLabel="Open Verification"
          onAction={openVerificationCentre}
        />
      );
    }
    return (
      <EmptyStateView
        illustration={<BadgeCheck size={48} color={Colors.forestDeep} />}
        title="Activate Partner Membership"
        description="Your profile is verified. Subscribe for ₹29/month to unlock customer enquiries in your zone."
        actionLabel="View Membership"
        onAction={openSubscriptionModal}
      />
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={Typography.screenTitle}>Requests</Text>
        {session?.mode === 'DEMO' && isEligibleForEnquiries && isOnline ? (
          <TouchableOpacity
            onPress={simulateDemoIncomingEnquiry}
            style={styles.simPill}
            accessibilityRole="button"
            accessibilityLabel="Simulate new family enquiry">
            <FlaskConical size={13} color={Colors.goldDeep} />
            <Text style={styles.simText}>+ Demo</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Segmented Filter Tabs */}
      {isEligibleForEnquiries ? (
        <>
          <View style={styles.segmentWrap}>
            {SEGMENTS.map(seg => {
              const active = segment === seg.key;
              const c = counts[seg.key];
              return (
                <TouchableOpacity
                  key={seg.key}
                  style={[styles.segmentTab, active && styles.segmentTabActive]}
                  onPress={() => setSegment(seg.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}>
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}>
                    {seg.label}
                    {c > 0 ? ` (${c})` : ''}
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
              placeholder="Search area, care type, or skill..."
              placeholderTextColor={Colors.inkSubtle}
              returnKeyType="search"
              testID="enquiries-search-input"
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
        </>
      ) : null}

      <FlatList
        data={
          isEligibleForEnquiries && (isOnline || segment !== 'NEW')
            ? visibleList
            : []
        }
        keyExtractor={item => item.id}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        onEndReached={loadMoreEnquiries}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingWorkspace}
            onRefresh={refreshWorkspace}
            tintColor={Colors.forestDeep}
          />
        }
        ListHeaderComponent={
          <ConnectivityBanner
            connectionState={connectionState}
            onRetry={refreshWorkspace}
          />
        }
        ListEmptyComponent={
          !isEligibleForEnquiries ? (
            renderEligibilityGate()
          ) : !isOnline && segment === 'NEW' ? (
            <EmptyStateView
              illustration={<FamilySanctuaryIllustration size={142} />}
              title="You're Offline"
              description="New booking requests are hidden while you're offline. Go online when you're ready to receive requests."
              actionLabel={isUpdatingAvailability ? 'UPDATING…' : 'GO ONLINE'}
              onAction={
                isUpdatingAvailability
                  ? undefined
                  : () => toggleOnlineStatus(true)
              }
            />
          ) : (
            <EmptyStateView
              illustration={<FamilySanctuaryIllustration size={142} />}
              title={
                searchQuery.trim()
                  ? 'No matching enquiries found'
                  : segment === 'NEW'
                    ? 'No matching enquiries right now'
                    : `No ${segment.toLowerCase()} enquiries`
              }
              description={
                searchQuery.trim()
                  ? 'Try clearing or refining your search filter.'
                  : segment === 'NEW'
                    ? 'New family requirements matching your localities and preferred care will appear here.'
                    : 'Enquiries you respond to or mark appear in this section.'
              }
              actionLabel={
                searchQuery.trim()
                  ? 'Clear Search'
                  : segment === 'NEW'
                    ? 'Adjust Availability'
                    : undefined
              }
              onAction={
                searchQuery.trim()
                  ? () => setSearchQuery('')
                  : segment === 'NEW'
                    ? openAvailabilityModal
                    : undefined
              }
            />
          )
        }
        ListFooterComponent={
          filteredList.length > 0 ? (
            <View style={styles.paginationFooter}>
              <Text style={styles.paginationLabel}>
                Showing {visibleList.length} of {filteredList.length} requests
              </Text>
              {hasMoreEnquiries ? (
                <TouchableOpacity
                  onPress={loadMoreEnquiries}
                  style={styles.loadMorePill}
                  accessibilityRole="button">
                  <Text style={styles.loadMoreText}>Load more</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : undefined
        }
        renderItem={({ item: enq, index: idx }) => {
          const isSpotlight = segment === 'NEW' && idx === 0;
          const matchSummary = getRequestMatchSummary(profile, enq);
          return (
            <View style={styles.listWrap}>
              <TouchableOpacity
                style={isSpotlight ? styles.spotlightCard : styles.editorialRow}
                onPress={() => setDetailEnquiry(enq)}
                activeOpacity={0.86}
                accessibilityRole="button"
                accessibilityLabel={`${enq.careCategory}, ${enq.approximateLocality}, tap for details`}
                testID={`enquiry-item-${enq.id}`}>
                {/* Header line */}
                <View style={styles.itemTop}>
                  <View style={styles.ageBadge}>
                    <Baby size={13} color={Colors.forestDeep} />
                    <Text style={styles.ageText}>
                      {enq.childAgeGroup.split('(')[0].trim()}
                    </Text>
                  </View>
                  {enq.status === 'NEW' ? (
                    <View
                      style={[
                        styles.matchBadge,
                        matchSummary.level === 'Strong match' &&
                          styles.matchBadgeStrong,
                      ]}>
                      <ShieldCheck size={12} color={Colors.forestDeep} />
                      <Text style={styles.matchBadgeText}>
                        {matchSummary.level}
                      </Text>
                    </View>
                  ) : null}
                  {(enq.expiresAtIso || enq.expiresAtLabel) &&
                  enq.status === 'NEW' ? (
                    <Text style={styles.expiryHint}>
                      {getRemainingTimeLabel(
                        enq.expiresAtIso,
                        enq.expiresAtLabel,
                      )}
                    </Text>
                  ) : (
                    <StatusBadge
                      compact
                      tone={
                        enq.status === 'RESPONDED'
                          ? 'verified'
                          : enq.status === 'INTERESTED'
                            ? 'active'
                            : 'neutral'
                      }
                      icon="check"
                      label={enq.status.toLowerCase()}
                    />
                  )}
                </View>

                <Text
                  style={
                    isSpotlight ? styles.spotlightTitle : Typography.cardTitle
                  }
                  numberOfLines={2}>
                  {enq.careCategory}
                </Text>

                <View style={styles.metaStack}>
                  <View style={styles.metaLine}>
                    <Clock size={14} color={Colors.sageDeep} />
                    <Text style={[Typography.body, { flex: 1 }]} numberOfLines={1}>
                      {enq.dateText} · {enq.timeText} · {enq.durationLabel}
                    </Text>
                  </View>

                  <View style={styles.metaLine}>
                    <MapPin size={14} color={Colors.sageDeep} />
                    <Text style={[Typography.body, { flex: 1 }]} numberOfLines={1}>
                      {enq.addressAuthorized
                        ? enq.approximateLocality
                        : formatApproximateZone(
                            enq.approximateLocality,
                            enq.distanceKm,
                          )}
                    </Text>
                    {!enq.addressAuthorized ? (
                      <Lock size={12} color={Colors.inkSubtle} />
                    ) : null}
                  </View>
                </View>

                {/* Requirement Tags */}
                <View style={styles.tagRow}>
                  {enq.requirementTags.slice(0, 3).map(tag => (
                    <View key={tag} style={styles.miniTag}>
                      <Text style={styles.miniTagText}>{tag}</Text>
                    </View>
                  ))}
                  {enq.proposedEarningsPaise ? (
                    <View style={styles.miniTag}>
                      <Text style={styles.miniTagText}>
                        Est. {formatPaiseToINR(enq.proposedEarningsPaise)}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {enq.status === 'NEW' ? (
                  <View style={styles.spotlightActions}>
                    <AtelierButton
                      label="ACCEPT REQUEST"
                      onPress={() => acceptBookingRequest(enq.id)}
                      loading={Boolean(inFlightEnquiryIds[enq.id])}
                      style={styles.acceptRequestBtn}
                      textStyle={styles.acceptRequestText}
                      testID={`accept-request-${enq.id}`}
                    />
                    <AtelierButton
                      label="REJECT"
                      variant="ghost"
                      onPress={() => rejectBookingRequest(enq.id)}
                      disabled={Boolean(inFlightEnquiryIds[enq.id])}
                      style={styles.rejectRequestBtn}
                      textStyle={styles.rejectRequestText}
                      testID={`reject-request-${enq.id}`}
                    />
                  </View>
                ) : (
                  <View style={styles.rowTapCue}>
                    <Text style={styles.rowCueText}>View details</Text>
                    <ChevronRight size={15} color={Colors.forestDeep} />
                  </View>
                )}
              </TouchableOpacity>
              {!isSpotlight && idx < visibleList.length - 1 ? (
                <HairlineDivider />
              ) : null}
            </View>
          );
        }}
      />

      <EnquiryDetailModal
        enquiry={detailEnquiry}
        visible={Boolean(detailEnquiry)}
        isBusy={
          detailEnquiry ? Boolean(inFlightEnquiryIds[detailEnquiry.id]) : false
        }
        onClose={() => setDetailEnquiry(null)}
        onExpressInterest={async (id, note) => {
          const res = await expressEnquiryInterest(id, note);
          if (res) {
            setDetailEnquiry(res);
          }
        }}
        onRespond={async (id, note) => {
          const res = await respondToEnquiry(id, note);
          if (res) {
            setDetailEnquiry(res);
          }
        }}
        onNotInterested={async (id, reason) => {
          const ok = await declineEnquiry(id, reason);
          if (ok) {
            setDetailEnquiry(null);
          }
        }}
      />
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
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  simPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.goldPale,
    borderRadius: Radii.pill,
    paddingHorizontal: 11,
    minHeight: 34,
  },
  simText: {
    ...Typography.captionStrong,
    color: Colors.goldDeep,
  },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.pill,
    padding: 3,
  },
  segmentTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  segmentTabActive: {
    backgroundColor: Colors.surface,
    ...Shadows.soft,
  },
  segmentText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.inkMuted,
  },
  segmentTextActive: {
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xxxl,
  },
  listWrap: {
    gap: Spacing.xs,
  },
  spotlightCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
    ...Shadows.card,
  },
  editorialRow: {
    paddingVertical: Spacing.md,
    gap: Spacing.xs,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.sagePale,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ageText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  matchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  matchBadgeStrong: {
    backgroundColor: Colors.sagePale,
    borderColor: Colors.forest,
  },
  matchBadgeText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  expiryHint: {
    ...Typography.captionStrong,
    color: Colors.goldDeep,
  },
  spotlightTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 21,
    lineHeight: 27,
    color: Colors.inkPrimary,
    marginTop: 2,
  },
  metaStack: {
    gap: 4,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  miniTag: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  miniTagText: {
    ...Typography.caption,
    color: Colors.inkSecondary,
  },
  spotlightActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  acceptRequestBtn: {
    flex: 1,
    backgroundColor: Colors.midnightNavy,
  },
  acceptRequestText: {
    color: Colors.inkInverse,
    fontWeight: '600',
  },
  rejectRequestBtn: {
    backgroundColor: Colors.forestDeep,
    paddingHorizontal: Spacing.md,
  },
  rejectRequestText: {
    color: Colors.inkInverse,
    fontWeight: '600',
  },
  rowTapCue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: MIN_TOUCH_TARGET - 12,
    marginTop: 2,
  },
  rowCueText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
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
