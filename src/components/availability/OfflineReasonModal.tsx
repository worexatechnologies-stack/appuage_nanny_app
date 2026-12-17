import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Clock, X } from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';
import { OFFLINE_REASON_OPTIONS, OfflineReasonOption } from '../../types/domain';
import { AtelierButton, AtelierTextInput } from '../ui';

interface OfflineReasonModalProps {
  visible: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (reason: OfflineReasonOption, note?: string) => Promise<void> | void;
}

const MAX_NOTE_LENGTH = 200;

export const OfflineReasonModal: React.FC<OfflineReasonModalProps> = ({
  visible,
  loading = false,
  onCancel,
  onConfirm,
}) => {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'select' | 'confirm'>('select');
  const [selectedReason, setSelectedReason] =
    useState<OfflineReasonOption | null>(null);
  const [note, setNote] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setStep('select');
      setSelectedReason(null);
      setNote('');
      setErrorText(null);
    }
  }, [visible]);

  const handleReview = () => {
    if (!selectedReason) {
      setErrorText('Please select a reason for going offline.');
      return;
    }
    if (selectedReason === 'Other' && note.trim().length < 3) {
      setErrorText('Please provide a brief explanation when selecting Other.');
      return;
    }
    setErrorText(null);
    setStep('confirm');
  };

  const handleConfirmOffline = async () => {
    if (!selectedReason) {
      return;
    }
    await onConfirm(selectedReason, note.trim() || undefined);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onCancel}
          accessibilityLabel="Cancel going offline"
        />

        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom + 14, Spacing.lg) },
          ]}>
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <View style={styles.iconBadge}>
              <Clock size={18} color={Colors.forestDeep} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={Typography.sectionTitle}>
                {step === 'select'
                  ? 'Why are you going offline?'
                  : 'Confirm going offline'}
              </Text>
              <Text style={Typography.caption}>
                {step === 'select'
                  ? 'Select one primary reason before pausing new requests.'
                  : 'Review your reason before switching availability to Offline.'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onCancel}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close offline reason">
              <X size={18} color={Colors.inkSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {step === 'select' ? (
              <>
                <View style={styles.reasonsList}>
                  {OFFLINE_REASON_OPTIONS.map(reason => {
                    const selected = selectedReason === reason;
                    return (
                      <TouchableOpacity
                        key={reason}
                        style={[
                          styles.reasonRow,
                          selected && styles.reasonRowSelected,
                        ]}
                        onPress={() => {
                          setSelectedReason(reason);
                          setErrorText(null);
                        }}
                        activeOpacity={0.82}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        testID={`offline-reason-${reason}`}>
                        <Text
                          style={[
                            styles.reasonLabel,
                            selected && styles.reasonLabelSelected,
                          ]}>
                          {reason}
                        </Text>
                        <View
                          style={[
                            styles.radioCircle,
                            selected && styles.radioCircleSelected,
                          ]}>
                          {selected ? (
                            <Check
                              size={13}
                              color={Colors.inkInverse}
                              strokeWidth={2.6}
                            />
                          ) : null}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <AtelierTextInput
                  label={
                    selectedReason === 'Other'
                      ? 'EXPLANATION *'
                      : 'ADDITIONAL NOTE (OPTIONAL)'
                  }
                  helperRight={`${note.length} / ${MAX_NOTE_LENGTH}`}
                  value={note}
                  onChangeText={t => {
                    setNote(t);
                    setErrorText(null);
                  }}
                  placeholder={
                    selectedReason === 'Other'
                      ? 'Please explain why you are going offline...'
                      : 'Add any brief details (optional)...'
                  }
                  multiline
                  maxLength={MAX_NOTE_LENGTH}
                  error={errorText || undefined}
                  testID="offline-reason-note-input"
                />
              </>
            ) : (
              <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <Text style={Typography.label}>SELECTED REASON</Text>
                  <Text style={Typography.bodyStrong}>{selectedReason}</Text>
                </View>
                {note.trim() ? (
                  <View style={styles.summaryRow}>
                    <Text style={Typography.label}>ADDITIONAL NOTE</Text>
                    <Text style={Typography.body}>{note.trim()}</Text>
                  </View>
                ) : null}
                <Text style={Typography.caption}>
                  You will stop receiving new booking requests until you switch back to Online.
                </Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footerRow}>
            <AtelierButton
              label={step === 'confirm' ? 'Back' : 'Cancel'}
              variant="secondary"
              onPress={step === 'confirm' ? () => setStep('select') : onCancel}
              disabled={loading}
              style={{ flex: 0.85 }}
              testID="offline-reason-cancel-btn"
            />
            {step === 'select' ? (
              <AtelierButton
                label="Continue"
                onPress={handleReview}
                style={{ flex: 1.15 }}
                testID="offline-reason-continue-btn"
              />
            ) : (
              <AtelierButton
                label="Confirm Offline"
                onPress={handleConfirmOffline}
                loading={loading}
                style={{ flex: 1.15 }}
                testID="offline-reason-confirm-btn"
              />
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(38, 49, 47, 0.45)',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
    maxHeight: '86%',
    ...Shadows.elevated,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.softAqua,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    maxHeight: 390,
  },
  scrollContent: {
    gap: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  reasonsList: {
    gap: Spacing.xs,
  },
  reasonRow: {
    minHeight: MIN_TOUCH_TARGET - 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radii.md,
    backgroundColor: Colors.ivoryWarm,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  reasonRowSelected: {
    backgroundColor: Colors.softAqua,
    borderColor: Colors.forest,
  },
  reasonLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14.5,
    color: Colors.inkPrimary,
  },
  reasonLabelSelected: {
    fontWeight: '700',
    color: Colors.forestDeep,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    backgroundColor: Colors.forest,
    borderColor: Colors.forest,
  },
  summaryCard: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.base,
    gap: Spacing.md,
  },
  summaryRow: {
    gap: 4,
  },
  footerRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
});
