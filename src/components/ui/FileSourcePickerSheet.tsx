import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, FolderOpen, Images, X } from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';
import {
  FilePickSource,
  MediaPickResult,
  pickMediaFromSource,
} from '../../utils/mediaPicker';

export interface FileSourcePickerRequest {
  title?: string;
  subtitle?: string;
  imagesOnly?: boolean;
  cameraOnly?: boolean;
  useFrontCamera?: boolean;
}

export interface FileSourcePickerSheetProps extends FileSourcePickerRequest {
  visible: boolean;
  onSelect: (source: FilePickSource | null) => void;
}

/**
 * Inline bottom-sheet chooser (Camera, Photo Gallery, Browse Device Files)
 * rendered inside the host screen or Modal so it works reliably on Android and iOS
 * without stacked native Modal conflicts.
 */
export const FileSourcePickerSheet: React.FC<FileSourcePickerSheetProps> = ({
  visible,
  title,
  subtitle,
  imagesOnly = false,
  cameraOnly = false,
  onSelect,
}) => {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onSelect(null);
      return true;
    });
    return () => sub.remove();
  }, [visible, onSelect]);

  if (!visible) {
    return null;
  }

  const sheetTitle =
    title || (imagesOnly ? 'Upload Photo' : 'Upload Document');
  const sheetSubtitle =
    subtitle ||
    (cameraOnly
      ? 'Take a live photo using your phone camera'
      : imagesOnly
        ? 'Choose a photo from your camera, gallery, or files'
        : 'Choose a file from your camera, photo gallery, or device storage');

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      <TouchableWithoutFeedback onPress={() => onSelect(null)}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <View
        style={[
          styles.sheetCard,
          { paddingBottom: Math.max(insets.bottom + 14, Spacing.lg) },
        ]}>
        <View style={styles.handle} />

        <View style={styles.headerRow}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>{sheetTitle}</Text>
            <Text style={styles.subtitle}>{sheetSubtitle}</Text>
          </View>
          <TouchableOpacity
            onPress={() => onSelect(null)}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close upload options">
            <X size={18} color={Colors.inkSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.optionsList}>
          <TouchableOpacity
            style={styles.optionRow}
            onPress={() => onSelect('camera')}
            activeOpacity={0.75}
            accessibilityRole="button">
            <View style={styles.optionIconWrap}>
              <Camera size={20} color={Colors.forestDeep} />
            </View>
            <View style={styles.optionTextWrap}>
              <Text style={styles.optionTitle}>Take Photo</Text>
              <Text style={styles.optionDesc}>
                Capture directly with your phone camera
              </Text>
            </View>
          </TouchableOpacity>

          {!cameraOnly ? (
            <>
              <TouchableOpacity
                style={styles.optionRow}
                onPress={() => onSelect('gallery')}
                activeOpacity={0.75}
                accessibilityRole="button">
                <View style={styles.optionIconWrap}>
                  <Images size={20} color={Colors.forestDeep} />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionTitle}>Photo Gallery</Text>
                  <Text style={styles.optionDesc}>
                    Select an existing image from your photos
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionRow}
                onPress={() => onSelect('files')}
                activeOpacity={0.75}
                accessibilityRole="button">
                <View style={styles.optionIconWrap}>
                  <FolderOpen size={20} color={Colors.forestDeep} />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionTitle}>Browse Device Files</Text>
                  <Text style={styles.optionDesc}>
                    {imagesOnly
                      ? 'Pick an image from Files, Downloads, or Drive'
                      : 'Pick a PDF, image, or document from storage & Drive'}
                  </Text>
                </View>
              </TouchableOpacity>
            </>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => onSelect(null)}
          activeOpacity={0.75}
          accessibilityRole="button">
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

/**
 * Promise-based controller hook for FileSourcePickerSheet.
 */
export function useFileSourcePicker() {
  const [request, setRequest] = useState<FileSourcePickerRequest | null>(null);
  const resolverRef = useRef<((source: FilePickSource | null) => void) | null>(
    null,
  );

  useEffect(() => {
    return () => {
      resolverRef.current?.(null);
      resolverRef.current = null;
    };
  }, []);

  const chooseSource = useCallback(
    (options?: FileSourcePickerRequest): Promise<FilePickSource | null> => {
      if (resolverRef.current) {
        resolverRef.current(null);
      }
      setRequest(options || {});
      return new Promise(resolve => {
        resolverRef.current = resolve;
      });
    },
    [],
  );

  const handleSelect = useCallback((source: FilePickSource | null) => {
    setRequest(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(source);
  }, []);

  const pickWithChooser = useCallback(
    async (options?: FileSourcePickerRequest): Promise<MediaPickResult> => {
      const source = await chooseSource(options);
      if (!source) {
        return { cancelled: true };
      }
      return pickMediaFromSource(source, {
        imagesOnly: options?.imagesOnly,
        useFrontCamera: options?.useFrontCamera,
      });
    },
    [chooseSource],
  );

  const sheetProps: FileSourcePickerSheetProps = {
    visible: request !== null,
    title: request?.title,
    subtitle: request?.subtitle,
    imagesOnly: request?.imagesOnly,
    cameraOnly: request?.cameraOnly,
    useFrontCamera: request?.useFrontCamera,
    onSelect: handleSelect,
  };

  return { sheetProps, pickWithChooser };
}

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
    backgroundColor: 'rgba(22, 40, 30, 0.45)',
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
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...Typography.sectionTitle,
    color: Colors.inkPrimary,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.inkSecondary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {
    gap: Spacing.xs,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: MIN_TOUCH_TARGET + 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.lg,
    backgroundColor: Colors.ivory,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  optionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextWrap: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    color: Colors.inkPrimary,
  },
  optionDesc: {
    ...Typography.caption,
    color: Colors.inkSecondary,
  },
  cancelBtn: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: Radii.lg,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  cancelText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    color: Colors.forestDeep,
  },
});
