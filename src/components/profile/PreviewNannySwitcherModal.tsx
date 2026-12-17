import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, MapPin, RotateCcw, ShieldCheck, X } from 'lucide-react-native';
import { Colors, MIN_TOUCH_TARGET, Radii, Spacing, Typography } from '../../theme';
import { PreviewNanny } from '../../data/frontendPreviewData';

interface PreviewNannySwitcherModalProps {
  visible: boolean;
  nannies: PreviewNanny[];
  selectedId: string | null;
  onSelect: (nannyId: string) => void;
  onReset: () => void;
  onClose: () => void;
}

export const PreviewNannySwitcherModal: React.FC<
  PreviewNannySwitcherModalProps
> = ({ visible, nannies, selectedId, onSelect, onReset, onClose }) => (
  <Modal
    visible={visible}
    animationType="slide"
    presentationStyle="pageSheet"
    onRequestClose={onClose}>
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={Typography.screenTitle}>Sample Nannies</Text>
          <Text style={Typography.caption}>Development preview · 10 fictional profiles</Text>
        </View>
        <TouchableOpacity
          onPress={onClose}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Close nanny switcher">
          <X size={20} color={Colors.forestDeep} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}>
        {nannies.map(nanny => {
          const selected = nanny.id === selectedId;
          return (
            <TouchableOpacity
              key={nanny.id}
              style={[styles.nannyCard, selected && styles.nannyCardSelected]}
              onPress={() => onSelect(nanny.id)}
              activeOpacity={0.82}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              testID={`preview-nanny-${nanny.id}`}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{nanny.initials}</Text>
              </View>
              <View style={styles.nannyCopy}>
                <View style={styles.nameRow}>
                  <Text style={[Typography.cardTitle, { flex: 1 }]} numberOfLines={1}>
                    {nanny.profile.fullName}
                  </Text>
                  {selected ? (
                    <View style={styles.selectedIcon}>
                      <Check size={14} color={Colors.inkInverse} />
                    </View>
                  ) : null}
                </View>
                <Text style={Typography.caption}>
                  {nanny.profile.experienceYears} yrs experience
                </Text>
                <View style={styles.metaRow}>
                  <MapPin size={13} color={Colors.inkMuted} />
                  <Text style={Typography.caption} numberOfLines={1}>
                    {nanny.profile.locality}
                  </Text>
                  <ShieldCheck size={13} color={Colors.forest} />
                  <Text style={Typography.caption}>{nanny.verificationLabel}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.resetBtn}
          onPress={onReset}
          accessibilityRole="button"
          testID="reset-preview-nanny">
          <RotateCcw size={16} color={Colors.forestDeep} />
          <Text style={styles.resetText}>Reset to Lakshmi</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  </Modal>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  closeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    padding: Spacing.base,
    gap: Spacing.sm,
  },
  nannyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.xl,
    padding: Spacing.md,
  },
  nannyCardSelected: {
    backgroundColor: Colors.sagePale,
    borderColor: Colors.forest,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...Typography.cardTitle,
    color: Colors.inkInverse,
  },
  nannyCopy: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  footer: {
    padding: Spacing.base,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  resetBtn: {
    minHeight: 48,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  resetText: {
    ...Typography.bodyStrong,
    color: Colors.forestDeep,
  },
});
