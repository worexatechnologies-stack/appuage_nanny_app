import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Phone,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react-native';
import { Colors, FontFamilies, Radii, Spacing, Typography } from '../../theme';
import { AtelierButton, SelectionChip, StatusBadge } from '../../components/ui';
import { usePartner } from '../../context/PartnerContext';

interface SafetyCentreModalProps {
  visible: boolean;
  onClose: () => void;
}

const ISSUE_CATEGORIES = [
  'Unsafe working conditions',
  'Harassment',
  'Customer misconduct',
  'Payment dispute',
  'Incorrect booking info',
  'Other',
] as const;

export const SafetyCentreModal: React.FC<SafetyCentreModalProps> = ({
  visible,
  onClose,
}) => {
  const { profile, managedBookings, submitIncident } = usePartner();
  const ongoing = managedBookings.find(b => b.status === 'ONGOING');

  const [trustedName, setTrustedName] = useState(
    profile?.emergencyContact?.name || '',
  );
  const [trustedPhone, setTrustedPhone] = useState(
    profile?.emergencyContact?.phone || '',
  );
  const [trustedSaved, setTrustedSaved] = useState(false);

  const [issueCategory, setIssueCategory] = useState<string>(ISSUE_CATEGORIES[0]);
  const [issueDesc, setIssueDesc] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSosPress = () => {
    Alert.alert(
      'Send Emergency SOS to Appuge Support?',
      'This will alert the Appuge emergency support team with your profile and active booking reference. It does not automatically dial public emergency services (112).',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send SOS Alert',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await submitIncident({
                category: 'Safety',
                title: 'Emergency SOS Alert',
                description: `SOS triggered by ${profile?.fullName || 'Nanny'}${ongoing ? ` for booking ${ongoing.bookingReference}` : ''}.`,
              });
              Alert.alert(
                'SOS Alert Recorded',
                'Your emergency alert has been logged with Appuge Support. If you are in immediate danger, please call 112 directly.',
              );
            } catch {
              Alert.alert(
                'Network Unavailable',
                'Could not reach Appuge servers. Please call Appuge Emergency Support or 112 directly.',
              );
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const handleReportIssue = async () => {
    if (issueDesc.trim().length < 5) {
      Alert.alert('Description Required', 'Please describe the issue briefly.');
      return;
    }
    setBusy(true);
    try {
      await submitIncident({
        category: 'Safety',
        title: issueCategory,
        description: `[${issueCategory}] ${issueDesc.trim()}`,
      });
      setIssueDesc('');
      Alert.alert(
        'Report Submitted',
        'Your safety/workplace report has been logged for confidential review.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.rowGap}>
            <ShieldAlert size={20} color={Colors.dangerText} />
            <Text style={styles.headerTitle}>Safety & Emergency Centre</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X size={20} color={Colors.midnightNavy} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {/* Emergency SOS */}
          <View style={styles.sosCard}>
            <View style={styles.rowBetween}>
              <Text style={[Typography.label, { color: Colors.dangerText }]}>
                EMERGENCY SOS
              </Text>
              <StatusBadge compact tone="danger" label="Appuge Support" />
            </View>
            <Text style={Typography.body}>
              Need urgent help during a booking? Send an immediate alert to Appuge Support or call public emergency services (112).
            </Text>
            <AtelierButton
              label="Send Emergency SOS Alert"
              onPress={handleSosPress}
              loading={busy}
            />
            <TouchableOpacity
              style={styles.callEmergencyBtn}
              onPress={() => Linking.openURL('tel:112')}>
              <Phone size={15} color={Colors.dangerText} />
              <Text style={[Typography.captionStrong, { color: Colors.dangerText }]}>
                Call Public Emergency (112)
              </Text>
            </TouchableOpacity>
          </View>

          {/* Trusted Contact */}
          <View style={styles.card}>
            <View style={styles.rowGap}>
              <UserPlus size={16} color={Colors.forestDeep} />
              <Text style={Typography.label}>TRUSTED EMERGENCY CONTACT</Text>
            </View>
            <TextInput
              style={styles.input}
              value={trustedName}
              onChangeText={setTrustedName}
              placeholder="Contact full name"
              placeholderTextColor={Colors.inkSubtle}
            />
            <TextInput
              style={styles.input}
              value={trustedPhone}
              onChangeText={setTrustedPhone}
              keyboardType="phone-pad"
              placeholder="Contact phone number"
              placeholderTextColor={Colors.inkSubtle}
            />
            <AtelierButton
              label={trustedSaved ? 'Trusted Contact Saved' : 'Save Trusted Contact'}
              variant="secondary"
              onPress={() => {
                if (!trustedName.trim() || trustedPhone.trim().length < 8) {
                  Alert.alert('Invalid Contact', 'Enter a valid name and phone number.');
                  return;
                }
                setTrustedSaved(true);
              }}
            />
          </View>

          {/* Report an Issue */}
          <View style={styles.card}>
            <View style={styles.rowGap}>
              <AlertTriangle size={16} color={Colors.midnightNavy} />
              <Text style={Typography.label}>REPORT AN ISSUE</Text>
            </View>
            <View style={styles.chipWrap}>
              {ISSUE_CATEGORIES.map(cat => (
                <SelectionChip
                  key={cat}
                  label={cat}
                  selected={issueCategory === cat}
                  onPress={() => setIssueCategory(cat)}
                />
              ))}
            </View>
            <TextInput
              style={styles.textArea}
              value={issueDesc}
              onChangeText={setIssueDesc}
              multiline
              placeholder="Describe what happened..."
              placeholderTextColor={Colors.inkSubtle}
            />
            <AtelierButton
              label="Submit Confidential Report"
              onPress={handleReportIssue}
              loading={busy}
            />
          </View>

          {/* Safety Guidelines */}
          <View style={styles.card}>
            <View style={styles.rowGap}>
              <ShieldCheck size={16} color={Colors.forestDeep} />
              <Text style={Typography.label}>SAFETY GUIDELINES</Text>
            </View>
            <Text style={Typography.caption}>
              • Always verify booking details and use the in-app OTP check-in.{'\n'}
              • Keep personal phone numbers private using in-app chat.{'\n'}
              • Never leave a child unattended; use Early Checkout if an emergency arises.
            </Text>
          </View>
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
    justifyContent: 'space-between',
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
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  sosCard: {
    backgroundColor: Colors.dangerBg,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.dangerText,
    gap: Spacing.sm,
  },
  callEmergencyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    gap: Spacing.sm,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    paddingVertical: Spacing.xs,
    color: Colors.midnightNavy,
  },
  textArea: {
    borderWidth: 1,
    borderColor: Colors.coolSilver,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: 80,
    textAlignVertical: 'top',
    color: Colors.midnightNavy,
  },
});
