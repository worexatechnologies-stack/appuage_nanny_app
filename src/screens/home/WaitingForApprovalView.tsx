import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check, Clock, FileText, Info, ShieldCheck } from 'lucide-react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { GentleEntrance } from '../../components/ui';
import { FontFamilies, Radii, Shadows, Spacing } from '../../theme';

interface WaitingForApprovalViewProps {
  onOpenVerification?: () => void;
}

export const WaitingForApprovalView: React.FC<WaitingForApprovalViewProps> = ({
  onOpenVerification,
}) => {
  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}>
      <GentleEntrance style={styles.container}>
        {/* Hero Illustration */}
        <View style={styles.illustrationWrap}>
          <Svg width={220} height={150} viewBox="0 0 220 150">
            <Circle cx={110} cy={80} r={68} fill="#FCE8EC" />
            {/* Clock */}
            <Circle
              cx={150}
              cy={48}
              r={24}
              fill="#FFFFFF"
              stroke="#B52E46"
              strokeWidth={4}
            />
            <Path
              d="M150 36 V48 L158 53"
              stroke="#B52E46"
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
              fill="#B52E46"
            />
            {/* Checklist */}
            <Rect
              x={124}
              y={76}
              width={48}
              height={58}
              rx={8}
              fill="#FFFFFF"
              stroke="#E6D5D8"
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
          <Text style={styles.statusPillText}>DOCUMENTS SUBMITTED</Text>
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
          <Info size={20} color="#B52E46" />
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
            accessibilityRole="button">
            <FileText size={15} color="#B52E46" />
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
    backgroundColor: '#C6283D',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    ...Shadows.card,
  },
  statusPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  mainCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: '#F3E4E7',
    ...Shadows.card,
  },
  heading: {
    fontFamily: FontFamilies.serif,
    fontSize: 24,
    color: '#B52E46',
    textAlign: 'center',
  },
  bodyText: {
    fontFamily: FontFamilies.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: '#4E4446',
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
  stepDone: { backgroundColor: '#C6283D' },
  stepActive: { backgroundColor: '#B52E46' },
  stepPending: { backgroundColor: '#C4BEC0' },
  trackerLineActive: {
    flex: 1,
    height: 2,
    backgroundColor: '#C6283D',
    marginTop: 13,
  },
  trackerLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E5DCDE',
    marginTop: 13,
  },
  stepLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    color: '#4E4446',
    textAlign: 'center',
  },
  stepLabelActive: {
    color: '#B52E46',
  },
  stepLabelMuted: {
    fontFamily: FontFamilies.sans,
    fontSize: 11,
    color: '#8E8486',
    textAlign: 'center',
  },
  nextCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    backgroundColor: '#FCE8EC',
    borderRadius: Radii.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#F4CBD4',
  },
  nextTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: '#B52E46',
  },
  nextDesc: {
    fontFamily: FontFamilies.sans,
    fontSize: 13,
    lineHeight: 18,
    color: '#5A4A4D',
  },
  thankYou: {
    fontFamily: FontFamilies.serif,
    fontStyle: 'italic',
    fontSize: 17,
    color: '#B52E46',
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
    borderColor: '#B52E46',
    backgroundColor: '#FFFFFF',
  },
  reuploadBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: '#B52E46',
  },
});
