import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { Colors, MIN_TOUCH_TARGET, Radii, Spacing, Typography } from '../../theme';
import { TIME_PICKER_SLOTS } from '../../data/constants';
import { BottomSheetModal } from './AnimatedPrimitives';

export const TimeSlotPickerModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  title: string;
  selectedValue: string;
  onSelect: (time: string) => void;
}> = ({ visible, onClose, title, selectedValue, onSelect }) => (
  <BottomSheetModal visible={visible} onClose={onClose} title={title}>
    <ScrollView
      style={styles.listScroll}
      showsVerticalScrollIndicator={false}>
      <View style={styles.listWrap}>
        {TIME_PICKER_SLOTS.map(slot => {
          const active = slot === selectedValue;
          return (
            <TouchableOpacity
              key={slot}
              style={[styles.slotRow, active && styles.slotRowActive]}
              onPress={() => {
                onSelect(slot);
                onClose();
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}>
              <Text style={[styles.slotText, active && styles.slotTextActive]}>
                {slot}
              </Text>
              {active ? (
                <Check size={18} color={Colors.forestDeep} strokeWidth={2.4} />
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  </BottomSheetModal>
);

const styles = StyleSheet.create({
  listScroll: {
    maxHeight: 320,
  },
  listWrap: {
    gap: 6,
    paddingBottom: Spacing.sm,
  },
  slotRow: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: Radii.md,
    backgroundColor: Colors.ivoryWarm,
    paddingHorizontal: Spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slotRowActive: {
    backgroundColor: Colors.sagePale,
  },
  slotText: {
    ...Typography.bodyStrong,
    color: Colors.inkSecondary,
  },
  slotTextActive: {
    color: Colors.forestDeep,
  },
});
