import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { Colors, FontFamilies, MIN_TOUCH_TARGET, Radii, Shadows, Spacing } from '../../theme';
import { calculateAgeFromDob, parseDobToIso } from '../../utils/formatting';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

interface DobPickerSheetProps {
  visible: boolean;
  initialDob?: string | null;
  onClose: () => void;
  onConfirm: (formattedDDMMYYYY: string) => void;
  onClear?: () => void;
}

function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export const DobPickerSheet: React.FC<DobPickerSheetProps> = ({
  visible,
  initialDob,
  onClose,
  onConfirm,
  onClear,
}) => {
  const insets = useSafeAreaInsets();
  const today = useMemo(() => new Date(), []);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  const currentDay = today.getDate();

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = currentYear; y >= 1945; y -= 1) {
      arr.push(y);
    }
    return arr;
  }, [currentYear]);

  const [year, setYear] = useState(1995);
  const [month, setMonth] = useState(0);
  const [day, setDay] = useState(1);

  useEffect(() => {
    if (!visible) {
      return;
    }
    Keyboard.dismiss();
    const iso = parseDobToIso(initialDob);
    if (iso) {
      const [yStr, mStr, dStr] = iso.split('-');
      setYear(Number(yStr) || 1995);
      setMonth(Math.max(0, (Number(mStr) || 1) - 1));
      setDay(Number(dStr) || 1);
    } else {
      setYear(Math.min(1995, currentYear - 25));
      setMonth(0);
      setDay(1);
    }
  }, [visible, initialDob, currentYear]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const maxMonth = year === currentYear ? currentMonth : 11;
  const clampedMonth = Math.min(month, maxMonth);
  const daysInMonth = getDaysInMonth(year, clampedMonth);
  const maxDay =
    year === currentYear && clampedMonth === currentMonth
      ? Math.min(daysInMonth, currentDay)
      : daysInMonth;
  const clampedDay = Math.min(day, maxDay);

  if (!visible) {
    return null;
  }

  const formatted = `${String(clampedDay).padStart(2, '0')}/${String(
    clampedMonth + 1,
  ).padStart(2, '0')}/${year}`;
  const computedAge = calculateAgeFromDob(formatted);

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <View
        style={[
          styles.sheetCard,
          { paddingBottom: Math.max(insets.bottom + 14, Spacing.lg) },
        ]}>
        <View style={styles.handle} />
        <View style={styles.headerRow}>
          <View style={styles.iconCircle}>
            <Calendar size={18} color={Colors.forestDeep} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Select Date of Birth</Text>
            <Text style={styles.subtitle}>
              {formatted}
              {computedAge !== null ? ` · Age ${computedAge} yrs` : ''}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityLabel="Close date picker">
            <X size={18} color={Colors.inkSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.navBar}>
          <TouchableOpacity
            style={styles.navArrowBtn}
            onPress={() => {
              if (clampedMonth === 0) {
                setYear(y => Math.max(1945, y - 1));
                setMonth(11);
              } else {
                setMonth(m => m - 1);
              }
            }}
            accessibilityRole="button"
            accessibilityLabel="Previous month">
            <ChevronLeft size={18} color={Colors.forestDeep} />
          </TouchableOpacity>
          <Text style={styles.navTitle}>
            {MONTHS[clampedMonth]} {year}
          </Text>
          <TouchableOpacity
            style={styles.navArrowBtn}
            onPress={() => {
              if (clampedMonth >= maxMonth) {
                if (year < currentYear) {
                  setYear(y => y + 1);
                  setMonth(0);
                }
              } else {
                setMonth(m => m + 1);
              }
            }}
            accessibilityRole="button"
            accessibilityLabel="Next month">
            <ChevronRight size={18} color={Colors.forestDeep} />
          </TouchableOpacity>
        </View>

        <View style={styles.columnsRow}>
          {/* Day */}
          <View style={styles.column}>
            <Text style={styles.colHeader}>DAY</Text>
            <ScrollView
              style={styles.colScroll}
              showsVerticalScrollIndicator={false}>
              {Array.from({ length: maxDay }, (_, idx) => idx + 1).map(d => {
                const active = d === clampedDay;
                return (
                  <TouchableOpacity
                    key={d}
                    style={[styles.cell, active && styles.cellActive]}
                    onPress={() => setDay(d)}>
                    <Text
                      style={[
                        styles.cellText,
                        active && styles.cellTextActive,
                      ]}>
                      {String(d).padStart(2, '0')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Month */}
          <View style={styles.column}>
            <Text style={styles.colHeader}>MONTH</Text>
            <ScrollView
              style={styles.colScroll}
              showsVerticalScrollIndicator={false}>
              {MONTHS.slice(0, maxMonth + 1).map((label, mIdx) => {
                const active = mIdx === clampedMonth;
                return (
                  <TouchableOpacity
                    key={label}
                    style={[styles.cell, active && styles.cellActive]}
                    onPress={() => setMonth(mIdx)}>
                    <Text
                      style={[
                        styles.cellText,
                        active && styles.cellTextActive,
                      ]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Year */}
          <View style={styles.column}>
            <Text style={styles.colHeader}>YEAR</Text>
            <ScrollView
              style={styles.colScroll}
              showsVerticalScrollIndicator={false}>
              {years.map(y => {
                const active = y === year;
                return (
                  <TouchableOpacity
                    key={y}
                    style={[styles.cell, active && styles.cellActive]}
                    onPress={() => setYear(y)}>
                    <Text
                      style={[
                        styles.cellText,
                        active && styles.cellTextActive,
                      ]}>
                      {y}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>

        <View style={styles.footerRow}>
          {onClear ? (
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClear}
              accessibilityRole="button">
              <Text style={styles.cancelText}>Clear</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              accessibilityRole="button">
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={() => onConfirm(formatted)}
            accessibilityRole="button">
            <Text style={styles.confirmText}>Save Date</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'flex-end',
    zIndex: 999,
    elevation: 24,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(35, 20, 24, 0.45)',
  },
  sheetCard: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
    borderTopWidth: 1,
    borderColor: Colors.border,
    ...Shadows.elevated,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FontFamilies.serif,
    fontSize: 18,
    color: Colors.inkPrimary,
  },
  subtitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12.5,
    color: Colors.forestDeep,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  navArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    fontWeight: '700',
    color: Colors.inkPrimary,
  },
  columnsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  column: {
    flex: 1,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: 6,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  colHeader: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 10,
    letterSpacing: 0.7,
    color: Colors.inkMuted,
    textAlign: 'center',
    paddingVertical: 4,
  },
  colScroll: {
    height: 190,
  },
  cell: {
    paddingVertical: 8,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  cellActive: {
    backgroundColor: Colors.forestDeep,
  },
  cellText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: Colors.inkSecondary,
  },
  cellTextActive: {
    color: Colors.inkInverse,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: Radii.lg,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: Colors.inkSecondary,
  },
  confirmBtn: {
    flex: 1.4,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: Radii.lg,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: Colors.inkInverse,
  },
});
