import React, { useEffect, useMemo, useState } from 'react';
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, Search, X } from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Spacing,
  Typography,
} from '../../theme';
import { BottomSheetModal } from './AnimatedPrimitives';
import { AtelierButton } from './AtelierButton';
import { AtelierSearchBar } from './FormPrimitives';

export interface SelectionOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface SelectionBottomSheetBaseProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  options: readonly SelectionOption[];
  searchable?: boolean;
  searchPlaceholder?: string;
  onClose: () => void;
  testID?: string;
}

interface SingleSelectionProps extends SelectionBottomSheetBaseProps {
  multiple?: false;
  selectedValue?: string | null;
  onSelect: (value: string) => void;
}

interface MultiSelectionProps extends SelectionBottomSheetBaseProps {
  multiple: true;
  selectedValues: string[];
  onConfirm: (values: string[]) => void;
  confirmLabel?: string;
}

export type SelectionBottomSheetProps =
  | SingleSelectionProps
  | MultiSelectionProps;

export const SelectionBottomSheet: React.FC<SelectionBottomSheetProps> = props => {
  const {
    visible,
    title,
    subtitle,
    options,
    searchable = false,
    searchPlaceholder = 'Search options...',
    onClose,
    testID,
  } = props;

  const [query, setQuery] = useState('');
  const [draftSelected, setDraftSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    Keyboard.dismiss();
    setQuery('');
    if (props.multiple) {
      setDraftSelected(props.selectedValues || []);
    }
  }, [visible, props.multiple, props.multiple ? props.selectedValues : null]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return options;
    }
    return options.filter(
      opt =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subtitle && opt.subtitle.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const toggleMultiValue = (val: string) => {
    setDraftSelected(prev =>
      prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val],
    );
  };

  return (
    <BottomSheetModal visible={visible} onClose={onClose}>
      <View style={styles.sheetRoot} testID={testID}>
        <View style={styles.handle} />
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <Text style={Typography.sectionTitle}>{title}</Text>
            {subtitle ? <Text style={Typography.caption}>{subtitle}</Text> : null}
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel={`Close ${title}`}>
            <X size={18} color={Colors.inkSecondary} />
          </TouchableOpacity>
        </View>

        {searchable || options.length > 7 ? (
          <View style={styles.searchWrap}>
            <AtelierSearchBar
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder}
            />
          </View>
        ) : null}

        {props.multiple ? (
          <View style={styles.multiMetaRow}>
            <Text style={styles.countText}>
              {draftSelected.length}{' '}
              {draftSelected.length === 1 ? 'selected' : 'selected'}
            </Text>
            {draftSelected.length > 0 ? (
              <TouchableOpacity
                onPress={() => setDraftSelected([])}
                accessibilityRole="button"
                accessibilityLabel="Clear selection">
                <Text style={styles.clearText}>Clear selection</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {props.multiple && draftSelected.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectedChipsRow}
            style={styles.selectedChipsScroll}>
            {draftSelected.map(val => {
              const matched = options.find(o => o.value === val);
              return (
                <TouchableOpacity
                  key={val}
                  style={styles.selectedChip}
                  onPress={() => toggleMultiValue(val)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${matched?.label || val}`}>
                  <Text style={styles.selectedChipText}>
                    {matched?.label || val}
                  </Text>
                  <X size={12} color={Colors.inkInverse} strokeWidth={2.5} />
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        <ScrollView
          style={styles.listScroll}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {filteredOptions.length === 0 ? (
            <View style={styles.emptySearch}>
              <Search size={20} color={Colors.inkMuted} />
              <Text style={Typography.body}>No matching options found.</Text>
            </View>
          ) : (
            filteredOptions.map(opt => {
              const isSelected = props.multiple
                ? draftSelected.includes(opt.value)
                : props.selectedValue === opt.value;

              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  activeOpacity={0.78}
                  onPress={() => {
                    if (props.multiple) {
                      toggleMultiValue(opt.value);
                    } else {
                      props.onSelect(opt.value);
                      onClose();
                    }
                  }}
                  accessibilityRole={props.multiple ? 'checkbox' : 'radio'}
                  accessibilityState={{
                    checked: isSelected,
                    selected: isSelected,
                  }}>
                  <View style={styles.optionCopy}>
                    <Text
                      style={[
                        styles.optionLabel,
                        isSelected && styles.optionLabelSelected,
                      ]}>
                      {opt.label}
                    </Text>
                    {opt.subtitle ? (
                      <Text style={Typography.caption}>{opt.subtitle}</Text>
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.checkCircle,
                      isSelected && styles.checkCircleSelected,
                    ]}>
                    {isSelected ? (
                      <Check size={14} color={Colors.inkInverse} strokeWidth={2.6} />
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>

        {props.multiple ? (
          <View style={styles.footer}>
            <AtelierButton
              label={
                props.confirmLabel ||
                `Confirm Selection (${draftSelected.length})`
              }
              onPress={() => {
                props.onConfirm(draftSelected);
                onClose();
              }}
              testID={testID ? `${testID}-confirm` : undefined}
            />
          </View>
        ) : null}
      </View>
    </BottomSheetModal>
  );
};

const styles = StyleSheet.create({
  sheetRoot: {
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
    maxHeight: '100%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    marginBottom: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.ivoryWarm,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  multiMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  countText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkSecondary,
  },
  clearText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.forestDeep,
  },
  selectedChipsScroll: {
    maxHeight: 42,
    marginBottom: Spacing.xs,
  },
  selectedChipsRow: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
    alignItems: 'center',
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.forestDeep,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  selectedChipText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkInverse,
  },
  listScroll: {
    maxHeight: 360,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.xs,
  },
  optionRow: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: Spacing.sm,
  },
  optionRowSelected: {
    backgroundColor: Colors.softAqua,
    borderColor: Colors.forestDeep,
  },
  optionCopy: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.inkPrimary,
  },
  optionLabelSelected: {
    color: Colors.forestDeep,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  checkCircleSelected: {
    backgroundColor: Colors.forestDeep,
    borderColor: Colors.forestDeep,
  },
  emptySearch: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.xs,
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
});
