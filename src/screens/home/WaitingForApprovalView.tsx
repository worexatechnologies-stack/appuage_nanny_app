import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check, Clock, FileText, Info, ShieldCheck } from 'lucide-react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { GentleEntrance } from '../../components/ui';
import { Colors, FontFamilies, Radii, Shadows, Spacing } from '../../theme';

interface WaitingForApprovalViewProps {
  onOpenVerification?: () => void;
  statusLabel?: string;
}

export const WaitingForApprovalView: React.FC<WaitingForApprovalViewProps> = ({
  onOpenVerification,
  statusLabel = 'PENDING REVIEW',
}) => {
  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}>
      <GentleEntrance style={styles.container}>
        {/* Hero Illustration */}
        <View style={styles.illustrationWrap}>
          <Svg width={220} height={150} viewBox="0 0 220 150">
            <Circle cx={110} cy={80} r={68} fill="#E7EFEB" />
            {/* Clock */}
            <Circle
              cx={150}
              cy={48}
              r={24}
              fill="#FFFFFF"
              stroke="#557F73"
              strokeWidth={4}
            />
            <Path
              d="M150 36 V48 L158 53"
              stroke="#557F73"
              strokeWidth={3}
              strokeLinecap="round"
              fill="none"
            />
            {/* Nanny silhouette */}
            <Circle cx={88} cy={52} r={18} fill="#F5C6A5" />
            <Path
              d="M68 48 C68 32 108 32 108 48 C108 40 68 40 68 48 Z"
              fill="#3B2314"
            />
            <Path
              d="M58 122 C58 90 118 90 118 122 Z"
              fill="#557F73"
            />
            {/* Checklist */}
            <Rect
              x={124}
              y={76}
              width={48}
              height={58}
              rx={8}
              fill="#FFFFFF"
              stroke="#E2E5E1"
              strokeWidth={2}
            />
            <Circle cx={136} cy={92} r={5} fill="#2E7D32" />
            <Path
              d="M145 92 H164 M145 106 H164 M145 120 H164"
              stroke="#B0A4A7"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <Circle cx={136} cy={106} r={5} fill="#2E7D32" />
            <Circle cx={136} cy={120} r={5} fill="#2E7D32" />
          </Svg>
        </View>

        {/* Status Pill */}
        <View style={styles.statusPill}>
          <Check size={14} color="#FFFFFF" />
          <Text style={styles.statusPillText}>{statusLabel}</Text>
        </View>

        {/* Main Card */}
        <View style={styles.mainCard}>
          <Text style={styles.heading}>Waiting for Approval</Text>
          <Text style={styles.bodyText}>
            Submitted for review. Your documents and profile have been submitted
            successfully. Our admin team is reviewing your application and will
            notify you once verification is complete.
          </Text>
        </View>

        {/* 3-Step Progress Tracker */}
        <View style={styles.trackerRow}>
          <View style={styles.trackerStep}>
            <View style={[styles.stepCircle, styles.stepDone]}>
              <Check size={14} color="#FFFFFF" />
            </View>
            <Text style={styles.stepLabel}>Documents{'\n'}Submitted</Text>
          </View>

          <View style={styles.trackerLineActive} />

          <View style={styles.trackerStep}>
            <View style={[styles.stepCircle, styles.stepActive]}>
              <Clock size={14} color="#FFFFFF" />
            </View>
            <Text style={[styles.stepLabel, styles.stepLabelActive]}>
              Under{'\n'}Review
            </Text>
          </View>

          <View style={styles.trackerLine} />

          <View style={styles.trackerStep}>
            <View style={[styles.stepCircle, styles.stepPending]}>
              <ShieldCheck size={14} color="#FFFFFF" />
            </View>
            <Text style={styles.stepLabelMuted}>Approval{'\n'}Pending</Text>
          </View>
        </View>

        {/* What Happens Next Card */}
        <View style={styles.nextCard}>
          <Info size={20} color="#557F73" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.nextTitle}>What happens next?</Text>
            <Text style={styles.nextDesc}>
              Our team will review your documents and approve your profile
              shortly.
            </Text>
          </View>
        </View>

        {/* Update / Re-upload Documents */}
        {onOpenVerification ? (
          <TouchableOpacity
            style={styles.reuploadBtn}
            onPress={onOpenVerification}
            accessibilityRole="button"
            testID="offline-eligibility-action-btn">
            <FileText size={15} color="#557F73" />
            <Text style={styles.reuploadBtnText}>
              Update / Re-upload Documents
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Thank You */}
        <Text style={styles.thankYou}>Thank you for your patience!</Text>
      </GentleEntrance>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  container: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  illustrationWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.forest,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    ...Shadows.card,
  },
  statusPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.inkInverse,
    letterSpacing: 0.6,
  },
  mainCard: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.sagePale,
    ...Shadows.card,
  },
  heading: {
    fontFamily: FontFamilies.serif,
    fontSize: 24,
    color: Colors.forest,
    textAlign: 'center',
  },
  bodyText: {
    fontFamily: FontFamilies.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.inkSecondary,
    textAlign: 'center',
  },
  trackerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: Spacing.sm,
    marginTop: Spacing.xs,
  },
  trackerStep: {
    alignItems: 'center',
    gap: 6,
    width: 78,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDone: { backgroundColor: Colors.forest },
  stepActive: { backgroundColor: Colors.forest },
  stepPending: { backgroundColor: Colors.border },
  trackerLineActive: {
    flex: 1,
    height: 2,
    backgroundColor: Colors.forest,
    marginTop: 13,
  },
  trackerLine: {
    flex: 1,
    height: 2,
    backgroundColor: Colors.border,
    marginTop: 13,
  },
  stepLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    color: Colors.inkSecondary,
    textAlign: 'center',
  },
  stepLabelActive: {
    color: Colors.forest,
  },
  stepLabelMuted: {
    fontFamily: FontFamilies.sans,
    fontSize: 11,
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  nextCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    backgroundColor: Colors.sagePale,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  nextTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: Colors.forest,
  },
  nextDesc: {
    fontFamily: FontFamilies.sans,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.inkSecondary,
  },
  thankYou: {
    fontFamily: FontFamilies.serif,
    fontStyle: 'italic',
    fontSize: 17,
    color: Colors.forest,
    marginTop: Spacing.xs,
  },
  reuploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.forest,
    backgroundColor: Colors.surface,
  },
  reuploadBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: Colors.forest,
  },
});
