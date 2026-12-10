import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { Colors, MIN_TOUCH_TARGET, Spacing, Typography } from '../../theme';
import { AvailabilityScreen } from '../../screens/availability/AvailabilityScreen';
import { MainTabRoute } from '../../context/PartnerContext';

interface AvailabilityModalProps {
  visible: boolean;
  onClose: () => void;
  onNavigateTab: (tab: MainTabRoute) => void;
}

export const AvailabilityModal: React.FC<AvailabilityModalProps> = ({
  visible,
  onClose,
  onNavigateTab,
}) => (
  <Modal
    visible={visible}
    animationType="slide"
    presentationStyle="pageSheet"
    onRequestClose={onClose}>
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onClose}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Close availability">
          <ArrowLeft size={20} color={Colors.forestDeep} />
        </TouchableOpacity>
        <Text style={Typography.screenTitle}>Schedule & Availability</Text>
        <View style={styles.backBtnSpacer} />
      </View>
      <View style={styles.body}>
        <AvailabilityScreen
          onNavigateTab={tab => {
            onClose();
            onNavigateTab(tab);
          }}
        />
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
  backBtnSpacer: {
    width: MIN_TOUCH_TARGET,
  },
  body: {
    flex: 1,
  },
});
