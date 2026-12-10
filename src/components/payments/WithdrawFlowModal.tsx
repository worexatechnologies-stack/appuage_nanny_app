import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Landmark,
  Plus,
  ShieldCheck,
  Smartphone,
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
  HairlineDivider,
  NumericKeyboardAccessory,
  StatusBadge,
} from '../ui';
import { usePartner } from '../../context/PartnerContext';
import { SavedPayoutMethod } from '../../types/domain';
import { formatPaiseToINR } from '../../utils/formatting';
import { PARTNER_ENV_CONFIG } from '../../services/api/config';

type WithdrawStep =
  | 'CHOOSE_DESTINATION'
  | 'ADD_BANK'
  | 'ADD_UPI'
  | 'ENTER_AMOUNT'
  | 'REVIEW'
  | 'CONFIRM_OTP'
  | 'STATUS';

const DEMO_WITHDRAWAL_OTP = '123456';

interface WithdrawFlowModalProps {
  visible: boolean;
  initialAddMode?: 'BANK' | 'UPI' | null;
  onClose: () => void;
}

export const WithdrawFlowModal: React.FC<WithdrawFlowModalProps> = ({
  visible,
  initialAddMode = null,
  onClose,
}) => {
  const {
    session,
    payments,
    addBankPayoutMethod,
    addUpiPayoutMethod,
    requestWithdrawal,
    confirmWithdrawalOutcome,
  } = usePartner();

  const [step, setStep] = useState<WithdrawStep>('CHOOSE_DESTINATION');
  const [selectedMethodId, setSelectedMethodId] = useState<string | null>(null);
  const [amountRupeesInput, setAmountRupeesInput] = useState('');
  const [demoWithdrawalOtp, setDemoWithdrawalOtp] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Add Bank fields
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  // Add UPI field
  const [upiInput, setUpiInput] = useState('');
  const [justAddedMethod, setJustAddedMethod] =
    useState<SavedPayoutMethod | null>(null);
  const [activeWithdrawalId, setActiveWithdrawalId] = useState<string | null>(
    null,
  );

  const wallet = payments?.wallet;
  const availablePaise = wallet?.availableBalancePaise ?? 0;
  const payoutMethods = payments?.payoutMethods ?? [];
  const activeWithdrawal =
    payments?.activeWithdrawal?.id === activeWithdrawalId
      ? payments.activeWithdrawal
      : payments?.activeWithdrawal ?? null;

  useEffect(() => {
    if (visible) {
      setFormError(null);
      setJustAddedMethod(null);
      setAmountRupeesInput('');
      setDemoWithdrawalOtp('');
      setActiveWithdrawalId(null);
      if (initialAddMode === 'BANK') {
        setStep('ADD_BANK');
      } else if (initialAddMode === 'UPI') {
        setStep('ADD_UPI');
      } else {
        setStep('CHOOSE_DESTINATION');
      }
      const def =
        payoutMethods.find(m => m.isDefault) || payoutMethods[0] || null;
      setSelectedMethodId(def ? def.id : null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialAddMode]);

  const selectedMethod =
    payoutMethods.find(m => m.id === selectedMethodId) || null;
  const parsedRupees = Number(amountRupeesInput.replace(/[^0-9.]/g, ''));
  const requestedPaise = Number.isFinite(parsedRupees)
    ? Math.round(parsedRupees * 100)
    : 0;

  const bankMethods = payoutMethods.filter(m => m.kind === 'BANK_ACCOUNT');
  const upiMethods = payoutMethods.filter(m => m.kind === 'UPI');

  const handleBack = () => {
    setFormError(null);
    if (step === 'CONFIRM_OTP') {
      setDemoWithdrawalOtp('');
      setStep('REVIEW');
      return;
    }
    if (step === 'ADD_BANK' || step === 'ADD_UPI') {
      setJustAddedMethod(null);
      setStep('CHOOSE_DESTINATION');
      return;
    }
    if (step === 'ENTER_AMOUNT') {
      setStep('CHOOSE_DESTINATION');
      return;
    }
    if (step === 'REVIEW') {
      setStep('ENTER_AMOUNT');
      return;
    }
    onClose();
  };

  const handleSaveBank = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      const next = await addBankPayoutMethod({
        accountHolderName: holderName,
        accountNumber,
        confirmAccountNumber,
        ifscCode,
      });
      const added = next.payoutMethods[0] || null;
      setJustAddedMethod(added);
      if (added) {
        setSelectedMethodId(added.id);
      }
      setHolderName('');
      setAccountNumber('');
      setConfirmAccountNumber('');
      setIfscCode('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Please check your bank details and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveUpi = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      const next = await addUpiPayoutMethod(upiInput);
      const added = next.payoutMethods[0] || null;
      setJustAddedMethod(added);
      if (added) {
        setSelectedMethodId(added.id);
      }
      setUpiInput('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Please check your UPI ID and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleProceedToReview = () => {
    setFormError(null);
    if (!Number.isFinite(parsedRupees) || requestedPaise <= 0) {
      setFormError('Please enter an amount greater than ₹0.');
      return;
    }
    if (requestedPaise > availablePaise) {
      setFormError(
        `You can withdraw up to ${formatPaiseToINR(availablePaise)}.`,
      );
      return;
    }
    setStep('REVIEW');
  };

  const startWithdrawalRequest = async () => {
    if (!selectedMethod) {
      setFormError('Please select a bank account or UPI ID.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const idempotencyKey = `wd-${session?.partnerId || 'nan'}-${selectedMethod.id}-${requestedPaise}-${Date.now()}`;
      const next = await requestWithdrawal({
        payoutMethodId: selectedMethod.id,
        amountPaise: requestedPaise,
        idempotencyKey,
      });
      setActiveWithdrawalId(next.activeWithdrawal?.id || null);
      setStep('STATUS');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'We could not start this transfer right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!selectedMethod) {
      setFormError('Please select a bank account or UPI ID.');
      return;
    }
    if (
      session?.mode === 'DEMO' &&
      PARTNER_ENV_CONFIG.allowDemoSandbox
    ) {
      setFormError(null);
      setDemoWithdrawalOtp('');
      setStep('CONFIRM_OTP');
      return;
    }
    await startWithdrawalRequest();
  };

  const handleVerifyDemoWithdrawalOtp = async () => {
    if (demoWithdrawalOtp !== DEMO_WITHDRAWAL_OTP) {
      setFormError('Incorrect demo code. Enter 123456 to continue.');
      return;
    }
    await startWithdrawalRequest();
  };

  const handleConfirmDemoOutcome = async (simulateFailure: boolean) => {
    if (!activeWithdrawal) {
      return;
    }
    setSubmitting(true);
    try {
      await confirmWithdrawalOutcome({
        withdrawalId: activeWithdrawal.id,
        simulateFailure,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderHeaderTitle = () => {
    switch (step) {
      case 'CHOOSE_DESTINATION':
        return 'Withdraw Money';
      case 'ADD_BANK':
        return 'Add Bank Account';
      case 'ADD_UPI':
        return 'Add UPI ID';
      case 'ENTER_AMOUNT':
        return 'Enter Amount';
      case 'REVIEW':
        return 'Check Before Withdrawing';
      case 'CONFIRM_OTP':
        return 'Confirm Withdrawal';
      case 'STATUS':
        return 'Money Transfer Status';
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleBack}>
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Back">
            <ArrowLeft size={20} color={Colors.forestDeep} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {renderHeaderTitle()}
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}>
          {/* SCREEN 1: WHERE SHOULD WE SEND YOUR MONEY? */}
          {step === 'CHOOSE_DESTINATION' && (
            <View style={styles.stack}>
              <Text style={Typography.sectionTitle}>
                Where should we send your money?
              </Text>
              <Text style={Typography.caption}>
                Choose your Bank Account or UPI ID to receive {formatPaiseToINR(availablePaise)}.
              </Text>

              {/* Bank Account Option */}
              <View style={styles.optionGroupCard}>
                <View style={styles.optionGroupHeader}>
                  <View style={styles.iconCircle}>
                    <Landmark size={18} color={Colors.forestDeep} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={Typography.cardTitle}>Bank Account</Text>
                    <Text style={Typography.caption}>
                      Money goes straight to your bank
                    </Text>
                  </View>
                </View>

                {bankMethods.map(method => {
                  const isSelected = selectedMethodId === method.id;
                  return (
                    <TouchableOpacity
                      key={method.id}
                      style={[
                        styles.savedRow,
                        isSelected && styles.savedRowSelected,
                      ]}
                      onPress={() => {
                        setSelectedMethodId(method.id);
                        setStep('ENTER_AMOUNT');
                      }}
                      accessibilityRole="button"
                      testID={`select-payout-${method.id}`}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={Typography.bodyStrong}>
                          {method.label}
                        </Text>
                        <Text style={Typography.caption}>
                          {method.maskedDetail}
                        </Text>
                      </View>
                      <StatusBadge
                        compact
                        tone="verified"
                        icon="check"
                        label="Verified"
                      />
                      <ChevronRight size={16} color={Colors.inkSubtle} />
                    </TouchableOpacity>
                  );
                })}

                <TouchableOpacity
                  style={styles.addMethodBtn}
                  onPress={() => {
                    setFormError(null);
                    setJustAddedMethod(null);
                    setStep('ADD_BANK');
                  }}
                  accessibilityRole="button"
                  testID="add-bank-btn">
                  <Plus size={16} color={Colors.forestDeep} />
                  <Text style={styles.addMethodText}>Add new bank account</Text>
                </TouchableOpacity>
              </View>

              {/* UPI ID Option */}
              <View style={styles.optionGroupCard}>
                <View style={styles.optionGroupHeader}>
                  <View style={styles.iconCircle}>
                    <Smartphone size={18} color={Colors.forestDeep} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={Typography.cardTitle}>UPI ID</Text>
                    <Text style={Typography.caption}>
                      Google Pay, PhonePe, Paytm
                    </Text>
                  </View>
                </View>

                {upiMethods.map(method => {
                  const isSelected = selectedMethodId === method.id;
                  return (
                    <TouchableOpacity
                      key={method.id}
                      style={[
                        styles.savedRow,
                        isSelected && styles.savedRowSelected,
                      ]}
                      onPress={() => {
                        setSelectedMethodId(method.id);
                        setStep('ENTER_AMOUNT');
                      }}
                      accessibilityRole="button"
                      testID={`select-payout-${method.id}`}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={Typography.bodyStrong}>
                          {method.label}
                        </Text>
                        <Text style={Typography.caption}>
                          {method.maskedDetail}
                        </Text>
                      </View>
                      <StatusBadge
                        compact
                        tone="verified"
                        icon="check"
                        label="Verified"
                      />
                      <ChevronRight size={16} color={Colors.inkSubtle} />
                    </TouchableOpacity>
                  );
                })}

                <TouchableOpacity
                  style={styles.addMethodBtn}
                  onPress={() => {
                    setFormError(null);
                    setJustAddedMethod(null);
                    setStep('ADD_UPI');
                  }}
                  accessibilityRole="button"
                  testID="add-upi-btn">
                  <Plus size={16} color={Colors.forestDeep} />
                  <Text style={styles.addMethodText}>Add new UPI ID</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ADD BANK ACCOUNT */}
          {step === 'ADD_BANK' && (
            <View style={styles.stack}>
              {justAddedMethod ? (
                <View style={styles.successBox}>
                  <CheckCircle2 size={28} color={Colors.verifiedText} />
                  <Text style={Typography.cardTitle}>
                    Bank account verified
                  </Text>
                  <Text style={Typography.body}>
                    Saved safely as {justAddedMethod.maskedDetail}
                  </Text>
                  <AtelierButton
                    label={
                      availablePaise > 0
                        ? 'Continue to withdraw'
                        : 'Done'
                    }
                    onPress={() => {
                      setJustAddedMethod(null);
                      if (availablePaise > 0) {
                        setStep('ENTER_AMOUNT');
                      } else {
                        setStep('CHOOSE_DESTINATION');
                      }
                    }}
                  />
                </View>
              ) : (
                <>
                  <Text style={Typography.caption}>
                    Enter your bank details carefully. Your account number is masked once saved.
                  </Text>

                  <View style={styles.fieldGroup}>
                    <Text style={Typography.label}>ACCOUNT HOLDER NAME</Text>
                    <TextInput
                      style={styles.input}
                      value={holderName}
                      onChangeText={setHolderName}
                      placeholder="Full name as in bank passbook"
                      placeholderTextColor={Colors.inkSubtle}
                      testID="bank-holder-input"
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={Typography.label}>ACCOUNT NUMBER</Text>
                    <TextInput
                      style={styles.input}
                      value={accountNumber}
                      onChangeText={setAccountNumber}
                      keyboardType="number-pad"
                      secureTextEntry
                      placeholder="Enter 9 to 18 digit number"
                      placeholderTextColor={Colors.inkSubtle}
                      testID="bank-acct-input"
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={Typography.label}>CONFIRM ACCOUNT NUMBER</Text>
                    <TextInput
                      style={styles.input}
                      value={confirmAccountNumber}
                      onChangeText={setConfirmAccountNumber}
                      keyboardType="number-pad"
                      placeholder="Re-enter account number"
                      placeholderTextColor={Colors.inkSubtle}
                      testID="bank-acct-confirm-input"
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={Typography.label}>IFSC CODE</Text>
                    <TextInput
                      style={styles.input}
                      value={ifscCode}
                      onChangeText={text => setIfscCode(text.toUpperCase())}
                      autoCapitalize="characters"
                      placeholder="e.g. HDFC0001234"
                      placeholderTextColor={Colors.inkSubtle}
                      testID="bank-ifsc-input"
                    />
                  </View>

                  {formError ? (
                    <View style={styles.errorBox}>
                      <AlertCircle size={16} color={Colors.dangerText} />
                      <Text style={styles.errorText}>{formError}</Text>
                    </View>
                  ) : null}

                  <AtelierButton
                    label="Verify & Save Bank Account"
                    onPress={handleSaveBank}
                    loading={submitting}
                    testID="save-bank-btn"
                  />
                </>
              )}
            </View>
          )}

          {/* ADD UPI ID */}
          {step === 'ADD_UPI' && (
            <View style={styles.stack}>
              {justAddedMethod ? (
                <View style={styles.successBox}>
                  <CheckCircle2 size={28} color={Colors.verifiedText} />
                  <Text style={Typography.cardTitle}>UPI ID verified</Text>
                  <Text style={Typography.body}>
                    Saved safely as {justAddedMethod.maskedDetail}
                  </Text>
                  <AtelierButton
                    label={
                      availablePaise > 0
                        ? 'Continue to withdraw'
                        : 'Done'
                    }
                    onPress={() => {
                      setJustAddedMethod(null);
                      if (availablePaise > 0) {
                        setStep('ENTER_AMOUNT');
                      } else {
                        setStep('CHOOSE_DESTINATION');
                      }
                    }}
                  />
                </View>
              ) : (
                <>
                  <Text style={Typography.caption}>
                    Enter the UPI ID from your Google Pay, PhonePe, or Paytm app.
                  </Text>

                  <View style={styles.fieldGroup}>
                    <Text style={Typography.label}>UPI ID</Text>
                    <TextInput
                      style={styles.input}
                      value={upiInput}
                      onChangeText={setUpiInput}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      placeholder="e.g. lakshmi@okaxis"
                      placeholderTextColor={Colors.inkSubtle}
                      testID="upi-id-input"
                    />
                  </View>

                  {formError ? (
                    <View style={styles.errorBox}>
                      <AlertCircle size={16} color={Colors.dangerText} />
                      <Text style={styles.errorText}>{formError}</Text>
                    </View>
                  ) : null}

                  <AtelierButton
                    label="Verify & Save UPI ID"
                    onPress={handleSaveUpi}
                    loading={submitting}
                    testID="save-upi-btn"
                  />
                </>
              )}
            </View>
          )}

          {/* SCREEN 2: HOW MUCH DO YOU WANT TO WITHDRAW? */}
          {step === 'ENTER_AMOUNT' && (
            <View style={styles.stack}>
              <Text style={Typography.sectionTitle}>
                How much do you want to withdraw?
              </Text>

              <View style={styles.balanceStrip}>
                <Text style={Typography.caption}>Money you can withdraw</Text>
                <Text style={styles.balanceLarge}>
                  {formatPaiseToINR(availablePaise)}
                </Text>
              </View>

              <View style={styles.amountInputWrap}>
                <Text style={styles.rupeePrefix}>₹</Text>
                <TextInput
                  style={styles.amountInput}
                  value={amountRupeesInput}
                  onChangeText={text => {
                    setFormError(null);
                    setAmountRupeesInput(text.replace(/[^0-9]/g, ''));
                  }}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.inkSubtle}
                  testID="withdraw-amount-input"
                />
                <TouchableOpacity
                  style={styles.withdrawAllBtn}
                  onPress={() => {
                    setFormError(null);
                    setAmountRupeesInput(
                      String(Math.floor(availablePaise / 100)),
                    );
                  }}
                  accessibilityRole="button"
                  testID="withdraw-all-btn">
                  <Text style={styles.withdrawAllText}>Withdraw all</Text>
                </TouchableOpacity>
              </View>

              {selectedMethod ? (
                <View style={styles.destPreviewRow}>
                  <Text style={Typography.caption}>Sending to</Text>
                  <Text style={Typography.bodyStrong}>
                    {selectedMethod.label} ({selectedMethod.maskedDetail})
                  </Text>
                </View>
              ) : null}

              {formError ? (
                <View style={styles.errorBox}>
                  <AlertCircle size={16} color={Colors.dangerText} />
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}

              <AtelierButton
                label="Continue"
                onPress={handleProceedToReview}
                disabled={availablePaise <= 0}
                testID="withdraw-continue-btn"
              />
            </View>
          )}

          {/* SCREEN 3: CHECK BEFORE WITHDRAWING */}
          {step === 'REVIEW' && (
            <View style={styles.stack}>
              <Text style={Typography.sectionTitle}>
                Check before withdrawing
              </Text>
              <Text style={Typography.caption}>
                Please confirm these details before we send your money.
              </Text>

              <View style={styles.reviewCard}>
                <View style={styles.reviewRow}>
                  <Text style={Typography.caption}>Withdrawal amount</Text>
                  <Text style={Typography.bodyStrong}>
                    {formatPaiseToINR(requestedPaise)}
                  </Text>
                </View>
                <HairlineDivider />
                <View style={styles.reviewRow}>
                  <Text style={Typography.caption}>Destination</Text>
                  <Text style={Typography.bodyStrong}>
                    {selectedMethod?.label} · {selectedMethod?.maskedDetail}
                  </Text>
                </View>
                <HairlineDivider />
                <View style={styles.reviewRow}>
                  <Text style={Typography.caption}>Applicable charges</Text>
                  <Text style={Typography.bodyStrong}>₹0</Text>
                </View>
                <HairlineDivider />
                <View style={styles.reviewRow}>
                  <Text style={Typography.bodyStrong}>
                    Final amount you will receive
                  </Text>
                  <Text style={styles.finalReceiveText}>
                    {formatPaiseToINR(requestedPaise)}
                  </Text>
                </View>
              </View>

              {formError ? (
                <View style={styles.errorBox}>
                  <AlertCircle size={16} color={Colors.dangerText} />
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}

              <AtelierButton
                label="Confirm & Withdraw Money"
                onPress={handleConfirmWithdraw}
                loading={submitting}
                testID="confirm-withdraw-btn"
              />
            </View>
          )}

          {step === 'CONFIRM_OTP' && (
            <View style={styles.stack}>
              <Text style={Typography.sectionTitle}>
                Verify this demo withdrawal
              </Text>
              <Text style={Typography.caption}>
                Enter the demo code to submit this simulated withdrawal. No real payment will be sent.
              </Text>
              <View style={styles.demoOtpBox}>
                <Text style={Typography.captionStrong}>
                  Demo OTP: {DEMO_WITHDRAWAL_OTP}
                </Text>
              </View>
              <TextInput
                style={styles.input}
                value={demoWithdrawalOtp}
                onChangeText={text => {
                  setFormError(null);
                  setDemoWithdrawalOtp(text.replace(/\D/g, '').slice(0, 6));
                }}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="Enter 6-digit demo code"
                placeholderTextColor={Colors.inkSubtle}
                accessibilityLabel="Demo withdrawal OTP"
                testID="demo-withdrawal-otp-input"
              />
              {formError ? (
                <View style={styles.errorBox}>
                  <AlertCircle size={16} color={Colors.dangerText} />
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}
              <AtelierButton
                label="Verify & Withdraw"
                onPress={handleVerifyDemoWithdrawalOtp}
                loading={submitting}
                disabled={submitting}
                testID="demo-withdrawal-otp-confirm-btn"
              />
            </View>
          )}

          {/* SCREEN 4: MONEY TRANSFER STATUS */}
          {step === 'STATUS' && activeWithdrawal && (
            <View style={styles.stack}>
              <View style={styles.statusHero}>
                {activeWithdrawal.status === 'TRANSFERRED' ? (
                  <CheckCircle2 size={38} color={Colors.verifiedText} />
                ) : activeWithdrawal.status === 'FAILED' ? (
                  <AlertCircle size={38} color={Colors.dangerText} />
                ) : (
                  <Clock size={38} color={Colors.goldDeep} />
                )}
                <Text style={styles.statusHeadline}>
                  {activeWithdrawal.status === 'TRANSFERRED'
                    ? 'Money transferred successfully'
                    : activeWithdrawal.status === 'FAILED'
                      ? 'Transfer could not be completed'
                      : 'Your money is on its way'}
                </Text>
                <Text style={styles.balanceLarge}>
                  {formatPaiseToINR(activeWithdrawal.finalAmountPaise)}
                </Text>
                <Text style={Typography.caption}>
                  To {activeWithdrawal.destinationLabel} (
                  {activeWithdrawal.destinationMasked})
                </Text>
              </View>

              {/* Step-by-step tracker */}
              <View style={styles.trackerCard}>
                <View style={styles.trackerRow}>
                  <View style={[styles.trackerDot, styles.trackerDotDone]}>
                    <Check size={12} color={Colors.inkInverse} />
                  </View>
                  <Text style={Typography.bodyStrong}>Request received</Text>
                </View>

                <View style={styles.trackerRow}>
                  <View
                    style={[
                      styles.trackerDot,
                      activeWithdrawal.status === 'FAILED'
                        ? styles.trackerDotFailed
                        : styles.trackerDotDone,
                    ]}>
                    {activeWithdrawal.status === 'PROCESSING' ? (
                      <ActivityIndicator size="small" color={Colors.inkInverse} />
                    ) : (
                      <Check size={12} color={Colors.inkInverse} />
                    )}
                  </View>
                  <Text style={Typography.bodyStrong}>Transfer processing</Text>
                </View>

                <View style={styles.trackerRow}>
                  <View
                    style={[
                      styles.trackerDot,
                      activeWithdrawal.status === 'TRANSFERRED'
                        ? styles.trackerDotDone
                        : activeWithdrawal.status === 'FAILED'
                          ? styles.trackerDotFailed
                          : styles.trackerDotIdle,
                    ]}>
                    {activeWithdrawal.status === 'TRANSFERRED' ? (
                      <Check size={12} color={Colors.inkInverse} />
                    ) : null}
                  </View>
                  <Text
                    style={
                      activeWithdrawal.status === 'TRANSFERRED'
                        ? Typography.bodyStrong
                        : Typography.caption
                    }>
                    {activeWithdrawal.status === 'FAILED'
                      ? 'Transfer could not be completed'
                      : 'Money transferred'}
                  </Text>
                </View>
              </View>

              {activeWithdrawal.status === 'FAILED' ? (
                <View style={styles.errorBox}>
                  <ShieldCheck size={18} color={Colors.dangerText} />
                  <Text style={[styles.errorText, { flex: 1 }]}>
                    {activeWithdrawal.failureReason ||
                      'Your bank could not accept this transfer right now. Your money has been safely returned to your wallet.'}
                  </Text>
                </View>
              ) : null}

              {/* Demo-only provider confirmation controls so success is NEVER faked automatically */}
              {session?.mode === 'DEMO' &&
              activeWithdrawal.status === 'PROCESSING' ? (
                <View style={styles.demoOutcomeBox}>
                  <Text style={Typography.caption}>
                    Demo mode: Wait for payment provider confirmation
                  </Text>
                  <View style={styles.demoOutcomeRow}>
                    <TouchableOpacity
                      style={styles.demoConfirmBtn}
                      onPress={() => handleConfirmDemoOutcome(false)}
                      disabled={submitting}
                      testID="demo-confirm-transfer-btn">
                      <Text style={styles.demoConfirmText}>
                        Confirm transfer received
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.demoFailBtn}
                      onPress={() => handleConfirmDemoOutcome(true)}
                      disabled={submitting}
                      testID="demo-fail-transfer-btn">
                      <Text style={styles.demoFailText}>
                        Test failed transfer
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              {activeWithdrawal.status === 'FAILED' ? (
                <AtelierButton
                  label="Try another bank or UPI"
                  onPress={() => setStep('CHOOSE_DESTINATION')}
                />
              ) : (
                <AtelierButton label="Done" onPress={onClose} />
              )}
            </View>
          )}
        </ScrollView>
        <NumericKeyboardAccessory />
        </KeyboardAvoidingView>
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
  headerTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: Colors.forestDeep,
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: MIN_TOUCH_TARGET,
  },
  scrollContent: {
    padding: Spacing.base,
    paddingBottom: Spacing.xxxl,
  },
  stack: {
    gap: Spacing.base,
  },
  optionGroupCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    ...Shadows.soft,
  },
  optionGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    minHeight: 54,
  },
  savedRowSelected: {
    borderWidth: 1.5,
    borderColor: Colors.forestDeep,
  },
  addMethodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: Radii.pill,
    backgroundColor: Colors.sagePale,
  },
  addMethodText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  fieldGroup: {
    gap: 6,
  },
  input: {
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
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerBg,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  errorText: {
    ...Typography.captionStrong,
    color: Colors.dangerText,
    flex: 1,
  },
  demoOtpBox: {
    backgroundColor: Colors.goldPale,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  successBox: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.md,
    ...Shadows.soft,
  },
  balanceStrip: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    gap: 4,
  },
  balanceLarge: {
    fontFamily: FontFamilies.serif,
    fontSize: 32,
    color: Colors.forestDeep,
  },
  amountInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    borderColor: Colors.forestDeep,
    paddingHorizontal: Spacing.base,
    minHeight: 68,
    gap: Spacing.sm,
  },
  rupeePrefix: {
    fontFamily: FontFamilies.serif,
    fontSize: 28,
    color: Colors.forestDeep,
  },
  amountInput: {
    flex: 1,
    fontFamily: FontFamilies.serif,
    fontSize: 30,
    color: Colors.forestDeep,
    paddingVertical: 8,
  },
  withdrawAllBtn: {
    backgroundColor: Colors.sagePale,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  withdrawAllText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  destPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  reviewCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.md,
    ...Shadows.soft,
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  finalReceiveText: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    color: Colors.forestDeep,
  },
  statusHero: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: 6,
    ...Shadows.soft,
  },
  statusHeadline: {
    fontFamily: FontFamilies.serif,
    fontSize: 21,
    color: Colors.forestDeep,
    textAlign: 'center',
  },
  trackerCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.md,
    ...Shadows.soft,
  },
  trackerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  trackerDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackerDotDone: {
    backgroundColor: Colors.forestDeep,
  },
  trackerDotFailed: {
    backgroundColor: Colors.dangerText,
  },
  trackerDotIdle: {
    backgroundColor: Colors.ivoryWarm,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  demoOutcomeBox: {
    backgroundColor: Colors.goldPale,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  demoOutcomeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  demoConfirmBtn: {
    flex: 1,
    backgroundColor: Colors.forestDeep,
    borderRadius: Radii.pill,
    paddingVertical: 10,
    alignItems: 'center',
  },
  demoConfirmText: {
    ...Typography.captionStrong,
    color: Colors.inkInverse,
  },
  demoFailBtn: {
    flex: 1,
    backgroundColor: Colors.dangerBg,
    borderRadius: Radii.pill,
    paddingVertical: 10,
    alignItems: 'center',
  },
  demoFailText: {
    ...Typography.captionStrong,
    color: Colors.dangerText,
  },
});
