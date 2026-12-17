import React, { useMemo, useState } from 'react';
import {
  Keyboard,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export interface InlineDropdownOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface InlineDropdownBaseProps {
  label?: string;
  placeholder?: string;
  options: readonly InlineDropdownOption[];
  expanded: boolean;
  onToggle: () => void;
  onClose: () => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  leftIcon?: React.ReactNode;
  error?: string;
  disabled?: boolean;
  testID?: string;
}

interface InlineSingleDropdownProps extends InlineDropdownBaseProps {
  multiple?: false;
  selectedValue?: string | null;
  onSelect: (value: string) => void;
}

interface InlineMultiDropdownProps extends InlineDropdownBaseProps {
  multiple: true;
  selectedValues: string[];
  onChangeValues: (values: string[]) => void;
}

export type InlineDropdownProps =
  | InlineSingleDropdownProps
  | InlineMultiDropdownProps;

export const InlineDropdown: React.FC<InlineDropdownProps> = props => {
  const {
    label,
    placeholder = 'Select an option',
    options,
    expanded,
    onToggle,
    onClose,
    searchable,
    searchPlaceholder = 'Search...',
    leftIcon,
    error,
    disabled = false,
    testID,
  } = props;

  const [query, setQuery] = useState('');

  const showSearch = searchable ?? options.length > 6;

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

  const handleTogglePress = () => {
    if (disabled) {
      return;
    }
    Keyboard.dismiss();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (expanded) {
      setQuery('');
    }
    onToggle();
  };

  const handleCollapse = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setQuery('');
    onClose();
  };

  const displayText = props.multiple
    ? props.selectedValues.length > 0
      ? `${props.selectedValues.length} selected`
      : placeholder
    : options.find(o => o.value === props.selectedValue)?.label ||
      props.selectedValue ||
      placeholder;

  const hasValue = props.multiple
    ? props.selectedValues.length > 0
    : Boolean(props.selectedValue);

  const toggleMultiItem = (val: string) => {
    if (!props.multiple) {
      return;
    }
    const curr = props.selectedValues;
    const next = curr.includes(val)
      ? curr.filter(v => v !== val)
      : [...curr, val];
    props.onChangeValues(next);
  };

  return (
    <View style={styles.root} testID={testID}>
      {label ? (
        <View style={styles.labelRow}>
          <Text style={Typography.label}>{label}</Text>
          {props.multiple && props.selectedValues.length > 0 ? (
            <Text style={styles.countText}>
              {props.selectedValues.length} selected
            </Text>
          ) : null}
        </View>
      ) : null}

      <TouchableOpacity
        style={[
          styles.trigger,
          expanded && styles.triggerExpanded,
          Boolean(error) && styles.triggerError,
          disabled && styles.triggerDisabled,
        ]}
        onPress={handleTogglePress}
        disabled={disabled}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityState={{ expanded, disabled }}
        accessibilityLabel={label || placeholder}>
        {leftIcon ? <View style={styles.leftIconSlot}>{leftIcon}</View> : null}
        <Text
          style={[styles.triggerText, !hasValue && styles.placeholderText]}
          numberOfLines={1}>
          {displayText}
        </Text>
        <View
          style={[
            styles.chevronWrap,
            expanded && { transform: [{ rotate: '180deg' }] },
          ]}>
          <ChevronDown size={18} color={Colors.forest} />
        </View>
      </TouchableOpacity>

      {expanded ? (
        <View style={styles.dropdownPanel}>
          {showSearch ? (
            <View style={styles.searchRow}>
              <Search size={15} color={Colors.inkMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={searchPlaceholder}
                placeholderTextColor={Colors.inkMuted}
                style={styles.searchInput}
                autoCorrect={false}
              />
              {query.length > 0 ? (
                <TouchableOpacity
                  onPress={() => setQuery('')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search">
                  <X size={15} color={Colors.inkMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <ScrollView
            style={styles.optionsScroll}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator>
            {filteredOptions.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={Typography.caption}>No matching options</Text>
              </View>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = props.multiple
                  ? props.selectedValues.includes(opt.value)
                  : props.selectedValue === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.optionRow,
                      idx > 0 && styles.optionDivider,
                      isSelected && styles.optionRowSelected,
                    ]}
                    activeOpacity={0.78}
                    onPress={() => {
                      if (props.multiple) {
                        toggleMultiItem(opt.value);
                      } else {
                        props.onSelect(opt.value);
                        handleCollapse();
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
                    {isSelected ? (
                      <Check
                        size={17}
                        color={Colors.forest}
                        strokeWidth={2.5}
                      />
                    ) : null}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>

          {props.multiple ? (
            <View style={styles.multiFooter}>
              {props.selectedValues.length > 0 ? (
                <TouchableOpacity
                  onPress={() => props.onChangeValues([])}
                  accessibilityRole="button">
                  <Text style={styles.clearAllText}>Clear All</Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}
              <TouchableOpacity
                style={styles.doneBtn}
                onPress={handleCollapse}
                accessibilityRole="button">
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}

      {props.multiple && props.selectedValues.length > 0 ? (
        <View style={styles.chipsWrap}>
          {props.selectedValues.map(val => {
            const matched = options.find(o => o.value === val);
            return (
              <TouchableOpacity
                key={val}
                style={styles.selectedChip}
                onPress={() => toggleMultiItem(val)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${matched?.label || val}`}>
                <Text style={styles.selectedChipText}>
                  {matched?.label || val}
                </Text>
                <X size={13} color={Colors.forestDeep} strokeWidth={2.3} />
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {error ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.forest,
  },
  trigger: {
    minHeight: MIN_TOUCH_TARGET + 2,
    borderRadius: Radii.md,
    backgroundColor: Colors.inputGrey,
    borderWidth: 1,
    borderColor: Colors.inputGrey,
    paddingHorizontal: Spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  triggerExpanded: {
    backgroundColor: Colors.surface,
    borderColor: Colors.forest,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  triggerError: {
    borderColor: Colors.error,
  },
  triggerDisabled: {
    opacity: 0.6,
  },
  leftIconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerText: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    color: Colors.inkPrimary,
  },
  placeholderText: {
    fontFamily: FontFamilies.sans,
    color: Colors.inkMuted,
  },
  chevronWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownPanel: {
    marginTop: -4,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopWidth: 0,
    borderBottomLeftRadius: Radii.md,
    borderBottomRightRadius: Radii.md,
    overflow: 'hidden',
    ...Shadows.card,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    backgroundColor: Colors.ivoryWarm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: Colors.inkPrimary,
    paddingVertical: 4,
  },
  optionsScroll: {
    maxHeight: 230,
  },
  optionRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    gap: Spacing.sm,
  },
  optionDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
  },
  optionRowSelected: {
    backgroundColor: Colors.softAqua,
  },
  optionCopy: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    fontFamily: FontFamilies.sans,
    fontSize: 14.5,
    color: Colors.inkPrimary,
  },
  optionLabelSelected: {
    fontFamily: FontFamilies.sansMedium,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  emptyWrap: {
    paddingVertical: Spacing.lg,
    alignItems: 'center',
  },
  multiFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    backgroundColor: Colors.ivoryWarm,
  },
  clearAllText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkSecondary,
  },
  doneBtn: {
    backgroundColor: Colors.forest,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  doneBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkInverse,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    paddingTop: 2,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.softAqua,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  selectedChipText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  errorText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.error,
  },
});
