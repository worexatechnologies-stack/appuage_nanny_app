import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Baby,
  Check,
  Clock,
  Lock,
  MapPin,
  Phone,
  ShieldCheck,
  Timer,
  X,
} from 'lucide-react-native';
import {
  Colors,
  MIN_TOUCH_TARGET,
  Radii,
  Spacing,
  Typography,
} from '../../theme';
import {
  AtelierButton,
  AtelierTextInput,
  BottomSheetModal,
  ExpandableSection,
  StatusBadge,
} from '../ui';
import {
  ENQUIRY_RESPONSE_TEMPLATES,
  NOT_INTERESTED_REASONS,
} from '../../data/constants';
import { CustomerEnquiry } from '../../types/domain';
import { formatApproximateZone } from '../../utils/formatting';
import { usePartner } from '../../context/PartnerContext';
import { getRequestMatchSummary } from '../../data/frontendPreviewData';

interface EnquiryDetailModalProps {
  enquiry: CustomerEnquiry | null;
  visible: boolean;
  isBusy: boolean;
  onClose: () => void;
  onExpressInterest: (enquiryId: string, note?: string) => Promise<void>;
  onRespond: (enquiryId: string, note: string) => Promise<void>;
  onNotInterested: (enquiryId: string, reason: string) => Promise<void>;
}

export const EnquiryDetailModal: React.FC<EnquiryDetailModalProps> = ({
  enquiry,
  visible,
  isBusy,
  onClose,
  onExpressInterest,
  onRespond,
  onNotInterested,
}) => {
  const { profile } = usePartner();
  const [respondSheetOpen, setRespondSheetOpen] = useState(false);
  const [notInterestedSheetOpen, setNotInterestedSheetOpen] = useState(false);
  const [responseNote, setResponseNote] = useState(
    ENQUIRY_RESPONSE_TEMPLATES[0],
  );
  const [selectedDeclineReason, setSelectedDeclineReason] = useState(
    NOT_INTERESTED_REASONS[0],
  );

  if (!enquiry) {
    return null;
  }

  const isClosed = enquiry.status === 'CLOSED';
  const isNew = enquiry.status === 'NEW';
  const isInterested = enquiry.status === 'INTERESTED';
  const matchSummary = getRequestMatchSummary(profile, enquiry);

  const statusTone =
    enquiry.status === 'RESPONDED'
      ? 'verified'
      : enquiry.status === 'INTERESTED'
        ? 'active'
        : enquiry.status === 'CLOSED'
          ? 'neutral'
          : 'gold';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <SafeAreaView style={styles.root}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Text style={Typography.label}>{enquiry.enquiryNumber}</Text>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close enquiry details">
            <X size={20} color={Colors.forestDeep} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.badgeRow}>
            {enquiry.verifiedFamily ? (
              <StatusBadge
                compact
                tone="verified"
                icon="shield"
                label="Verified Family"
              />
            ) : null}
            <StatusBadge
              compact
              tone={statusTone}
              icon={isClosed ? 'cancel' : 'sparkle'}
              label={
                enquiry.status === 'NEW'
                  ? 'New Enquiry'
                  : enquiry.status === 'INTERESTED'
                    ? 'Interest Sent'
                    : enquiry.status === 'RESPONDED'
                      ? 'Responded'
                      : 'Closed'
              }
            />
          </View>

          <Text style={Typography.screenTitle}>{enquiry.careCategory}</Text>
          <Text style={Typography.body}>{enquiry.shortSummary}</Text>

          {/* Structured 2x2 Key Bento */}
          <View style={styles.grid}>
            <View style={styles.cell}>
              <Clock size={16} color={Colors.sageDeep} />
              <Text style={Typography.label}>SCHEDULE</Text>
              <Text style={Typography.bodyStrong}>{enquiry.dateText}</Text>
              <Text style={Typography.caption}>{enquiry.timeText}</Text>
            </View>

            <View style={styles.cell}>
              <Timer size={16} color={Colors.sageDeep} />
              <Text style={Typography.label}>DURATION</Text>
              <Text style={Typography.bodyStrong}>{enquiry.durationLabel}</Text>
              <Text style={Typography.caption}>
                {enquiry.preferredCareTags.join(' · ')}
              </Text>
            </View>

            <View style={styles.cell}>
              <MapPin size={16} color={Colors.sageDeep} />
              <Text style={Typography.label}>LOCALITY</Text>
              <Text style={Typography.bodyStrong}>
                {enquiry.addressAuthorized
                  ? enquiry.approximateLocality
                  : formatApproximateZone(
                      enquiry.approximateLocality,
                      enquiry.distanceKm,
                    )}
              </Text>
            </View>

            <View style={styles.cell}>
              <Baby size={16} color={Colors.sageDeep} />
              <Text style={Typography.label}>CHILD AGE</Text>
              <Text style={Typography.bodyStrong}>{enquiry.childAgeGroup}</Text>
            </View>
          </View>

          <View style={styles.matchCard}>
            <View style={styles.matchHeader}>
              <View style={{ flex: 1 }}>
                <Text style={Typography.label}>FRONTEND MATCH PREVIEW</Text>
                <Text style={Typography.bodyStrong}>{matchSummary.level}</Text>
              </View>
              <ShieldCheck size={18} color={Colors.forestDeep} />
            </View>
            {matchSummary.reasons.map(reason => (
              <View key={reason} style={styles.matchReason}>
                <Check size={12} color={Colors.forestDeep} />
                <Text style={[Typography.caption, { flex: 1 }]}>{reason}</Text>
              </View>
            ))}
            <Text style={Typography.caption}>
              Local preview only · {matchSummary.evaluated} profile factors evaluated
            </Text>
          </View>

          {/* Requirement Tags */}
          <View style={styles.section}>
            <Text style={Typography.label}>CARE REQUIREMENTS</Text>
            <View style={styles.tagsWrap}>
              {enquiry.requirementTags.map(tag => (
                <View key={tag} style={styles.tagPill}>
                  <Check size={13} color={Colors.verifiedText} />
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Customer Preferences */}
          <View style={styles.section}>
            <Text style={Typography.label}>FAMILY PREFERENCES</Text>
            <View style={styles.prefList}>
              {enquiry.customerPreferences.map((pref, i) => (
                <View key={i} style={styles.prefRow}>
                  <ShieldCheck size={15} color={Colors.sageDeep} />
                  <Text style={[Typography.body, { flex: 1 }]}>{pref}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Expandable Secondary Info */}
          {enquiry.notes ? (
            <ExpandableSection title="Additional notes">
              <Text style={Typography.body}>{enquiry.notes}</Text>
            </ExpandableSection>
          ) : null}

          <ExpandableSection
            title={
              enquiry.addressAuthorized
                ? 'Authorized residence & contact'
                : 'Location & privacy protection'
            }
            subtitle={
              enquiry.addressAuthorized
                ? enquiry.familyFirstNames || 'Authorized contact ready'
                : 'Exact street address stays hidden until confirmed'
            }>
            {enquiry.addressAuthorized ? (
              <View style={{ gap: 6 }}>
                <Text style={Typography.bodyStrong}>
                  {enquiry.familyFirstNames}
                </Text>
                <Text style={Typography.body}>{enquiry.exactAddress}</Text>
                {enquiry.familyContactPhone ? (
                  <View style={styles.phoneInline}>
                    <Phone size={14} color={Colors.forestDeep} />
                    <Text style={Typography.bodyStrong}>
                      {enquiry.familyContactPhone}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.privacyRow}>
                <Lock size={14} color={Colors.sageDeep} />
                <Text style={[Typography.caption, { flex: 1 }]}>
                  Your exact residence details and direct contact share only when a family confirms your response.
                </Text>
              </View>
            )}
          </ExpandableSection>

          {enquiry.partnerResponseNote ? (
            <View style={styles.responseEcho}>
              <Text style={Typography.label}>YOUR RESPONSE</Text>
              <Text style={Typography.bodyStrong}>
                “{enquiry.partnerResponseNote}”
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Thumb-Reachable Bottom Action Bar */}
        {isNew || isInterested ? (
          <View style={styles.footer}>
            <AtelierButton
              label="Not Interested"
              variant="ghost"
              onPress={() => setNotInterestedSheetOpen(true)}
              disabled={isBusy}
              style={{ flex: 0.85 }}
            />
            <AtelierButton
              label={isNew ? 'Express Interest' : 'Update Response'}
              onPress={() => setRespondSheetOpen(true)}
              loading={isBusy}
              style={{ flex: 1.45 }}
              testID="enquiry-respond-cta"
            />
          </View>
        ) : null}

        {/* Respond / Express Interest Confirmation Sheet */}
        <BottomSheetModal
          visible={respondSheetOpen}
          onClose={() => setRespondSheetOpen(false)}
          title={isNew ? 'Express Interest' : 'Send Response'}>
          <Text style={Typography.body}>
            Share a short note with this family alongside your verified profile.
          </Text>

          <View style={styles.templateList}>
            {ENQUIRY_RESPONSE_TEMPLATES.map(tmpl => {
              const active = responseNote === tmpl;
              return (
                <TouchableOpacity
                  key={tmpl}
                  style={[styles.optionRow, active && styles.optionRowActive]}
                  onPress={() => setResponseNote(tmpl)}>
                  <Text style={[Typography.captionStrong, { flex: 1 }]}>
                    {tmpl}
                  </Text>
                  {active ? (
                    <Check size={16} color={Colors.forestDeep} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>

          <AtelierTextInput
            value={responseNote}
            onChangeText={setResponseNote}
            placeholder="Write a brief note..."
            maxLength={140}
          />

          <AtelierButton
            label={isNew ? 'Confirm Interest' : 'Send Response'}
            loading={isBusy}
            onPress={async () => {
              setRespondSheetOpen(false);
              if (isNew) {
                await onExpressInterest(enquiry.id, responseNote);
              } else {
                await onRespond(enquiry.id, responseNote);
              }
            }}
          />
        </BottomSheetModal>

        {/* Not Interested Reason Sheet */}
        <BottomSheetModal
          visible={notInterestedSheetOpen}
          onClose={() => setNotInterestedSheetOpen(false)}
          title="Not Interested?">
          <View style={styles.templateList}>
            {NOT_INTERESTED_REASONS.map(reason => {
              const active = selectedDeclineReason === reason;
              return (
                <TouchableOpacity
                  key={reason}
                  style={[styles.optionRow, active && styles.optionRowActive]}
                  onPress={() => setSelectedDeclineReason(reason)}>
                  <Text style={[Typography.body, { flex: 1 }]}>{reason}</Text>
                  {active ? (
                    <Check size={16} color={Colors.forestDeep} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>

          <AtelierButton
            label="Confirm"
            variant="danger"
            loading={isBusy}
            onPress={async () => {
              setNotInterestedSheetOpen(false);
              await onNotInterested(enquiry.id, selectedDeclineReason);
            }}
          />
        </BottomSheetModal>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  closeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xxl,
    gap: Spacing.base,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  cell: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: 3,
  },
  section: {
    gap: Spacing.sm,
  },
  matchCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: 7,
  },
  matchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  matchReason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.sagePale,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tagText: {
    ...Typography.captionStrong,
    color: Colors.verifiedText,
  },
  prefList: {
    gap: 8,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  phoneInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  responseEcho: {
    backgroundColor: Colors.sagePale,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    gap: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.base,
    backgroundColor: Colors.ivory,
    borderTopWidth: StyleSheet.hairlineWidth || 1,
    borderTopColor: Colors.borderSubtle,
  },
  templateList: {
    gap: 8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.md,
    padding: Spacing.md,
    minHeight: MIN_TOUCH_TARGET,
  },
  optionRowActive: {
    backgroundColor: Colors.sagePale,
  },
});
