import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import {
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileCheck2,
  Inbox,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Spacing,
  Typography,
} from '../../theme';
import { NotificationCategory, PartnerNotification } from '../../types/domain';
import { formatRelativeDateDisplay } from '../../utils/formatting';
import { BottomSheetModal } from './AnimatedPrimitives';
import { AtelierButton } from './AtelierButton';

/* ── Icon Button ──────────────────────────────────────────────────────────── */

export const IconButton: React.FC<{
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  tone?: 'warm' | 'ivory' | 'forest';
  badgeCount?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}> = ({
  icon,
  onPress,
  accessibilityLabel,
  tone = 'warm',
  badgeCount = 0,
  style,
  testID,
}) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.78}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    testID={testID}
    style={[
      styles.iconBtn,
      tone === 'ivory' && { backgroundColor: Colors.ivory },
      tone === 'forest' && { backgroundColor: Colors.forestDeep },
      style,
    ]}>
    {icon}
    {badgeCount > 0 ? <View style={styles.iconBtnDot} /> : null}
  </TouchableOpacity>
);

/* ── Form Text Input ──────────────────────────────────────────────────────── */

export const NumericKeyboardAccessory: React.FC<{
  doneLabel?: string;
}> = ({ doneLabel = 'Done' }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') {
      return;
    }
    const showSub = Keyboard.addListener('keyboardWillShow', () =>
      setVisible(true),
    );
    const hideSub = Keyboard.addListener('keyboardWillHide', () =>
      setVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (Platform.OS !== 'ios' || !visible) {
    return null;
  }

  return (
    <View style={styles.keyboardBar}>
      <Text style={styles.keyboardBarHint}>Appuge Partner</Text>
      <TouchableOpacity
        onPress={() => Keyboard.dismiss()}
        style={styles.keyboardDoneBtn}
        accessibilityRole="button"
        accessibilityLabel={doneLabel}>
        <Text style={styles.keyboardDoneText}>{doneLabel}</Text>
      </TouchableOpacity>
    </View>
  );
};

interface AtelierTextInputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperRight?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClear?: () => void;
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

export const AtelierTextInput: React.FC<AtelierTextInputProps> = ({
  label,
  error,
  helperRight,
  leftIcon,
  rightIcon,
  onClear,
  disabled = false,
  containerStyle,
  style,
  multiline,
  keyboardType,
  value,
  onFocus,
  onBlur,
  editable,
  ...rest
}) => {
  const [focused, setFocused] = useState(false);
  const isDisabled = disabled || editable === false;
  const showClear =
    Boolean(onClear) && !isDisabled && typeof value === 'string' && value.length > 0;

  return (
    <View style={[styles.inputGroup, containerStyle]}>
      {label || helperRight ? (
        <View style={styles.inputLabelRow}>
          {label ? <Text style={Typography.label}>{label}</Text> : <View />}
          {helperRight ? (
            <Text style={Typography.caption}>{helperRight}</Text>
          ) : null}
        </View>
      ) : null}
      <View
        style={[
          styles.inputFieldWrap,
          multiline && styles.inputFieldWrapMultiline,
          focused && styles.inputFieldWrapFocused,
          Boolean(error) && styles.inputBoxError,
          isDisabled && styles.inputFieldWrapDisabled,
        ]}>
        {leftIcon ? <View style={styles.inputIconSlot}>{leftIcon}</View> : null}
        <TextInput
          value={value}
          editable={!isDisabled}
          placeholderTextColor={Colors.inkSubtle}
          keyboardAppearance="light"
          keyboardType={keyboardType}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.inputInner,
            multiline && styles.inputMultiline,
            isDisabled && styles.inputTextDisabled,
            style,
          ]}
          {...rest}
        />
        {showClear ? (
          <TouchableOpacity
            onPress={onClear}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label || 'input'}`}>
            <X size={16} color={Colors.inkMuted} />
          </TouchableOpacity>
        ) : rightIcon ? (
          <View style={styles.inputIconSlot}>{rightIcon}</View>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.inputErrorText} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
};

/* ── Premium Dropdown & Multi-Select Trigger Fields ───────────────────────── */

export const PremiumDropdownField: React.FC<{
  label?: string;
  valueLabel?: string | null;
  placeholder?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
}> = ({
  label,
  valueLabel,
  placeholder = 'Select an option',
  error,
  leftIcon,
  disabled = false,
  onPress,
  testID,
}) => (
  <View style={styles.inputGroup}>
    {label ? <Text style={Typography.label}>{label}</Text> : null}
    <TouchableOpacity
      style={[
        styles.inputFieldWrap,
        Boolean(error) && styles.inputBoxError,
        disabled && styles.inputFieldWrapDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={label || placeholder}
      testID={testID}>
      {leftIcon ? <View style={styles.inputIconSlot}>{leftIcon}</View> : null}
      <Text
        style={[
          styles.dropdownValueText,
          !valueLabel && styles.dropdownPlaceholderText,
        ]}
        numberOfLines={1}>
        {valueLabel || placeholder}
      </Text>
      <ChevronDown size={18} color={Colors.inkMuted} />
    </TouchableOpacity>
    {error ? (
      <Text style={styles.inputErrorText} accessibilityRole="alert">
        {error}
      </Text>
    ) : null}
  </View>
);

export const PremiumMultiSelectField: React.FC<{
  label?: string;
  selectedItems: Array<{ value: string; label: string }>;
  placeholder?: string;
  error?: string;
  onOpen: () => void;
  onRemoveItem?: (value: string) => void;
  testID?: string;
}> = ({
  label,
  selectedItems,
  placeholder = 'Tap to select',
  error,
  onOpen,
  onRemoveItem,
  testID,
}) => (
  <View style={styles.inputGroup}>
    {label ? (
      <View style={styles.inputLabelRow}>
        <Text style={Typography.label}>{label}</Text>
        {selectedItems.length > 0 ? (
          <Text style={Typography.captionStrong}>
            {selectedItems.length} selected
          </Text>
        ) : null}
      </View>
    ) : null}
    <TouchableOpacity
      style={[styles.inputFieldWrap, Boolean(error) && styles.inputBoxError]}
      onPress={onOpen}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={label || placeholder}
      testID={testID}>
      <Text
        style={[
          styles.dropdownValueText,
          selectedItems.length === 0 && styles.dropdownPlaceholderText,
        ]}
        numberOfLines={1}>
        {selectedItems.length > 0
          ? `${selectedItems.length} selected · Tap to edit`
          : placeholder}
      </Text>
      <ChevronDown size={18} color={Colors.inkMuted} />
    </TouchableOpacity>
    {selectedItems.length > 0 ? (
      <View style={styles.multiChipWrap}>
        {selectedItems.map(item => (
          <TouchableOpacity
            key={item.value}
            style={styles.multiSelectedChip}
            onPress={() => onRemoveItem?.(item.value)}
            disabled={!onRemoveItem}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item.label}`}>
            <Text style={styles.multiSelectedChipText}>{item.label}</Text>
            {onRemoveItem ? (
              <X size={12} color={Colors.forestDeep} strokeWidth={2.5} />
            ) : null}
          </TouchableOpacity>
        ))}
      </View>
    ) : null}
    {error ? (
      <Text style={styles.inputErrorText} accessibilityRole="alert">
        {error}
      </Text>
    ) : null}
  </View>
);

/* ── Search Input ─────────────────────────────────────────────────────────── */

export const AtelierSearchBar: React.FC<{
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}> = ({ value, onChangeText, placeholder = 'Search localities...' }) => (
  <View style={styles.searchWrap}>
    <Search size={17} color={Colors.inkSubtle} strokeWidth={2} />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={Colors.inkSubtle}
      keyboardAppearance="light"
      style={styles.searchInput}
      returnKeyType="search"
      accessibilityLabel={placeholder}
    />
    {value.length > 0 ? (
      <TouchableOpacity
        onPress={() => onChangeText('')}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Clear search">
        <X size={16} color={Colors.inkMuted} />
      </TouchableOpacity>
    ) : null}
  </View>
);

/* ── Selection Chip ───────────────────────────────────────────────────────── */

export const SelectionChip: React.FC<{
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
}> = ({ label, selected, onPress, icon }) => (
  <TouchableOpacity
    style={[styles.chip, selected && styles.chipSelected]}
    onPress={onPress}
    activeOpacity={0.82}
    accessibilityRole="checkbox"
    accessibilityState={{ checked: selected }}>
    {icon}
    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
      {label}
    </Text>
    {selected ? (
      <Check size={13} color={Colors.inkInverse} strokeWidth={2.5} />
    ) : null}
  </TouchableOpacity>
);

/* ── Visual Selection Tile ────────────────────────────────────────────────── */

export const SelectionTile: React.FC<{
  label: string;
  sublabel?: string;
  selected: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ label, sublabel, selected, onPress, icon, style }) => (
  <TouchableOpacity
    style={[styles.tile, selected && styles.tileSelected, style]}
    onPress={onPress}
    activeOpacity={0.84}
    accessibilityRole="checkbox"
    accessibilityState={{ checked: selected }}>
    <View style={styles.tileTop}>
      <View
        style={[
          styles.tileIconBadge,
          selected && styles.tileIconBadgeSelected,
        ]}>
        {icon}
      </View>
      {selected ? (
        <CheckCircle2 size={17} color={Colors.ivory} strokeWidth={2.2} />
      ) : null}
    </View>
    <View style={styles.tileTextBlock}>
      <Text style={[styles.tileTitle, selected && styles.tileTitleSelected]}>
        {label}
      </Text>
      {sublabel ? (
        <Text
          style={[
            styles.tileSubtitle,
            selected && { color: 'rgba(255,253,249,0.75)' },
          ]}>
          {sublabel}
        </Text>
      ) : null}
    </View>
  </TouchableOpacity>
);

/* ── Progress Indicator Bar ───────────────────────────────────────────────── */

export const ProgressBar: React.FC<{
  progressPct: number;
  tintColor?: string;
  trackColor?: string;
  height?: number;
}> = ({
  progressPct,
  tintColor = Colors.forestDeep,
  trackColor = Colors.ivoryDeep,
  height = 6,
}) => {
  const clamped = Math.max(0, Math.min(100, progressPct));
  return (
    <View
      style={[
        styles.progressTrack,
        { height, backgroundColor: trackColor, borderRadius: height / 2 },
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}>
      <View
        style={[
          styles.progressFill,
          {
            width: `${clamped}%`,
            height,
            backgroundColor: tintColor,
            borderRadius: height / 2,
          },
        ]}
      />
    </View>
  );
};

/* ── Confirmation Sheet ───────────────────────────────────────────────────── */

export const ConfirmationSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
}> = ({
  visible,
  onClose,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  loading = false,
  onConfirm,
}) => (
  <BottomSheetModal visible={visible} onClose={onClose} title={title}>
    <Text style={Typography.body}>{message}</Text>
    <View style={styles.confirmActions}>
      <AtelierButton
        label={cancelLabel}
        variant="secondary"
        onPress={onClose}
        disabled={loading}
        style={{ flex: 1 }}
      />
      <AtelierButton
        label={confirmLabel}
        variant={confirmVariant === 'danger' ? 'danger' : 'primary'}
        onPress={onConfirm}
        loading={loading}
        style={{ flex: 1.2 }}
      />
    </View>
  </BottomSheetModal>
);

/* ── Privacy-Safe Upload Slot Component ───────────────────────────────────── */

export const UploadSlotCard: React.FC<{
  sideLabel: string;
  uploaded: boolean;
  previewText?: string;
  uploading?: boolean;
  onPress: () => void;
}> = ({ sideLabel, uploaded, previewText, uploading = false, onPress }) => {
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!uploading) {
      pulse.setValue(uploaded ? 1 : 0);
      return;
    }
    const anim = Animated.timing(pulse, {
      toValue: 1,
      duration: 500,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [uploading, uploaded, pulse]);

  return (
    <TouchableOpacity
      style={[styles.uploadSlot, uploaded && styles.uploadSlotReady]}
      onPress={onPress}
      activeOpacity={0.84}
      disabled={uploading}
      accessibilityRole="button">
      <View style={styles.uploadSlotIcon}>
        {uploaded ? (
          <FileCheck2 size={20} color={Colors.verifiedText} />
        ) : (
          <Upload size={20} color={Colors.forestDeep} />
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={Typography.bodyStrong}>{sideLabel}</Text>
        <Text style={Typography.caption}>
          {uploading
            ? 'Encrypting and uploading...'
            : uploaded
              ? previewText || 'Document image attached cleanly'
              : 'Tap to upload a clear, well-lit photo'}
        </Text>
      </View>
      <Text
        style={[
          styles.uploadActionLabel,
          uploaded && { color: Colors.sageDeep },
        ]}>
        {uploaded ? 'Replace' : 'Upload'}
      </Text>
    </TouchableOpacity>
  );
};

/* ── Notification Row ─────────────────────────────────────────────────────── */

export const NotificationRow: React.FC<{
  item: PartnerNotification;
  onPress: () => void;
}> = ({ item, onPress }) => {
  const categoryVisuals: Record<
    NotificationCategory,
    { bg: string; fg: string; icon: React.ReactNode }
  > = {
    ENQUIRY: {
      bg: Colors.sagePale,
      fg: Colors.forestDeep,
      icon: <Inbox size={17} color={Colors.forestDeep} strokeWidth={2} />,
    },
    VERIFICATION: {
      bg: Colors.goldPale,
      fg: Colors.goldDeep,
      icon: <ShieldCheck size={17} color={Colors.goldDeep} strokeWidth={2} />,
    },
    SUBSCRIPTION: {
      bg: Colors.sandPale,
      fg: Colors.terracottaDeep,
      icon: (
        <CreditCard size={17} color={Colors.terracottaDeep} strokeWidth={2} />
      ),
    },
    PAYMENT: {
      bg: Colors.sagePale,
      fg: Colors.forestDeep,
      icon: (
        <CreditCard size={17} color={Colors.forestDeep} strokeWidth={2} />
      ),
    },
    ACCOUNT: {
      bg: Colors.ivoryWarm,
      fg: Colors.inkSecondary,
      icon: <Bell size={17} color={Colors.inkSecondary} strokeWidth={2} />,
    },
  };

  const normalizedCategory =
    typeof item.category === 'string'
      ? (item.category.trim().toUpperCase() as NotificationCategory)
      : 'ACCOUNT';
  const vis = categoryVisuals[normalizedCategory] ?? categoryVisuals.ACCOUNT;

  return (
    <TouchableOpacity
      style={[styles.notifRow, !item.isRead && styles.notifRowUnread]}
      onPress={onPress}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={`${item.title || 'Notification'}. ${item.isRead ? '' : 'Unread.'}`}>
      <View style={[styles.notifIconCircle, { backgroundColor: vis.bg }]}>
        {vis.icon}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.notifTop}>
          <Text style={[Typography.bodyStrong, { flex: 1 }]} numberOfLines={1}>
            {item.title || 'Notification'}
          </Text>
          <Text style={Typography.caption}>
            {item.createdAt ? formatRelativeDateDisplay(item.createdAt) : ''}
          </Text>
        </View>
        <Text style={Typography.caption} numberOfLines={2}>
          {item.body || ''}
        </Text>
      </View>
      {!item.isRead ? <View style={styles.unreadDot} /> : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  iconBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconBtnDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.terracotta,
    borderWidth: 1.5,
    borderColor: Colors.ivory,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputFieldWrap: {
    minHeight: 50,
    borderRadius: Radii.md,
    backgroundColor: Colors.inputGrey,
    borderWidth: 1,
    borderColor: Colors.inputGrey,
    paddingHorizontal: Spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  inputFieldWrapMultiline: {
    alignItems: 'flex-start',
    paddingVertical: Spacing.sm,
  },
  inputFieldWrapFocused: {
    borderColor: Colors.forest,
    backgroundColor: Colors.surface,
  },
  inputFieldWrapDisabled: {
    backgroundColor: Colors.offlineBg,
    borderColor: Colors.borderSubtle,
  },
  inputIconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputInner: {
    flex: 1,
    fontFamily: FontFamilies.sans,
    fontSize: 15,
    color: Colors.inkPrimary,
    paddingVertical: 10,
  },
  inputTextDisabled: {
    color: Colors.inkMuted,
  },
  dropdownValueText: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    color: Colors.inkPrimary,
  },
  dropdownPlaceholderText: {
    fontFamily: FontFamilies.sans,
    color: Colors.inkSubtle,
  },
  multiChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    paddingTop: 2,
  },
  multiSelectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.softAqua,
    borderWidth: 1,
    borderColor: Colors.forestDeep,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  multiSelectedChipText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  inputBox: {
    minHeight: 52,
    borderRadius: Radii.md,
    backgroundColor: Colors.ivoryWarm,
    paddingHorizontal: Spacing.base,
    fontFamily: FontFamilies.sans,
    fontSize: 15,
    color: Colors.inkPrimary,
  },
  inputMultiline: {
    minHeight: 96,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xs,
  },
  inputBoxError: {
    borderWidth: 1,
    borderColor: Colors.terracotta,
  },
  inputErrorText: {
    ...Typography.captionStrong,
    color: Colors.dangerText,
  },
  searchWrap: {
    minHeight: 48,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivoryWarm,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamilies.sans,
    fontSize: 15,
    color: Colors.inkPrimary,
    paddingVertical: 10,
  },
  chip: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivoryWarm,
  },
  chipSelected: {
    backgroundColor: Colors.forestDeep,
  },
  chipText: {
    ...Typography.captionStrong,
    color: Colors.inkPrimary,
  },
  chipTextSelected: {
    color: Colors.inkInverse,
  },
  tile: {
    borderRadius: Radii.lg,
    backgroundColor: Colors.ivoryWarm,
    padding: Spacing.md,
    gap: Spacing.sm,
    justifyContent: 'space-between',
    minHeight: 92,
  },
  tileSelected: {
    backgroundColor: Colors.forestDeep,
  },
  tileTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tileIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: Colors.ivory,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileIconBadgeSelected: {
    backgroundColor: 'rgba(255,253,249,0.14)',
  },
  tileTextBlock: {
    gap: 2,
  },
  tileTitle: {
    ...Typography.bodyStrong,
    color: Colors.inkPrimary,
  },
  tileTitleSelected: {
    color: Colors.inkInverse,
  },
  tileSubtitle: {
    ...Typography.caption,
  },
  progressTrack: {
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {},
  confirmActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  uploadSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.base,
  },
  uploadSlotReady: {
    backgroundColor: Colors.sagePale,
  },
  uploadSlotIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: Colors.ivory,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadActionLabel: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.lg,
    backgroundColor: Colors.ivory,
  },
  notifRowUnread: {
    backgroundColor: Colors.ivoryWarm,
  },
  notifIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.terracotta,
  },
  notifTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  keyboardBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: 8,
    backgroundColor: Colors.ivoryWarm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  keyboardBarHint: {
    ...Typography.caption,
    color: Colors.inkMuted,
  },
  keyboardDoneBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  keyboardDoneText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
});
