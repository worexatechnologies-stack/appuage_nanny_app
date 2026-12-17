import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check, Clock } from 'lucide-react-native';
import { Colors, FontFamilies, MIN_TOUCH_TARGET, Radii, Spacing, Typography } from '../../theme';
import { TIME_PICKER_SLOTS } from '../../data/constants';
import { BottomSheetModal } from './AnimatedPrimitives';
import { AtelierButton } from './AtelierButton';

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

export const TimeRangePickerModal: React.FC<{
  visible: boolean;
  title?: string;
  startTime?: string;
  endTime?: string;
  onClose: () => void;
  onConfirm: (rangeLabel: string, start: string, end: string) => void;
  onClear?: () => void;
}> = ({
  visible,
  title = 'Select Availability Hours',
  startTime = '09:00',
  endTime = '17:00',
  onClose,
  onConfirm,
  onClear,
}) => {
  const [start, setStart] = useState(startTime);
  const [end, setEnd] = useState(endTime);
  const [activeTab, setActiveTab] = useState<'start' | 'end'>('start');

  useEffect(() => {
    if (visible) {
      setStart(startTime || '09:00');
      setEnd(endTime || '17:00');
      setActiveTab('start');
    }
  }, [visible, startTime, endTime]);

  const isRangeValid = Boolean(start && end && start !== end);

  return (
    <BottomSheetModal visible={visible} onClose={onClose} title={title}>
      <View style={styles.rangeRoot}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.shiftPresetsRow}>
          {[
            { label: 'Morning (07:00–13:00)', s: '07:00', e: '13:00' },
            { label: 'Daytime (09:00–17:00)', s: '09:00', e: '17:00' },
            { label: 'Afternoon (12:00–18:00)', s: '12:00', e: '18:00' },
            { label: 'Evening (16:00–21:00)', s: '16:00', e: '21:00' },
            { label: 'Night (20:00–07:00)', s: '20:00', e: '07:00' },
          ].map(preset => (
            <TouchableOpacity
              key={preset.label}
              style={styles.shiftPresetChip}
              onPress={() => {
                setStart(preset.s);
                setEnd(preset.e);
              }}>
              <Text style={styles.shiftPresetText}>{preset.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={styles.rangeTabs}>
          <TouchableOpacity
            style={[styles.rangeTab, activeTab === 'start' && styles.rangeTabActive]}
            onPress={() => setActiveTab('start')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'start' }}>
            <Text style={Typography.label}>START TIME</Text>
            <View style={styles.rangeTimeRow}>
              <Clock size={14} color={Colors.forestDeep} />
              <Text style={styles.rangeTimeText}>{start}</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.rangeTab, activeTab === 'end' && styles.rangeTabActive]}
            onPress={() => setActiveTab('end')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'end' }}>
            <Text style={Typography.label}>END TIME</Text>
            <View style={styles.rangeTimeRow}>
              <Clock size={14} color={Colors.forestDeep} />
              <Text style={styles.rangeTimeText}>{end}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {!isRangeValid ? (
          <Text style={styles.rangeError} accessibilityRole="alert">
            End time must be after start time.
          </Text>
        ) : null}

        <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.listWrap}>
            {TIME_PICKER_SLOTS.map(slot => {
              const current = activeTab === 'start' ? start : end;
              const active = slot === current;
              return (
                <TouchableOpacity
                  key={slot}
                  style={[styles.slotRow, active && styles.slotRowActive]}
                  onPress={() => {
                    if (activeTab === 'start') {
                      setStart(slot);
                      setActiveTab('end');
                    } else {
                      setEnd(slot);
                    }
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

        <View style={styles.rangeFooter}>
          {onClear ? (
            <AtelierButton
              label="Clear"
              variant="secondary"
              onPress={() => {
                onClear();
                onClose();
              }}
              style={{ flex: 0.7 }}
            />
          ) : null}
          <AtelierButton
            label={`Confirm (${start} – ${end})`}
            disabled={!isRangeValid}
            onPress={() => {
              onConfirm(`${start}-${end}`, start, end);
              onClose();
            }}
            style={{ flex: 1.3 }}
          />
        </View>
      </View>
    </BottomSheetModal>
  );
};

const styles = StyleSheet.create({
  listScroll: {
    maxHeight: 280,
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
    borderWidth: 1,
    borderColor: Colors.forestDeep,
  },
  slotText: {
    ...Typography.bodyStrong,
    color: Colors.inkSecondary,
  },
  slotTextActive: {
    color: Colors.forestDeep,
  },
  rangeRoot: {
    gap: Spacing.md,
  },
  shiftPresetsRow: {
    gap: Spacing.xs,
    paddingBottom: 2,
  },
  shiftPresetChip: {
    backgroundColor: Colors.softAqua,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  shiftPresetText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  rangeTabs: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  rangeTab: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: Colors.ivoryWarm,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  rangeTabActive: {
    backgroundColor: Colors.softAqua,
    borderColor: Colors.forestDeep,
  },
  rangeTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rangeTimeText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 16,
    fontWeight: '700',
    color: Colors.inkPrimary,
  },
  rangeError: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.error,
  },
  rangeFooter: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
});
