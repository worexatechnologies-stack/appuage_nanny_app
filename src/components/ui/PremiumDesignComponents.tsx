import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  PanResponder,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  CalendarCheck,
  CreditCard,
  FileText,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';
import { PartnerNotification } from '../../types/domain';
import { formatRelativeDateDisplay } from '../../utils/formatting';
import { BottomSheetModal } from './AnimatedPrimitives';
import { AtelierButton } from './AtelierButton';
import { ProgressBar } from './FormPrimitives';

/* ── PremiumHeader ────────────────────────────────────────────────────────── */

export const PremiumHeader: React.FC<{
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  rightAction?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ title, subtitle, onBack, backLabel = 'Back', rightAction, style }) => (
  <View style={[styles.headerRoot, style]}>
    <View style={styles.headerTopRow}>
      {onBack ? (
        <TouchableOpacity
          onPress={onBack}
          style={styles.headerBackBtn}
          accessibilityRole="button"
          accessibilityLabel={backLabel}>
          <ArrowLeft size={18} color={Colors.forestDeep} />
          <Text style={styles.headerBackText}>{backLabel}</Text>
        </TouchableOpacity>
      ) : (
        <View />
      )}
      {rightAction ? <View>{rightAction}</View> : null}
    </View>
      <View style={styles.headerTitleBlock}>
      <Text style={Typography.screenTitle}>{title}</Text>
      {subtitle ? <Text style={Typography.body}>{subtitle}</Text> : null}
    </View>
  </View>
);

/* ── PremiumBanner (Doctor Partner Reference Top Banner) ─────────────────── */

export const PremiumBanner: React.FC<{
  title: string;
  subtitle?: string;
  progressPct?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ title, subtitle, progressPct, style }) => (
  <View style={[styles.bannerRoot, style]}>
    <View style={styles.bannerBrandRow}>
      <Image
        source={require('../../assets/appuge-logo.jpg')}
        style={styles.bannerLogo}
        resizeMode="contain"
      />
      <Text style={styles.bannerBrandText}>Appuge</Text>
    </View>
    <Text style={styles.bannerTitle}>{title}</Text>
    {subtitle ? <Text style={styles.bannerSubtitle}>{subtitle}</Text> : null}
    {typeof progressPct === 'number' ? (
      <View style={styles.bannerProgressTrack}>
        <View
          style={[
            styles.bannerProgressFill,
            { width: `${Math.min(100, Math.max(8, progressPct))}%` },
          ]}
        />
      </View>
    ) : null}
  </View>
);

/* ── ProgressIndicator ────────────────────────────────────────────────────── */

export const ProgressIndicator: React.FC<{
  currentStep: number;
  totalSteps: number;
  stepTitle: string;
}> = ({ currentStep, totalSteps, stepTitle }) => {
  const steps = Array.from({ length: totalSteps }, (_, idx) => idx + 1);
  const progress = useRef(new Animated.Value((currentStep - 1) / totalSteps)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: (currentStep - 1) / totalSteps,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [currentStep, totalSteps, progress]);

  return (
    <View style={styles.progressRoot}>
      <View style={styles.progressTopRow}>
        <View style={styles.stepPill}>
          <Text style={styles.stepPillText}>
            STEP {currentStep} OF {totalSteps}
          </Text>
        </View>
        <Text style={styles.progressTitle}>{stepTitle}</Text>
      </View>
      <View style={styles.stepperRow}>
        <View style={styles.stepperTrack} />
        <Animated.View
          style={[
            styles.stepperProgress,
            {
              width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
        {steps.map((stepNum, idx) => {
          const isCompleted = stepNum < currentStep;
          const isCurrent = stepNum === currentStep;
          return (
            <React.Fragment key={stepNum}>
              <View
                style={[
                  styles.stepperNode,
                  isCompleted && styles.stepperNodeCompleted,
                  isCurrent && styles.stepperNodeCurrent,
                ]}>
                {isCompleted ? (
                  <Check size={12} color={Colors.inkInverse} strokeWidth={2.8} />
                ) : (
                  <Text
                    style={[
                      styles.stepperNodeText,
                      isCurrent && styles.stepperNodeTextCurrent,
                    ]}>
                    {stepNum}
                  </Text>
                )}
              </View>
              {idx < steps.length - 1 ? (
                <View
                  style={[
                    styles.stepperLine,
                    stepNum < currentStep && styles.stepperLineCompleted,
                  ]}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
};

/* ── PremiumCard ──────────────────────────────────────────────────────────── */

export const PremiumCard: React.FC<{
  children: React.ReactNode;
  tone?: 'surface' | 'warm' | 'gold';
  style?: StyleProp<ViewStyle>;
}> = ({ children, tone = 'surface', style }) => (
  <View
    style={[
      styles.premiumCard,
      tone === 'warm' && styles.premiumCardWarm,
      tone === 'gold' && styles.premiumCardGold,
      style,
    ]}>
    {children}
  </View>
);

/* ── DocumentUploadCard ───────────────────────────────────────────────────── */

export interface DocumentUploadCardProps {
  title: string;
  subtitle?: string;
  required?: boolean;
  fileName?: string | null;
  fileSizeBytes?: number | null;
  progressPct?: number;
  status: 'idle' | 'uploading' | 'uploaded' | 'failed';
  statusLabel?: string;
  errorMessage?: string | null;
  onUpload: () => void;
  onReplace?: () => void;
  onRemove?: () => void;
  onRetry?: () => void;
  testID?: string;
}

function formatFileSize(bytes?: number | null): string | null {
  if (!bytes || bytes <= 0) {
    return null;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DocumentUploadCard: React.FC<DocumentUploadCardProps> = ({
  title,
  subtitle = 'JPG, PNG, WEBP, HEIC or PDF (max 5 MB)',
  required = true,
  fileName,
  fileSizeBytes,
  progressPct = 0,
  status,
  statusLabel,
  errorMessage,
  onUpload,
  onReplace,
  onRemove,
  onRetry,
  testID,
}) => {
  const formattedSize = formatFileSize(fileSizeBytes);
  const isUploaded = status === 'uploaded';
  const isUploading = status === 'uploading';
  const isFailed = status === 'failed';

  return (
    <View
      style={[
        styles.docCard,
        isUploaded && styles.docCardUploaded,
        isFailed && styles.docCardFailed,
      ]}
      testID={testID}>
      <TouchableOpacity
        style={styles.docCardTop}
        onPress={isUploading ? undefined : onUpload}
        disabled={isUploading}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${isUploaded ? 'Uploaded' : 'Tap to upload'}`}>
        <View
          style={[
            styles.docIconCircle,
            isUploaded && styles.docIconCircleUploaded,
            isFailed && styles.docIconCircleFailed,
          ]}>
          {isUploaded ? (
            <CheckCircle2 size={20} color={Colors.success} />
          ) : isFailed ? (
            <AlertCircle size={20} color={Colors.error} />
          ) : isUploading ? (
            <Upload size={19} color={Colors.forestDeep} />
          ) : (
            <FileText size={19} color={Colors.forestDeep} />
          )}
        </View>

        <View style={styles.docCopy}>
          <View style={styles.docTitleRow}>
            <Text style={[Typography.bodyStrong, styles.docTitleText]} numberOfLines={2}>
              {title}
            </Text>
            <View
              style={[
                styles.reqBadge,
                !required && styles.reqBadgeOptional,
                isUploaded && styles.reqBadgeDone,
              ]}>
              <Text
                style={[
                  styles.reqBadgeText,
                  !required && styles.reqBadgeTextOptional,
                  isUploaded && styles.reqBadgeTextDone,
                ]}>
                {isUploaded
                  ? statusLabel || 'Uploaded'
                  : required
                    ? 'Required'
                    : 'Optional'}
              </Text>
            </View>
          </View>

          {isUploading ? (
            <Text style={styles.docMetaActive}>Uploading ({progressPct}%)...</Text>
          ) : isUploaded && fileName ? (
            <Text style={styles.docMetaSuccess} numberOfLines={1}>
              {fileName}
              {formattedSize ? ` · ${formattedSize}` : ''}
            </Text>
          ) : (
            <Text style={Typography.caption}>{subtitle}</Text>
          )}
        </View>
      </TouchableOpacity>

      {isUploading ? (
        <View style={styles.docProgressWrap}>
          <ProgressBar
            progressPct={progressPct}
            tintColor={Colors.forestDeep}
            height={5}
          />
        </View>
      ) : null}

      {isFailed && errorMessage ? (
        <Text style={styles.docErrorText} accessibilityRole="alert">
          {errorMessage}
        </Text>
      ) : null}

      <View style={styles.docActionRow}>
        {isFailed && onRetry ? (
          <TouchableOpacity
            style={styles.docActionBtnPrimary}
            onPress={onRetry}
            accessibilityRole="button">
            <RefreshCw size={13} color={Colors.inkInverse} />
            <Text style={styles.docActionBtnPrimaryText}>Retry Upload</Text>
          </TouchableOpacity>
        ) : null}

        {isUploaded && onReplace ? (
          <TouchableOpacity
            style={styles.docActionBtnSecondary}
            onPress={onReplace}
            accessibilityRole="button">
            <Upload size={13} color={Colors.forestDeep} />
            <Text style={styles.docActionBtnSecondaryText}>Replace</Text>
          </TouchableOpacity>
        ) : null}

        {isUploaded && onRemove ? (
          <TouchableOpacity
            style={styles.docActionBtnDanger}
            onPress={onRemove}
            accessibilityRole="button">
            <Trash2 size={13} color={Colors.error} />
            <Text style={styles.docActionBtnDangerText}>Remove</Text>
          </TouchableOpacity>
        ) : null}

        {!isUploaded && !isUploading && !isFailed ? (
          <TouchableOpacity
            style={styles.docActionBtnSecondary}
            onPress={onUpload}
            accessibilityRole="button">
            <Upload size={13} color={Colors.forestDeep} />
            <Text style={styles.docActionBtnSecondaryText}>Choose File</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

/* ── ConfirmationBottomSheet ──────────────────────────────────────────────── */

export const ConfirmationBottomSheet: React.FC<{
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}) => (
  <BottomSheetModal visible={visible} onClose={onCancel}>
    <View style={styles.confirmSheet}>
      <View style={styles.confirmHandle} />
      <View style={styles.confirmHeader}>
        <Text style={Typography.sectionTitle}>{title}</Text>
        <TouchableOpacity
          onPress={onCancel}
          style={styles.confirmCloseBtn}
          accessibilityRole="button"
          accessibilityLabel="Close dialog">
          <X size={18} color={Colors.inkSecondary} />
        </TouchableOpacity>
      </View>
      <Text style={Typography.body}>{message}</Text>
      <View style={styles.confirmActions}>
        <AtelierButton
          label={cancelLabel}
          variant="secondary"
          onPress={onCancel}
          disabled={loading}
          style={styles.confirmFlexBtn}
        />
        <AtelierButton
          label={confirmLabel}
          variant={destructive ? 'danger' : 'primary'}
          onPress={onConfirm}
          loading={loading}
          style={styles.confirmFlexBtn}
        />
      </View>
    </View>
  </BottomSheetModal>
);

/* ── NotificationItem ─────────────────────────────────────────────────────── */

export const NotificationItem: React.FC<{
  item: PartnerNotification;
  onPress: () => void;
  onDelete?: () => void;
}> = ({ item, onPress, onDelete }) => {
  const swipeX = useRef(new Animated.Value(0)).current;
  const actionWidth = 86;
  const revealed = useRef(false);
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderMove: (_, gesture) => {
        const base = revealed.current ? -actionWidth : 0;
        swipeX.setValue(
          Math.max(-actionWidth, Math.min(0, base + gesture.dx)),
        );
      },
      onPanResponderRelease: (_, gesture) => {
        const shouldReveal =
          revealed.current
            ? gesture.dx > -actionWidth / 2
              ? false
              : true
            : gesture.dx < -42;
        revealed.current = shouldReveal;
        Animated.timing(swipeX, {
          toValue: shouldReveal ? -actionWidth : 0,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  const icon =
    item.category === 'PAYMENT' || item.category === 'SUBSCRIPTION' ? (
      <CreditCard size={17} color={Colors.goldDeep} />
    ) : item.category === 'ENQUIRY' ? (
      <CalendarCheck size={17} color={Colors.forestDeep} />
    ) : item.category === 'VERIFICATION' ? (
      <ShieldCheck size={17} color={Colors.forestDeep} />
    ) : (
      <Bell size={17} color={Colors.forestDeep} />
    );

  return (
    <View style={styles.notifSwipeRoot}>
      {onDelete ? (
        <View style={styles.notifDeleteReveal}>
          <TouchableOpacity
            style={styles.notifDeleteButton}
            onPress={onDelete}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${item.title}`}>
            <Trash2 size={17} color={Colors.inkInverse} />
            <Text style={styles.notifDeleteText}>Delete</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <Animated.View
        style={[
          styles.notifSwipeContent,
          { transform: [{ translateX: swipeX }] },
        ]}
        {...panResponder.panHandlers}>
        <TouchableOpacity
          style={[styles.notifCard, !item.isRead && styles.notifCardUnread]}
          onPress={() => {
            if (revealed.current) {
              revealed.current = false;
              Animated.timing(swipeX, {
                toValue: 0,
                duration: 180,
                useNativeDriver: true,
              }).start();
              return;
            }
            onPress();
          }}
          activeOpacity={0.82}
          accessibilityRole="button">
          <View style={styles.notifIcon}>{icon}</View>
          <View style={styles.notifCopy}>
            <View style={styles.notifTitleRow}>
              <Text style={[Typography.bodyStrong, { flex: 1 }]} numberOfLines={1}>
                {item.title}
              </Text>
              {!item.isRead ? <View style={styles.notifDot} /> : null}
            </View>
            <Text style={Typography.body} numberOfLines={2}>
              {item.body}
            </Text>
            <Text style={Typography.caption}>
              {formatRelativeDateDisplay(item.createdAt)}
            </Text>
          </View>
          {onDelete ? (
            <TouchableOpacity
              onPress={onDelete}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${item.title}`}>
              <Trash2 size={16} color={Colors.inkMuted} />
            </TouchableOpacity>
          ) : null}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerRoot: {
    gap: Spacing.xs,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
  },
  headerBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: MIN_TOUCH_TARGET,
    paddingRight: Spacing.sm,
  },
  headerBackText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  headerTitleBlock: {
    gap: 4,
  },
  bannerRoot: {
    backgroundColor: Colors.softAqua,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.soft,
  },
  bannerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: 4,
  },
  bannerLogo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surface,
  },
  bannerBrandText: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    fontWeight: '700',
    color: Colors.forestDeep,
  },
  bannerTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    color: Colors.inkPrimary,
  },
  bannerSubtitle: {
    fontFamily: FontFamilies.sans,
    fontSize: 13.5,
    color: Colors.inkSecondary,
  },
  bannerProgressTrack: {
    marginTop: Spacing.xs,
    height: 4,
    width: 120,
    borderRadius: 2,
    backgroundColor: 'rgba(38, 61, 55, 0.16)',
    overflow: 'hidden',
  },
  bannerProgressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: Colors.forest,
  },
  progressRoot: {
    gap: Spacing.xs,
  },
  progressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  stepPill: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  stepPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: Colors.forestDeep,
  },
  progressTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkSecondary,
  },
  progressTrack: {
    height: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivoryDeep,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: Radii.pill,
    backgroundColor: Colors.forestDeep,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 2,
  },
  stepperTrack: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: 2,
    backgroundColor: Colors.border,
  },
  stepperProgress: {
    position: 'absolute',
    left: 12,
    height: 2,
    backgroundColor: Colors.forest,
  },
  stepperNode: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperNodeCompleted: {
    backgroundColor: Colors.forest,
    borderColor: Colors.forest,
  },
  stepperNodeCurrent: {
    backgroundColor: Colors.forestDeep,
    borderColor: Colors.forestDeep,
    transform: [{ scale: 1.08 }],
  },
  stepperNodeText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  stepperNodeTextCurrent: {
    color: Colors.inkInverse,
  },
  stepperLine: {
    flex: 1,
    height: 2,
    backgroundColor: Colors.border,
    marginHorizontal: 3,
  },
  stepperLineCompleted: {
    backgroundColor: Colors.forest,
  },
  premiumCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.base,
    ...Shadows.card,
  },
  premiumCardWarm: {
    backgroundColor: Colors.surfaceWarm,
    borderColor: Colors.borderSubtle,
  },
  premiumCardGold: {
    backgroundColor: Colors.goldPale,
    borderColor: Colors.pendingBorder,
  },
  docCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
    ...Shadows.soft,
  },
  docCardUploaded: {
    borderColor: Colors.verifiedBorder,
    backgroundColor: Colors.surface,
  },
  docCardFailed: {
    borderColor: Colors.dangerBorder,
    backgroundColor: Colors.dangerBg,
  },
  docCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  docIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docIconCircleUploaded: {
    backgroundColor: Colors.verifiedBg,
  },
  docIconCircleFailed: {
    backgroundColor: Colors.surface,
  },
  docCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  docTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  docTitleText: {
    flex: 1,
  },
  reqBadge: {
    backgroundColor: Colors.ivoryWarm,
    flexShrink: 0,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  reqBadgeOptional: {
    backgroundColor: Colors.borderSubtle,
  },
  reqBadgeDone: {
    backgroundColor: Colors.verifiedBg,
  },
  reqBadgeText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 10,
    fontWeight: '700',
    color: Colors.forestDeep,
  },
  reqBadgeTextOptional: {
    color: Colors.inkMuted,
  },
  reqBadgeTextDone: {
    color: Colors.verifiedText,
  },
  docMetaActive: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  docMetaSuccess: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.verifiedText,
  },
  docProgressWrap: {
    paddingTop: 2,
  },
  docErrorText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.error,
  },
  docActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  docActionBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: Colors.forestDeep,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  docActionBtnPrimaryText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkInverse,
  },
  docActionBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    gap: 5,
    backgroundColor: Colors.ivoryWarm,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  docActionBtnSecondaryText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.forestDeep,
  },
  docActionBtnDanger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    gap: 5,
    backgroundColor: Colors.dangerBg,
    borderWidth: 1,
    borderColor: Colors.dangerBorder,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  docActionBtnDangerText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.error,
  },
  confirmSheet: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  confirmHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  confirmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  confirmCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  confirmFlexBtn: {
    flex: 1,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  notifCardUnread: {
    backgroundColor: Colors.surfaceWarm,
    borderColor: Colors.border,
  },
  notifSwipeRoot: {
    minHeight: 96,
    borderRadius: Radii.lg,
    backgroundColor: Colors.dangerBg,
    overflow: 'hidden',
  },
  notifSwipeContent: {
    width: '100%',
  },
  notifDeleteReveal: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDeleteButton: {
    width: 86,
    flex: 1,
    backgroundColor: Colors.dangerText,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  notifDeleteText: {
    ...Typography.captionStrong,
    color: Colors.inkInverse,
  },
  notifIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifCopy: {
    flex: 1,
    gap: 3,
  },
  notifTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  notifDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.forestDeep,
  },
});
