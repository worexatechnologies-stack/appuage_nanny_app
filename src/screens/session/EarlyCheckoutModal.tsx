import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';
import { AtelierButton, SelectionChip, StatusBadge } from '../../components/ui';
import {
  EARLY_CHECKOUT_REASONS,
  EarlyCheckoutReason,
  EarlyCheckoutRequestState,
  ReplacementCandidate,
} from '../../types/earlyCheckout';

interface EarlyCheckoutModalProps {
  visible: boolean;
  bookingId: string;
  bookingReference: string;
  customerFirstName: string;
  requestState: EarlyCheckoutRequestState | null;
  onUpdateRequestState: (next: EarlyCheckoutRequestState | null) => void;
  onNotifyParent: (message: string) => Promise<void>;
  onCompleteOriginalCheckout: () => Promise<void>;
  onClose: () => void;
}

const formatCountdown = (msRemaining: number) => {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const nowLabel = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const CANDIDATE_POOL: ReplacementCandidate = {
  id: 'rep-nanny-1',
  fullName: 'Ananya Sharma',
  experienceYears: 4,
  skills: ['Infant Care', 'First Aid', 'Meal Prep'],
  verificationStatus: 'Verified Partner',
  distanceKm: 2.1,
  etaMinutes: 16,
  phone: '+91 98450 11223',
};

export const EarlyCheckoutModal: React.FC<EarlyCheckoutModalProps> = ({
  visible,
  bookingId,
  bookingReference,
  customerFirstName,
  requestState,
  onUpdateRequestState,
  onNotifyParent,
  onCompleteOriginalCheckout,
  onClose,
}) => {
  const [reason, setReason] = useState<EarlyCheckoutReason>('Medical Emergency');
  const [explanation, setExplanation] = useState('');
  const [departureTime, setDepartureTime] = useState('');
  const [canSupervise, setCanSupervise] = useState(true);
  const [attachmentNote, setAttachmentNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible || !requestState?.searchDeadlineMs) {
      return;
    }
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [visible, requestState?.searchDeadlineMs]);

  const handleSubmitRequest = async () => {
    if (reason === 'Other' && explanation.trim().length < 5) {
      setFormError('Please provide a detailed explanation for "Other".');
      return;
    }
    if (!departureTime.trim()) {
      setFormError('Please enter your requested departure time.');
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      const timeStr = nowLabel();
      const next: EarlyCheckoutRequestState = {
        requestId: `EC-${Date.now().toString().slice(-6)}`,
        bookingId,
        reason,
        explanation: explanation.trim() || `${reason} reported by nanny.`,
        requestedDepartureTime: departureTime.trim(),
        canSuperviseUntilArrival: canSupervise,
        attachmentNote: attachmentNote.trim() || undefined,
        submittedAtIso: new Date().toISOString(),
        stage1Status: 'AWAITING_PARENT_APPROVAL',
        stage2Status: 'IDLE',
        contactedCount: 0,
        responsesCount: 0,
        stage3Status: 'IDLE',
        identityVerified: false,
        parentHandoverApproved: false,
        activityLog: [
          {
            id: `log-${Date.now()}`,
            title: 'Early checkout requested',
            detail: `Reason: ${reason} · Requested departure: ${departureTime.trim()}`,
            timestamp: timeStr,
          },
        ],
      };
      onUpdateRequestState(next);
      await onNotifyParent(
        `Your nanny has requested an early checkout (${reason}). Please review and approve or reject.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const appendLog = (
    state: EarlyCheckoutRequestState,
    title: string,
    detail: string,
  ) => [
    {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      detail,
      timestamp: nowLabel(),
    },
    ...state.activityLog,
  ];

  const handleParentApprove = async () => {
    if (!requestState) return;
    const deadline = Date.now() + 20 * 60 * 1000;
    const next: EarlyCheckoutRequestState = {
      ...requestState,
      stage1Status: 'APPROVED',
      stage1UpdatedAt: nowLabel(),
      stage2Status: 'REQUESTS_SENT',
      searchDeadlineMs: deadline,
      contactedCount: 6,
      responsesCount: 0,
      activityLog: appendLog(
        requestState,
        'Parent approved early checkout',
        '20-minute urgent replacement search started · 6 nearby verified nannies contacted',
      ),
    };
    onUpdateRequestState(next);
    await onNotifyParent(
      'Early checkout approved. URGENT – EMERGENCY REPLACEMENT requests sent to 6 nearby verified nannies.',
    );
  };

  const handleParentReject = async () => {
    if (!requestState) return;
    const next: EarlyCheckoutRequestState = {
      ...requestState,
      stage1Status: 'REJECTED',
      stage1UpdatedAt: nowLabel(),
      activityLog: appendLog(
        requestState,
        'Parent rejected early checkout',
        'Current booking remains active',
      ),
    };
    onUpdateRequestState(next);
    await onNotifyParent('Early checkout request was declined. Session continues.');
  };

  const handleSimulateReplacementAccept = async () => {
    if (!requestState) return;
    const next: EarlyCheckoutRequestState = {
      ...requestState,
      stage2Status: 'PARENT_CONFIRMATION_PENDING',
      responsesCount: 1,
      proposedReplacement: CANDIDATE_POOL,
      activityLog: appendLog(
        requestState,
        'Replacement nanny accepted',
        `${CANDIDATE_POOL.fullName} (${CANDIDATE_POOL.experienceYears} yrs exp, ${CANDIDATE_POOL.distanceKm} km away) awaiting parent confirmation`,
      ),
    };
    onUpdateRequestState(next);
    await onNotifyParent(
      `A replacement nanny (${CANDIDATE_POOL.fullName}) has accepted. Please review and confirm.`,
    );
  };

  const handleParentConfirmReplacement = async () => {
    if (!requestState) return;
    const next: EarlyCheckoutRequestState = {
      ...requestState,
      stage2Status: 'REPLACEMENT_CONFIRMED',
      stage3Status: 'AWAITING_ARRIVAL',
      activityLog: appendLog(
        requestState,
        'Replacement nanny confirmed',
        'Safe Handover Stage 3 initiated · Replacement nanny is on the way',
      ),
    };
    onUpdateRequestState(next);
    await onNotifyParent('Your replacement nanny is confirmed and on the way.');
  };

  const handleAdvanceHandover = async () => {
    if (!requestState) return;
    if (requestState.stage3Status === 'AWAITING_ARRIVAL') {
      const next: EarlyCheckoutRequestState = {
        ...requestState,
        stage3Status: 'REPLACEMENT_ARRIVED',
        replacementArrivalAt: nowLabel(),
        activityLog: appendLog(
          requestState,
          'Replacement nanny arrived',
          'Parent notified of arrival at booking location',
        ),
      };
      onUpdateRequestState(next);
      await onNotifyParent('Your replacement nanny has arrived.');
    } else if (requestState.stage3Status === 'REPLACEMENT_ARRIVED') {
      const next: EarlyCheckoutRequestState = {
        ...requestState,
        stage3Status: 'IDENTITY_VERIFIED',
        identityVerified: true,
        activityLog: appendLog(
          requestState,
          'Replacement identity verified',
          'Verified Partner ID matched before handover',
        ),
      };
      onUpdateRequestState(next);
      await onNotifyParent('Replacement nanny identity verified.');
    } else if (requestState.stage3Status === 'IDENTITY_VERIFIED') {
      setBusy(true);
      try {
        const timeStr = nowLabel();
        const next: EarlyCheckoutRequestState = {
          ...requestState,
          stage3Status: 'HANDOVER_COMPLETED',
          parentHandoverApproved: true,
          originalCheckoutAt: timeStr,
          replacementCheckInAt: timeStr,
          activityLog: appendLog(
            requestState,
            'Safe handover completed',
            'Original nanny checked out · Replacement nanny checked in',
          ),
        };
        onUpdateRequestState(next);
        await onNotifyParent(
          'Safe handover completed. Original nanny checked out and replacement nanny started the session.',
        );
        await onCompleteOriginalCheckout();
        onClose();
      } finally {
        setBusy(false);
      }
    }
  };

  const remainingSearchMs = requestState?.searchDeadlineMs
    ? Math.max(0, requestState.searchDeadlineMs - nowMs)
    : 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {requestState ? 'Early Checkout & Replacement' : 'Request Early Checkout'}
            </Text>
            <Text style={Typography.caption}>
              {bookingReference} · {customerFirstName}
            </Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X size={20} color={Colors.midnightNavy} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {!requestState ? (
            <View style={styles.stack}>
              <View style={styles.safetyBanner}>
                <AlertTriangle size={18} color={Colors.dangerText} />
                <Text style={[Typography.captionStrong, { flex: 1, color: Colors.dangerText }]}>
                  Child Safety Rule: Do not leave the child unattended. Submitting this request notifies the parent for approval and does not end your session.
                </Text>
              </View>

              <Text style={Typography.label}>REASON FOR LEAVING EARLY</Text>
              <View style={styles.chipWrap}>
                {EARLY_CHECKOUT_REASONS.map(r => (
                  <SelectionChip
                    key={r}
                    label={r}
                    selected={reason === r}
                    onPress={() => setReason(r)}
                  />
                ))}
              </View>

              <Text style={Typography.label}>DETAILED EXPLANATION</Text>
              <TextInput
                style={styles.textArea}
                value={explanation}
                onChangeText={setExplanation}
                multiline
                placeholder="Explain your situation clearly for the parent..."
                placeholderTextColor={Colors.inkSubtle}
              />

              <Text style={Typography.label}>REQUESTED DEPARTURE TIME</Text>
              <TextInput
                style={styles.input}
                value={departureTime}
                onChangeText={setDepartureTime}
                placeholder="e.g. 04:30 PM"
                placeholderTextColor={Colors.inkSubtle}
              />

              <View style={styles.switchRow}>
                <Text style={[Typography.bodyStrong, { flex: 1 }]}>
                  Can you continue caring for the child until replacement arrives?
                </Text>
                <Switch
                  value={canSupervise}
                  onValueChange={setCanSupervise}
                  trackColor={{ false: Colors.coolSilver, true: Colors.forestDeep }}
                />
              </View>

              <Text style={Typography.label}>OPTIONAL SUPPORTING NOTE / ATTACHMENT</Text>
              <TextInput
                style={styles.input}
                value={attachmentNote}
                onChangeText={setAttachmentNote}
                placeholder="Optional document or reference note"
                placeholderTextColor={Colors.inkSubtle}
              />

              {formError ? (
                <Text style={[Typography.caption, { color: Colors.dangerText }]}>
                  {formError}
                </Text>
              ) : null}

              <AtelierButton
                label="Submit Early Checkout Request"
                onPress={handleSubmitRequest}
                loading={busy}
              />
            </View>
          ) : (
            <View style={styles.stack}>
              {/* STAGE 1 */}
              <View style={styles.stageCard}>
                <View style={styles.stageHeader}>
                  <Text style={Typography.label}>STAGE 1 · PARENT APPROVAL</Text>
                  <StatusBadge
                    compact
                    tone={
                      requestState.stage1Status === 'APPROVED'
                        ? 'verified'
                        : requestState.stage1Status === 'REJECTED'
                          ? 'danger'
                          : 'gold'
                    }
                    label={requestState.stage1Status.replace(/_/g, ' ')}
                  />
                </View>
                <Text style={Typography.bodyStrong}>
                  Reason: {requestState.reason} ({requestState.requestedDepartureTime})
                </Text>
                <Text style={Typography.caption}>{requestState.explanation}</Text>
                {requestState.stage1Status === 'AWAITING_PARENT_APPROVAL' ? (
                  <View style={styles.actionRow}>
                    <AtelierButton
                      label="Approve & Find Replacement"
                      onPress={handleParentApprove}
                    />
                    <AtelierButton
                      label="Reject Early Checkout"
                      variant="secondary"
                      onPress={handleParentReject}
                    />
                  </View>
                ) : null}
              </View>

              {/* STAGE 2 */}
              {requestState.stage1Status === 'APPROVED' ? (
                <View style={styles.stageCard}>
                  <View style={styles.stageHeader}>
                    <Text style={Typography.label}>STAGE 2 · REPLACEMENT ASSIGNMENT</Text>
                    <StatusBadge
                      compact
                      tone={
                        requestState.stage2Status === 'REPLACEMENT_CONFIRMED'
                          ? 'verified'
                          : 'gold'
                      }
                      label={requestState.stage2Status.replace(/_/g, ' ')}
                    />
                  </View>
                  <View style={styles.timerRow}>
                    <Clock size={16} color={Colors.forestDeep} />
                    <Text style={Typography.bodyStrong}>
                      20-Min Target: {formatCountdown(remainingSearchMs)}
                    </Text>
                  </View>
                  <Text style={Typography.caption}>
                    Contacted: {requestState.contactedCount} verified nannies · Responses:{' '}
                    {requestState.responsesCount}
                  </Text>

                  {requestState.stage2Status === 'REQUESTS_SENT' ? (
                    <AtelierButton
                      label="Simulate Replacement Nanny Acceptance"
                      variant="secondary"
                      onPress={handleSimulateReplacementAccept}
                    />
                  ) : null}

                  {requestState.proposedReplacement &&
                  requestState.stage2Status === 'PARENT_CONFIRMATION_PENDING' ? (
                    <View style={styles.candidateBox}>
                      <View style={styles.stageHeader}>
                        <UserCheck size={18} color={Colors.forestDeep} />
                        <Text style={[Typography.cardTitle, { flex: 1 }]}>
                          {requestState.proposedReplacement.fullName}
                        </Text>
                        <StatusBadge compact tone="verified" label="Verified" />
                      </View>
                      <Text style={Typography.caption}>
                        {requestState.proposedReplacement.experienceYears} yrs exp ·{' '}
                        {requestState.proposedReplacement.distanceKm} km away · ETA{' '}
                        {requestState.proposedReplacement.etaMinutes} mins
                      </Text>
                      <AtelierButton
                        label="Confirm Replacement Nanny"
                        onPress={handleParentConfirmReplacement}
                      />
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* STAGE 3 */}
              {requestState.stage2Status === 'REPLACEMENT_CONFIRMED' ? (
                <View style={styles.stageCard}>
                  <View style={styles.stageHeader}>
                    <Text style={Typography.label}>STAGE 3 · SAFE HANDOVER</Text>
                    <StatusBadge
                      compact
                      tone={
                        requestState.stage3Status === 'HANDOVER_COMPLETED'
                          ? 'verified'
                          : 'gold'
                      }
                      label={requestState.stage3Status.replace(/_/g, ' ')}
                    />
                  </View>
                  <Text style={Typography.caption}>
                    Replacement must arrive, verify identity, and complete handover before you check out.
                  </Text>
                  {requestState.stage3Status !== 'HANDOVER_COMPLETED' ? (
                    <AtelierButton
                      label={
                        requestState.stage3Status === 'AWAITING_ARRIVAL'
                          ? 'Mark Replacement Arrived'
                          : requestState.stage3Status === 'REPLACEMENT_ARRIVED'
                            ? 'Verify Replacement Identity'
                            : 'Confirm Safe Handover & Check Out'
                      }
                      onPress={handleAdvanceHandover}
                      loading={busy}
                    />
                  ) : null}
                </View>
              ) : null}

              {/* ACTIVITY LOG */}
              <View style={styles.stageCard}>
                <Text style={Typography.label}>ACTIVITY HISTORY</Text>
                {requestState.activityLog.map(item => (
                  <View key={item.id} style={styles.logRow}>
                    <CheckCircle2 size={15} color={Colors.forestDeep} />
                    <View style={{ flex: 1 }}>
                      <Text style={Typography.bodyStrong}>{item.title}</Text>
                      <Text style={Typography.caption}>{item.detail}</Text>
                    </View>
                    <Text style={Typography.caption}>{item.timestamp}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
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
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.coolSilver,
  },
  headerTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: Colors.midnightNavy,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softAqua,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  stack: {
    gap: Spacing.md,
  },
  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.dangerBg,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.dangerText,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    color: Colors.midnightNavy,
    backgroundColor: Colors.surface,
  },
  textArea: {
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: 88,
    textAlignVertical: 'top',
    color: Colors.midnightNavy,
    backgroundColor: Colors.surface,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  stageCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  stageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  actionRow: {
    gap: Spacing.xs,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  candidateBox: {
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
});
