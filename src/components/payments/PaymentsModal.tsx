import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Landmark,
  RefreshCw,
  Wallet,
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
  DemoMicroBadge,
  EmptyStateView,
  GentleEntrance,
  HairlineDivider,
  StatusBadge,
} from '../ui';
import { usePartner } from '../../context/PartnerContext';
import {
  BookingEarningRecord,
  WalletLedgerEntry,
  WalletTransactionStatus,
} from '../../types/domain';
import { formatPaiseToINR } from '../../utils/formatting';
import { WithdrawFlowModal } from './WithdrawFlowModal';
import {
  PREVIEW_MONTHLY_EARNINGS,
  PREVIEW_WEEKLY_EARNINGS,
} from '../../data/frontendPreviewData';

export type PaymentsTabKey = 'OVERVIEW' | 'EARNINGS' | 'HISTORY';
type HistoryFilterKey = 'ALL' | 'RECEIVED' | 'WITHDRAWN' | 'WAITING';

interface PaymentsContentProps {
  initialTab?: PaymentsTabKey;
  embedded?: boolean;
  visible?: boolean;
  onClose?: () => void;
}

interface PaymentsModalProps {
  visible: boolean;
  initialTab?: PaymentsTabKey;
  onClose: () => void;
}

const HISTORY_FILTERS: { key: HistoryFilterKey; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'RECEIVED', label: 'Money received' },
  { key: 'WITHDRAWN', label: 'Money withdrawn' },
  { key: 'WAITING', label: 'Waiting' },
];

function getSimpleListStatus(status: WalletTransactionStatus | 'REVERSED'): {
  shortLabel: string;
  fullLabel: string;
  tone: 'verified' | 'gold' | 'danger' | 'active';
  icon: 'check' | 'clock' | 'alert';
} {
  switch (status) {
    case 'AVAILABLE':
      return {
        shortLabel: 'Received',
        fullLabel: 'Ready to withdraw',
        tone: 'verified',
        icon: 'check',
      };
    case 'COMPLETED':
      return {
        shortLabel: 'Received',
        fullLabel: 'Money transferred successfully',
        tone: 'verified',
        icon: 'check',
      };
    case 'PROCESSING':
      return {
        shortLabel: 'Processing',
        fullLabel: 'Your money is on its way',
        tone: 'gold',
        icon: 'clock',
      };
    case 'FAILED':
    case 'REVERSED':
      return {
        shortLabel: 'Failed',
        fullLabel: 'Transfer could not be completed',
        tone: 'danger',
        icon: 'alert',
      };
    case 'PENDING':
    default:
      return {
        shortLabel: 'Waiting',
        fullLabel: 'Waiting for payment',
        tone: 'gold',
        icon: 'clock',
      };
  }
}

export const PaymentsContent: React.FC<PaymentsContentProps> = ({
  initialTab = 'OVERVIEW',
  embedded = false,
  visible = true,
  onClose,
}) => {
  const {
    session,
    payments,
    refreshPayments,
    settleDemoPendingEarning,
  } = usePartner();

  const [viewMode, setViewMode] = useState<'MY_MONEY' | 'EARNINGS' | 'HISTORY'>(
    initialTab === 'HISTORY'
      ? 'HISTORY'
      : initialTab === 'EARNINGS'
        ? 'EARNINGS'
        : 'MY_MONEY',
  );
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterKey>('ALL');
  const [selectedEarning, setSelectedEarning] =
    useState<BookingEarningRecord | null>(null);
  const [selectedTx, setSelectedTx] = useState<WalletLedgerEntry | null>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAddMode, setWithdrawAddMode] = useState<'BANK' | 'UPI' | null>(
    null,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [analyticsPeriod, setAnalyticsPeriod] =
    useState<'WEEKLY' | 'MONTHLY'>('WEEKLY');

  useEffect(() => {
    if (visible) {
      setViewMode(
        initialTab === 'HISTORY'
          ? 'HISTORY'
          : initialTab === 'EARNINGS'
            ? 'EARNINGS'
            : 'MY_MONEY',
      );
    }
  }, [visible, initialTab]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshPayments();
    } finally {
      setRefreshing(false);
    }
  };

  const wallet = payments?.wallet;
  const earnings = useMemo(
    () => payments?.earnings || [],
    [payments?.earnings],
  );
  const transactions = useMemo(
    () => payments?.transactions || [],
    [payments?.transactions],
  );
  const payoutMethods = payments?.payoutMethods || [];
  const activeRule = payments?.activeCommissionRule;

  const isFirstTimeEmpty =
    earnings.length === 0 &&
    transactions.length === 0 &&
    (wallet?.availableBalancePaise ?? 0) === 0 &&
    (wallet?.totalEarningsPaise ?? 0) === 0;
  const availablePaise = wallet?.availableBalancePaise ?? 0;
  const pendingPaise = wallet?.pendingEarningsPaise ?? 0;
  const totalReceivedPaise = wallet?.totalEarningsPaise ?? 0;
  const totalWithdrawnPaise = wallet?.totalWithdrawnPaise ?? 0;

  const filteredHistory = useMemo(() => {
    switch (historyFilter) {
      case 'RECEIVED':
        return transactions.filter(
          t =>
            t.direction === 'CREDIT' &&
            (t.status === 'AVAILABLE' || t.status === 'COMPLETED'),
        );
      case 'WITHDRAWN':
        return transactions.filter(t => t.type === 'WITHDRAWAL');
      case 'WAITING':
        return transactions.filter(
          t => t.status === 'PENDING' || t.status === 'PROCESSING',
        );
      case 'ALL':
      default:
        return transactions;
    }
  }, [historyFilter, transactions]);

  const openWithdrawFlow = (addMode: 'BANK' | 'UPI' | null = null) => {
    setWithdrawAddMode(addMode);
    setWithdrawOpen(true);
  };

  const renderEarningRow = (item: BookingEarningRecord, showDivider: boolean) => {
    const statusInfo = getSimpleListStatus(item.walletCreditStatus);
    return (
      <React.Fragment key={item.id}>
        <TouchableOpacity
          style={styles.listRow}
          onPress={() => setSelectedEarning(item)}
          activeOpacity={0.8}
          accessibilityRole="button"
          testID={`recent-payment-${item.bookingReference}`}>
          <View
            style={[
              styles.rowIconCircle,
              item.walletCreditStatus === 'PENDING' && {
                backgroundColor: Colors.goldPale,
              },
            ]}>
            <ArrowDownLeft
              size={17}
              color={
                item.walletCreditStatus === 'PENDING'
                  ? Colors.goldDeep
                  : Colors.verifiedText
              }
            />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={Typography.bodyStrong} numberOfLines={1}>
              {item.bookingTitle}
            </Text>
            <Text style={Typography.caption} numberOfLines={1}>
              {item.bookingDateLabel}
            </Text>
          </View>
          <View style={styles.rowRight}>
            <Text style={styles.rowAmount}>
              {formatPaiseToINR(item.snapshot.netNannyEarningsPaise)}
            </Text>
            <StatusBadge
              compact
              tone={statusInfo.tone}
              icon={statusInfo.icon}
              label={statusInfo.shortLabel}
            />
          </View>
        </TouchableOpacity>
        {showDivider ? <HairlineDivider /> : null}
      </React.Fragment>
    );
  };

  const renderHistoryRow = (tx: WalletLedgerEntry, showDivider: boolean) => {
    const statusInfo = getSimpleListStatus(tx.status);
    return (
      <React.Fragment key={tx.id}>
        <TouchableOpacity
          style={styles.listRow}
          onPress={() => setSelectedTx(tx)}
          activeOpacity={0.8}
          accessibilityRole="button"
          testID={`history-row-${tx.transactionId}`}>
          <View
            style={[
              styles.rowIconCircle,
              tx.direction === 'DEBIT' && { backgroundColor: Colors.ivoryWarm },
              tx.status === 'PENDING' && { backgroundColor: Colors.goldPale },
            ]}>
            {tx.direction === 'CREDIT' ? (
              <ArrowDownLeft
                size={17}
                color={
                  tx.status === 'PENDING'
                    ? Colors.goldDeep
                    : Colors.verifiedText
                }
              />
            ) : (
              <ArrowUpRight size={17} color={Colors.forestDeep} />
            )}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={Typography.bodyStrong} numberOfLines={1}>
              {tx.title}
            </Text>
            <Text style={Typography.caption} numberOfLines={1}>
              {tx.dateLabel}
            </Text>
          </View>
          <View style={styles.rowRight}>
            <Text style={styles.rowAmount}>
              {tx.direction === 'CREDIT' ? '+' : '-'}
              {formatPaiseToINR(tx.amountPaise)}
            </Text>
            <StatusBadge
              compact
              tone={statusInfo.tone}
              icon={statusInfo.icon}
              label={statusInfo.fullLabel}
            />
          </View>
        </TouchableOpacity>
        {showDivider ? <HairlineDivider /> : null}
      </React.Fragment>
    );
  };

  return (
    <SafeAreaView
      style={styles.root}
      edges={embedded ? ['top'] : ['top', 'bottom']}>
      {/* Clean Header */}
      <View style={styles.topChrome}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {viewMode === 'HISTORY' ? (
              <TouchableOpacity
                onPress={() => setViewMode('MY_MONEY')}
                style={styles.navIconBtn}
                accessibilityRole="button"
                accessibilityLabel="Back to My Money"
                testID="history-back-btn">
                <ArrowLeft size={20} color={Colors.forestDeep} />
              </TouchableOpacity>
            ) : !embedded && onClose ? (
              <TouchableOpacity
                onPress={onClose}
                style={styles.navIconBtn}
                accessibilityRole="button"
                accessibilityLabel="Close payments">
                <ArrowLeft size={20} color={Colors.forestDeep} />
              </TouchableOpacity>
            ) : null}
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text style={Typography.screenTitle}>
                  {viewMode === 'HISTORY'
                    ? 'Payment History'
                    : viewMode === 'EARNINGS'
                      ? 'Earnings Analytics'
                      : 'My Money'}
                </Text>
                <DemoMicroBadge visible={session?.mode === 'DEMO'} />
              </View>
              {viewMode === 'MY_MONEY' ? (
                <Text style={Typography.caption}>
                  Your earnings from Appuge
                </Text>
              ) : null}
            </View>
          </View>
          <TouchableOpacity
            onPress={handleRefresh}
            style={styles.navIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Refresh payments">
            <RefreshCw
              size={18}
              color={refreshing ? Colors.sageDeep : Colors.forestDeep}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.forestDeep}
          />
        }>
        <View style={styles.modeTabs}>
          {([
            ['MY_MONEY', 'My Money'],
            ['EARNINGS', 'Earnings'],
            ['HISTORY', 'History'],
          ] as const).map(([mode, label]) => (
            <TouchableOpacity
              key={mode}
              style={[
                styles.modeTab,
                viewMode === mode && styles.modeTabActive,
              ]}
              onPress={() => setViewMode(mode)}
              accessibilityRole="tab"
              accessibilityState={{ selected: viewMode === mode }}>
              <Text
                style={[
                  styles.modeTabText,
                  viewMode === mode && styles.modeTabTextActive,
                ]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {viewMode === 'MY_MONEY' ? (
          isFirstTimeEmpty ? (
            <GentleEntrance style={styles.stack}>
              <EmptyStateView
                illustration={<Wallet size={40} color={Colors.forestDeep} />}
                title="Your earnings will appear here"
                description="When you complete your first booking and the payment is confirmed, you can see your money here."
              />
              <View style={styles.infoCard}>
                <Text style={Typography.bodyStrong}>How Appuge pays you</Text>
                <Text style={Typography.caption}>
                  1. Complete your booking with the family.
                </Text>
                <Text style={Typography.caption}>
                  2. Once the family payment is confirmed, your earnings appear here.
                </Text>
                <Text style={Typography.caption}>
                  3. Withdraw anytime to your saved Bank Account or UPI ID.
                </Text>
              </View>
              {payoutMethods.length === 0 ? (
                <TouchableOpacity
                  style={styles.payoutPromptCard}
                  onPress={() => openWithdrawFlow(null)}
                  accessibilityRole="button"
                  testID="add-payout-prompt-btn">
                  <Landmark size={18} color={Colors.forestDeep} />
                  <View style={{ flex: 1 }}>
                    <Text style={Typography.bodyStrong}>
                      Add your bank account or UPI to receive your money.
                    </Text>
                  </View>
                  <ChevronRight size={16} color={Colors.inkSubtle} />
                </TouchableOpacity>
              ) : null}
            </GentleEntrance>
          ) : (
            <GentleEntrance style={styles.stack}>
              {/* SECTION A: MONEY YOU CAN WITHDRAW */}
              <View style={styles.heroCard} testID="wallet-summary-card">
                <Text style={styles.heroKicker}>MONEY YOU CAN WITHDRAW</Text>
                <Text style={styles.heroAmount} testID="wallet-available-amt">
                  {formatPaiseToINR(availablePaise)}
                </Text>
                <Text style={styles.heroSupport}>
                  Money you can transfer to your bank or UPI.
                </Text>

                <TouchableOpacity
                  style={[
                    styles.withdrawPrimaryBtn,
                    availablePaise <= 0 && styles.withdrawPrimaryBtnDisabled,
                  ]}
                  onPress={() => openWithdrawFlow(null)}
                  disabled={availablePaise <= 0}
                  activeOpacity={0.86}
                  accessibilityRole="button"
                  testID="withdraw-money-btn">
                  <Text style={styles.withdrawPrimaryText}>WITHDRAW MONEY</Text>
                  <ChevronRight size={18} color={Colors.forestDeep} />
                </TouchableOpacity>
              </View>

              {/* First-time payout setup guide when she has earnings but no bank/UPI yet */}
              {payoutMethods.length === 0 ? (
                <TouchableOpacity
                  style={styles.payoutPromptCard}
                  onPress={() => openWithdrawFlow(null)}
                  accessibilityRole="button"
                  testID="add-payout-prompt-btn">
                  <Landmark size={18} color={Colors.forestDeep} />
                  <View style={{ flex: 1 }}>
                    <Text style={Typography.bodyStrong}>
                      Add your bank account or UPI to receive your money.
                    </Text>
                  </View>
                  <ChevronRight size={16} color={Colors.inkSubtle} />
                </TouchableOpacity>
              ) : null}

              {/* SECTION B: WAITING FOR PAYMENT */}
              <View style={styles.infoCard} testID="waiting-payment-card">
                <View style={styles.infoCardHeader}>
                  <Text style={Typography.label}>WAITING FOR PAYMENT</Text>
                  <Clock size={16} color={Colors.goldDeep} />
                </View>
                <Text style={styles.secondaryAmount} testID="wallet-pending-amt">
                  {formatPaiseToINR(pendingPaise)}
                </Text>
                <Text style={Typography.caption}>
                  Your booking payment is being processed. You can withdraw this money once it becomes available.
                </Text>
              </View>

              {/* SECTION C: TOTAL MONEY RECEIVED */}
              <View style={styles.infoCard} testID="total-received-card">
                <Text style={Typography.label}>TOTAL MONEY RECEIVED</Text>
                <Text style={styles.secondaryAmount}>
                  {formatPaiseToINR(totalReceivedPaise)}
                </Text>
                <Text style={Typography.caption}>
                  {totalWithdrawnPaise > 0
                    ? `${formatPaiseToINR(totalWithdrawnPaise)} already transferred to your bank or UPI.`
                    : 'Total earnings added to your Appuge wallet.'}
                </Text>
              </View>

              {/* RECENT PAYMENTS */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={Typography.sectionTitle}>Recent Payments</Text>
                  <TouchableOpacity
                    onPress={() => setViewMode('HISTORY')}
                    accessibilityRole="button"
                    testID="view-all-payments-btn">
                    <Text style={styles.viewAllLink}>View all payments</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.listCard}>
                  {earnings
                    .slice(0, 4)
                    .map((item, idx, arr) =>
                      renderEarningRow(item, idx < arr.length - 1),
                    )}
                </View>
              </View>
            </GentleEntrance>
          )
        ) : viewMode === 'EARNINGS' ? (
          <GentleEntrance style={styles.stack}>
            <View style={styles.analyticsCard}>
              <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={Typography.label}>EARNINGS ANALYTICS</Text>
                  <Text style={Typography.caption}>
                    Local preview · no real financial record
                  </Text>
                </View>
              </View>
              <View style={styles.analyticsFilterRow}>
                {(['WEEKLY', 'MONTHLY'] as const).map(period => (
                  <TouchableOpacity
                    key={period}
                    style={[
                      styles.analyticsFilter,
                      analyticsPeriod === period &&
                        styles.analyticsFilterActive,
                    ]}
                    onPress={() => setAnalyticsPeriod(period)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: analyticsPeriod === period }}>
                    <Text
                      style={[
                        styles.analyticsFilterText,
                        analyticsPeriod === period &&
                          styles.analyticsFilterTextActive,
                      ]}>
                      {period === 'WEEKLY' ? 'This week' : 'This month'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {(() => {
                const dataset =
                  analyticsPeriod === 'WEEKLY'
                    ? PREVIEW_WEEKLY_EARNINGS
                    : PREVIEW_MONTHLY_EARNINGS;
                const maxPaise = Math.max(
                  ...dataset.map(item => item.paise),
                  1,
                );
                const totalPaise = dataset.reduce(
                  (sum, item) => sum + item.paise,
                  0,
                );
                return (
                  <>
                    <Text style={styles.analyticsHero}>
                      {formatPaiseToINR(totalPaise)}
                    </Text>
                    <View style={styles.chartRow}>
                      {dataset.map(item => (
                        <View key={item.label} style={styles.chartColumn}>
                          <View
                            style={[
                              styles.chartBar,
                              {
                                height: Math.max(
                                  18,
                                  Math.round((item.paise / maxPaise) * 100),
                                ),
                              },
                            ]}
                          />
                          <Text style={styles.chartLabel}>{item.label}</Text>
                        </View>
                      ))}
                    </View>
                  </>
                );
              })()}
            </View>

            <View style={styles.infoCard}>
              <Text style={Typography.label}>COMMISSION BREAKDOWN</Text>
              <View style={styles.breakRow}>
                <Text style={Typography.body}>Preview gross earnings</Text>
                <Text style={Typography.bodyStrong}>
                  {formatPaiseToINR(
                    analyticsPeriod === 'WEEKLY'
                      ? PREVIEW_WEEKLY_EARNINGS.reduce(
                          (sum, item) => sum + item.paise,
                          0,
                        )
                      : PREVIEW_MONTHLY_EARNINGS.reduce(
                          (sum, item) => sum + item.paise,
                          0,
                        ),
                  )}
                </Text>
              </View>
              <View style={styles.breakRow}>
                <Text style={Typography.body}>Service fee preview (10%)</Text>
                <Text style={styles.feeText}>
                  -
                  {formatPaiseToINR(
                    Math.round(
                      (analyticsPeriod === 'WEEKLY'
                        ? PREVIEW_WEEKLY_EARNINGS.reduce(
                            (sum, item) => sum + item.paise,
                            0,
                          )
                        : PREVIEW_MONTHLY_EARNINGS.reduce(
                            (sum, item) => sum + item.paise,
                            0,
                          )) *
                        0.1,
                    ),
                  )}
                </Text>
              </View>
            </View>
          </GentleEntrance>
        ) : (
          /* PAYMENT HISTORY VIEW */
          <GentleEntrance style={styles.stack}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}>
              {HISTORY_FILTERS.map(f => {
                const active = historyFilter === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                    onPress={() => setHistoryFilter(f.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    testID={`history-filter-${f.key.toLowerCase()}`}>
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}>
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {filteredHistory.length === 0 ? (
              <EmptyStateView
                illustration={<Wallet size={36} color={Colors.sage} />}
                title="No payments here yet"
                description="Payments matching this filter will appear here."
              />
            ) : (
              <View style={styles.listCard}>
                {filteredHistory.map((tx, idx) =>
                  renderHistoryRow(tx, idx < filteredHistory.length - 1),
                )}
              </View>
            )}
          </GentleEntrance>
        )}
      </ScrollView>

      {/* PAYMENT DETAILS SHEET (for Recent Booking Earning) */}
      <BottomSheetModal
        visible={Boolean(selectedEarning)}
        onClose={() => setSelectedEarning(null)}
        title="Payment Details">
        {selectedEarning ? (
          <View style={{ gap: Spacing.md }}>
            <View style={styles.detailTop}>
              <View style={{ flex: 1 }}>
                <Text style={Typography.cardTitle}>
                  {selectedEarning.bookingTitle}
                </Text>
                <Text style={Typography.caption}>
                  {selectedEarning.bookingReference} ·{' '}
                  {selectedEarning.bookingDateLabel}
                </Text>
              </View>
              <StatusBadge
                compact
                tone={
                  getSimpleListStatus(selectedEarning.walletCreditStatus).tone
                }
                icon={
                  getSimpleListStatus(selectedEarning.walletCreditStatus).icon
                }
                label={
                  getSimpleListStatus(selectedEarning.walletCreditStatus)
                    .fullLabel
                }
              />
            </View>

            <View style={styles.calcCard}>
              <View style={styles.breakRow}>
                <Text style={Typography.body}>Booking amount</Text>
                <Text style={Typography.bodyStrong}>
                  {formatPaiseToINR(
                    selectedEarning.snapshot.eligibleBookingAmountPaise,
                  )}
                </Text>
              </View>
              <View style={styles.breakRow}>
                <Text style={Typography.body}>
                  Appuge service fee (
                  {selectedEarning.snapshot.appliedCommissionPercent}%)
                </Text>
                <Text style={styles.feeText}>
                  -
                  {formatPaiseToINR(
                    selectedEarning.snapshot.commissionAmountPaise,
                  )}
                </Text>
              </View>
              <View style={styles.breakRow}>
                <Text style={Typography.body}>Other deductions</Text>
                <Text style={Typography.bodyStrong}>
                  {formatPaiseToINR(selectedEarning.snapshot.deductionsPaise)}
                </Text>
              </View>
              <HairlineDivider />
              <View style={styles.breakRow}>
                <Text style={Typography.bodyStrong}>Your earnings</Text>
                <Text style={styles.netHeroText}>
                  {formatPaiseToINR(
                    selectedEarning.snapshot.netNannyEarningsPaise,
                  )}
                </Text>
              </View>
            </View>

            <Text style={Typography.caption}>
              This is the amount you earned from this booking. Added to your wallet on{' '}
              {selectedEarning.completedAtLabel}.
            </Text>

            {activeRule &&
            activeRule.commissionPercent !==
              selectedEarning.snapshot.appliedCommissionPercent ? (
              <Text style={Typography.caption}>
                This booking keeps its original{' '}
                {selectedEarning.snapshot.appliedCommissionPercent}% service fee.
              </Text>
            ) : null}

            {session?.mode === 'DEMO' &&
            selectedEarning.walletCreditStatus === 'PENDING' ? (
              <AtelierButton
                label="Demo: Confirm family payment"
                onPress={async () => {
                  await settleDemoPendingEarning(selectedEarning.bookingId);
                  setSelectedEarning(null);
                }}
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheetModal>

      {/* PAYMENT DETAILS SHEET (for History Entry) */}
      <BottomSheetModal
        visible={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Payment Details">
        {selectedTx ? (
          <View style={{ gap: Spacing.md }}>
            <View style={styles.detailTop}>
              <Text style={styles.netHeroText}>
                {selectedTx.direction === 'CREDIT' ? '+' : '-'}
                {formatPaiseToINR(selectedTx.amountPaise)}
              </Text>
              <StatusBadge
                compact
                tone={getSimpleListStatus(selectedTx.status).tone}
                icon={getSimpleListStatus(selectedTx.status).icon}
                label={getSimpleListStatus(selectedTx.status).fullLabel}
              />
            </View>

            <View style={styles.calcCard}>
              <View style={styles.breakRow}>
                <Text style={Typography.caption}>Payment</Text>
                <Text style={Typography.bodyStrong}>{selectedTx.title}</Text>
              </View>
              {selectedTx.bookingReference ? (
                <View style={styles.breakRow}>
                  <Text style={Typography.caption}>Booking reference</Text>
                  <Text style={Typography.bodyStrong}>
                    {selectedTx.bookingReference}
                  </Text>
                </View>
              ) : null}
              <View style={styles.breakRow}>
                <Text style={Typography.caption}>Date</Text>
                <Text style={Typography.bodyStrong}>
                  {selectedTx.dateLabel}
                </Text>
              </View>
            </View>

            {selectedTx.commissionSnapshot ? (
              <View style={styles.calcCard}>
                <View style={styles.breakRow}>
                  <Text style={Typography.body}>Booking amount</Text>
                  <Text style={Typography.bodyStrong}>
                    {formatPaiseToINR(
                      selectedTx.commissionSnapshot.eligibleBookingAmountPaise,
                    )}
                  </Text>
                </View>
                <View style={styles.breakRow}>
                  <Text style={Typography.body}>
                    Appuge service fee (
                    {selectedTx.commissionSnapshot.appliedCommissionPercent}%)
                  </Text>
                  <Text style={styles.feeText}>
                    -
                    {formatPaiseToINR(
                      selectedTx.commissionSnapshot.commissionAmountPaise,
                    )}
                  </Text>
                </View>
                <View style={styles.breakRow}>
                  <Text style={Typography.body}>Other deductions</Text>
                  <Text style={Typography.bodyStrong}>
                    {formatPaiseToINR(
                      selectedTx.commissionSnapshot.deductionsPaise,
                    )}
                  </Text>
                </View>
                <HairlineDivider />
                <View style={styles.breakRow}>
                  <Text style={Typography.bodyStrong}>Your earnings</Text>
                  <Text style={styles.netHeroText}>
                    {formatPaiseToINR(
                      selectedTx.commissionSnapshot.netNannyEarningsPaise,
                    )}
                  </Text>
                </View>
              </View>
            ) : null}

            {selectedTx.note ? (
              <Text style={Typography.caption}>{selectedTx.note}</Text>
            ) : null}
          </View>
        ) : null}
      </BottomSheetModal>

      {/* 4-STEP WITHDRAWAL & BANK/UPI MODAL */}
      <WithdrawFlowModal
        visible={withdrawOpen}
        initialAddMode={withdrawAddMode}
        onClose={() => setWithdrawOpen(false)}
      />
    </SafeAreaView>
  );
};

export const PaymentsModal: React.FC<PaymentsModalProps> = ({
  visible,
  initialTab = 'OVERVIEW',
  onClose,
}) => (
  <Modal
    visible={visible}
    animationType="slide"
    presentationStyle="pageSheet"
    onRequestClose={onClose}>
    <PaymentsContent
      visible={visible}
      initialTab={initialTab}
      onClose={onClose}
    />
  </Modal>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  topChrome: {
    backgroundColor: Colors.ivory,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navIconBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingTop: Spacing.base,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xxxl,
  },
  stack: {
    gap: Spacing.base,
  },
  modeTabs: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: Spacing.base,
  },
  modeTab: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabActive: {
    backgroundColor: Colors.forestDeep,
    borderColor: Colors.forestDeep,
  },
  modeTabText: {
    ...Typography.captionStrong,
    color: Colors.inkSecondary,
  },
  modeTabTextActive: {
    color: Colors.inkInverse,
  },
  analyticsCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.base,
    gap: Spacing.md,
  },
  analyticsFilterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  analyticsFilter: {
    minHeight: 36,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  analyticsFilterActive: {
    backgroundColor: Colors.forestDeep,
    borderColor: Colors.forestDeep,
  },
  analyticsFilterText: {
    ...Typography.captionStrong,
    color: Colors.inkSecondary,
  },
  analyticsFilterTextActive: {
    color: Colors.inkInverse,
  },
  analyticsHero: {
    fontFamily: FontFamilies.serif,
    fontSize: 30,
    color: Colors.forestDeep,
  },
  chartRow: {
    height: 140,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
  },
  chartColumn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  chartBar: {
    width: '72%',
    minWidth: 12,
    maxWidth: 32,
    borderRadius: 8,
    backgroundColor: Colors.forest,
  },
  chartLabel: {
    ...Typography.caption,
    marginTop: 6,
  },
  heroCard: {
    backgroundColor: Colors.forestDeep,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  heroKicker: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    letterSpacing: 0.9,
    color: Colors.sand,
    fontWeight: '700',
  },
  heroAmount: {
    fontFamily: FontFamilies.serif,
    fontSize: 40,
    lineHeight: 46,
    color: Colors.inkInverse,
  },
  heroSupport: {
    ...Typography.caption,
    color: Colors.sageLight,
    marginBottom: Spacing.xs,
  },
  withdrawPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 50,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivory,
    paddingHorizontal: Spacing.lg,
  },
  withdrawPrimaryBtnDisabled: {
    opacity: 0.55,
  },
  withdrawPrimaryText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: Colors.forestDeep,
  },
  payoutPromptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.goldPale,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  infoCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: 6,
    ...Shadows.soft,
  },
  infoCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  secondaryAmount: {
    fontFamily: FontFamilies.serif,
    fontSize: 26,
    color: Colors.forestDeep,
  },
  sectionBlock: {
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  viewAllLink: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  listCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.base,
    ...Shadows.soft,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    minHeight: 64,
  },
  rowIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.sagePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  rowAmount: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    fontWeight: '600',
    color: Colors.inkPrimary,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 4,
  },
  filterChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: Colors.forestDeep,
  },
  filterChipText: {
    ...Typography.captionStrong,
    color: Colors.inkSecondary,
  },
  filterChipTextActive: {
    color: Colors.inkInverse,
  },
  detailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  calcCard: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    gap: 10,
  },
  breakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  feeText: {
    ...Typography.bodyStrong,
    color: Colors.terracottaDeep,
  },
  netHeroText: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    color: Colors.forestDeep,
  },
});
