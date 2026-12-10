import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  BadgeCheck,
  Check,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Award,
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
  GentleEntrance,
  HairlineDivider,
  StatusBadge,
} from '../../components/ui';
import { PAYMENT_METHOD_OPTIONS } from '../../data/constants';
import { usePartner } from '../../context/PartnerContext';
import { PaymentMethodOption, SubscriptionTransaction } from '../../types/domain';
import { PARTNER_ENV_CONFIG } from '../../services/api/config';

export const SubscriptionScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const {
    profile,
    initiateSubscriptionCheckout,
    verifySubscriptionPayment,
  } = usePartner();

  const sub = profile?.subscription;

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethodOption>('UPI');
  const [phaseState, setPhaseState] = useState<
    'SELECT' | 'PROCESSING' | 'FAILED'
  >('SELECT');
  const [failureMessage, setFailureMessage] = useState<string | null>(null);
  const [receiptSuccess, setReceiptSuccess] = useState<{
    tx: SubscriptionTransaction;
    expiryDate: string;
  } | null>(null);

  if (!sub) {
    return null;
  }

  const isActive = sub.status === 'ACTIVE';

  const runPaymentFlow = async (simulateFailure = false) => {
    setFailureMessage(null);
    setPhaseState('PROCESSING');
    try {
      const order = await initiateSubscriptionCheckout(selectedMethod);
      const res = await verifySubscriptionPayment({
        checkoutOrderId: order.checkoutOrderId,
        method: selectedMethod,
        simulateFailure,
      });
      setCheckoutOpen(false);
      setPhaseState('SELECT');
      setReceiptSuccess({
        tx: res.transaction,
        expiryDate: res.profile.subscription.expiresAtLabel || 'In 30 days',
      });
    } catch (err) {
      setPhaseState('FAILED');
      setFailureMessage(
        err instanceof Error
          ? err.message
          : 'Unable to verify payment right now.',
      );
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <Text style={Typography.screenTitle}>Membership</Text>

        <GentleEntrance style={styles.stack}>
          {/* 1. Editorial Membership Panel */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <StatusBadge
                compact
                tone={isActive ? 'verified' : 'pending'}
                icon={isActive ? 'shield' : 'clock'}
                label={isActive ? 'Active' : 'Inactive'}
              />
              <BadgeCheck size={22} color={Colors.sand} />
            </View>

            <Text style={styles.planTitle}>{sub.planName}</Text>

            <View style={styles.priceLine}>
              <Text style={styles.priceFigure}>₹{sub.monthlyPriceInr}</Text>
              <Text style={styles.priceUnit}>/ month</Text>
            </View>

            {isActive && sub.expiresAtLabel ? (
              <View style={styles.datesBox}>
                <View style={styles.dateItem}>
                  <Text style={styles.dateLabel}>EXPIRY DATE</Text>
                  <Text style={styles.dateValue}>{sub.expiresAtLabel}</Text>
                </View>
                {sub.nextRenewalLabel ? (
                  <View style={styles.dateItem}>
                    <Text style={styles.dateLabel}>NEXT RENEWAL</Text>
                    <Text style={styles.dateValue}>{sub.nextRenewalLabel}</Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <Text style={styles.heroHint}>
                Keep your verified caregiver profile visible to Bengaluru families.
              </Text>
            )}

            <TouchableOpacity
              style={styles.heroCta}
              onPress={() => {
                setPhaseState('SELECT');
                setFailureMessage(null);
                setCheckoutOpen(true);
              }}
              activeOpacity={0.88}
              accessibilityRole="button"
              testID="sub-pay-cta">
              <Text style={styles.heroCtaText}>
                {isActive ? 'Renew ₹29 Membership' : 'Pay ₹29'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* 2. Clear Benefits List */}
          <View style={styles.benefitsBox}>
            <Text style={Typography.label}>INCLUDED WITH MEMBERSHIP</Text>
            {sub.benefits.map((b, idx) => (
              <View key={idx} style={styles.benefitRow}>
                <View style={styles.benefitIcon}>
                  <CheckCircle2 size={15} color={Colors.verifiedText} />
                </View>
                <Text style={[Typography.body, { flex: 1 }]}>{b}</Text>
              </View>
            ))}
          </View>

          {/* 3. Compact Payment History */}
          <View style={styles.historySection}>
            <Text style={Typography.sectionTitle}>Payment History</Text>

            {sub.transactions.length === 0 ? (
              <View style={styles.emptyHistory}>
                <Text style={Typography.caption}>
                  Your ₹29 membership receipts will appear here once paid.
                </Text>
              </View>
            ) : (
              sub.transactions.map((tx, idx) => (
                <React.Fragment key={tx.id}>
                  <View style={styles.txRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={Typography.bodyStrong}>{tx.dateLabel}</Text>
                      <Text style={Typography.caption}>
                        {tx.reference} · {tx.methodLabel}
                      </Text>
                    </View>
                    <View style={styles.txRight}>
                      <Text style={styles.txAmount}>₹{tx.amountInr}</Text>
                      <StatusBadge
                        compact
                        tone={
                          tx.status === 'PAID'
                            ? 'verified'
                            : tx.status === 'FAILED'
                              ? 'danger'
                              : 'pending'
                        }
                        icon={tx.status === 'PAID' ? 'check' : 'alert'}
                        label={
                          tx.status === 'PAID'
                            ? 'Paid'
                            : tx.status === 'FAILED'
                              ? 'Failed'
                              : 'Pending'
                        }
                      />
                    </View>
                  </View>
                  {idx < sub.transactions.length - 1 ? <HairlineDivider /> : null}
                </React.Fragment>
              ))
            )}
          </View>
        </GentleEntrance>
      </ScrollView>

      {/* Checkout Bottom Sheet */}
      <BottomSheetModal
        visible={checkoutOpen}
        onClose={() => {
          if (phaseState !== 'PROCESSING') {
            setCheckoutOpen(false);
          }
        }}
        title="Complete Payment">
        <View style={styles.amountBanner}>
          <View>
            <Text style={Typography.caption}>{sub.planName}</Text>
            <Text style={styles.checkoutPrice}>₹29</Text>
          </View>
          <StatusBadge
            compact
            tone="active"
            icon="shield"
            label="Backend Verified"
          />
        </View>

        {phaseState === 'FAILED' && failureMessage ? (
          <View style={styles.failBox} accessibilityRole="alert">
            <AlertCircle size={17} color={Colors.dangerText} />
            <Text style={[Typography.captionStrong, { color: Colors.dangerText, flex: 1 }]}>
              {failureMessage}
            </Text>
          </View>
        ) : null}

        <View style={styles.methodList}>
          {PAYMENT_METHOD_OPTIONS.map(opt => {
            const active = selectedMethod === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                style={[styles.methodRow, active && styles.methodRowActive]}
                onPress={() => setSelectedMethod(opt.id)}
                disabled={phaseState === 'PROCESSING'}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}>
                <CreditCard size={18} color={Colors.forestDeep} />
                <View style={{ flex: 1 }}>
                  <Text style={Typography.bodyStrong}>{opt.label}</Text>
                  <Text style={Typography.caption}>{opt.subtitle}</Text>
                </View>
                {active ? <Check size={17} color={Colors.forestDeep} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <AtelierButton
          label={
            phaseState === 'PROCESSING'
              ? 'Verifying Payment...'
              : phaseState === 'FAILED'
                ? 'Retry Payment · ₹29'
                : 'Pay ₹29'
          }
          onPress={() => runPaymentFlow(false)}
          loading={phaseState === 'PROCESSING'}
          testID="checkout-confirm-pay-btn"
        />

        {PARTNER_ENV_CONFIG.allowDemoSandbox && phaseState !== 'PROCESSING' ? (
          <TouchableOpacity
            onPress={() => runPaymentFlow(true)}
            style={styles.simFailLink}>
            <Text style={Typography.caption}>
              Demo: Simulate payment failure & retry
            </Text>
          </TouchableOpacity>
        ) : null}
      </BottomSheetModal>

      {/* Payment Success Confirmation Screen */}
      <Modal
        visible={Boolean(receiptSuccess)}
        animationType="fade"
        transparent={false}
        onRequestClose={() => setReceiptSuccess(null)}>
        <SafeAreaView style={styles.successRoot}>
          <TouchableOpacity
            onPress={() => setReceiptSuccess(null)}
            style={styles.successClose}
            accessibilityLabel="Close receipt">
            <X size={20} color={Colors.forestDeep} />
          </TouchableOpacity>

          <GentleEntrance style={styles.successCenter}>
            <View style={styles.successSeal}>
              <ShieldCheck size={42} color={Colors.forestDeep} />
            </View>
            <StatusBadge
              tone="verified"
              icon="sparkle"
              label="Payment Verified"
            />
            <Text style={[Typography.heroTitle, { textAlign: 'center' }]}>
              Membership Active
            </Text>
            <Text style={[Typography.body, { textAlign: 'center' }]}>
              You are ready to go Online and receive matching enquiries.
            </Text>

            {receiptSuccess ? (
              <View style={styles.receiptCard}>
                <View style={styles.receiptRow}>
                  <Text style={Typography.caption}>Amount Paid</Text>
                  <Text style={Typography.bodyStrong}>
                    ₹{receiptSuccess.tx.amountInr}
                  </Text>
                </View>
                <HairlineDivider />
                <View style={styles.receiptRow}>
                  <Text style={Typography.caption}>Payment Date</Text>
                  <Text style={Typography.bodyStrong}>
                    {receiptSuccess.tx.dateLabel}
                  </Text>
                </View>
                <HairlineDivider />
                <View style={styles.receiptRow}>
                  <Text style={Typography.caption}>Valid Until</Text>
                  <Text style={Typography.bodyStrong}>
                    {receiptSuccess.expiryDate}
                  </Text>
                </View>
              </View>
            ) : null}
          </GentleEntrance>

          <AtelierButton
            label="Done"
            onPress={() => setReceiptSuccess(null)}
            rightIcon={<Award size={16} color={Colors.ivory} />}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  stack: {
    gap: Spacing.lg,
  },
  heroCard: {
    backgroundColor: Colors.forestDeep,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    lineHeight: 28,
    color: Colors.inkInverse,
    marginTop: 4,
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  priceFigure: {
    fontFamily: FontFamilies.serif,
    fontSize: 40,
    lineHeight: 46,
    color: Colors.inkInverse,
  },
  priceUnit: {
    ...Typography.body,
    color: Colors.sageLight,
  },
  datesBox: {
    flexDirection: 'row',
    gap: Spacing.xl,
    backgroundColor: 'rgba(255,253,249,0.08)',
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginTop: 2,
  },
  dateItem: {
    gap: 2,
  },
  dateLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Colors.sageLight,
  },
  dateValue: {
    ...Typography.bodyStrong,
    color: Colors.inkInverse,
  },
  heroHint: {
    ...Typography.body,
    color: 'rgba(255,253,249,0.78)',
  },
  heroCta: {
    minHeight: MIN_TOUCH_TARGET + 4,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivory,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  heroCtaText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  benefitsBox: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  benefitIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.sagePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historySection: {
    gap: 4,
  },
  emptyHistory: {
    paddingVertical: Spacing.lg,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
  },
  txRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  txAmount: {
    fontFamily: FontFamilies.serif,
    fontSize: 18,
    color: Colors.inkPrimary,
  },
  amountBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.base,
  },
  checkoutPrice: {
    fontFamily: FontFamilies.serif,
    fontSize: 28,
    color: Colors.forestDeep,
  },
  failBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.dangerBg,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  methodList: {
    gap: 8,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.md,
    padding: Spacing.md,
    minHeight: 56,
  },
  methodRowActive: {
    backgroundColor: Colors.sagePale,
  },
  simFailLink: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  successRoot: {
    flex: 1,
    backgroundColor: Colors.ivory,
    justifyContent: 'space-between',
    padding: Spacing.xl,
  },
  successClose: {
    alignSelf: 'flex-end',
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successCenter: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  successSeal: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: Colors.sagePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptCard: {
    width: '100%',
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
