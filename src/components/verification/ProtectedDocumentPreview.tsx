import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react-native';
import { KycDocumentRecord } from '../../types/domain';
import {
  fetchProtectedDocumentInfo,
  resolveAuthorizedImageSource,
} from '../../services/api/kycUploadService';
import { Colors, FontFamilies, Radii, Spacing, Typography } from '../../theme';

interface ProtectedDocumentPreviewProps {
  label: string;
  record?: KycDocumentRecord | null;
  accessToken?: string | null;
  cacheVersion?: string | number | null;
  onReplace?: () => void;
  replacing?: boolean;
}

function isImageDocument(record?: KycDocumentRecord | null): boolean {
  if (!record) {
    return false;
  }
  const mime = (record.mimeType || '').toLowerCase();
  if (mime.startsWith('image/')) {
    return true;
  }
  if (mime === 'application/pdf') {
    return false;
  }
  const name = (record.name || record.fileName || '').toLowerCase();
  if (name.endsWith('.pdf')) {
    return false;
  }
  return /\.(jpg|jpeg|png|webp|heic)$/i.test(name);
}

export const ProtectedDocumentPreview: React.FC<ProtectedDocumentPreviewProps> = ({
  label,
  record,
  accessToken,
  cacheVersion,
  onReplace,
  replacing = false,
}) => {
  const [retryCount, setRetryCount] = useState(0);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);

  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docVerifiedInfo, setDocVerifiedInfo] = useState<{
    mimeType: string;
    sizeBytes: number;
  } | null>(null);

  const resolvedSource = useMemo(() => {
    if (!record || typeof resolveAuthorizedImageSource !== 'function') {
      return undefined;
    }
    const versionKey = `${cacheVersion || ''}-${retryCount}`;
    return resolveAuthorizedImageSource(record, accessToken, versionKey);
  }, [record, accessToken, cacheVersion, retryCount]);

  if (!record) {
    return null;
  }

  const imageMode = isImageDocument(record);
  const hasDocUrl = Boolean(resolvedSource?.uri);

  const handleOpenNonImageDocument = async () => {
    if (docLoading || typeof fetchProtectedDocumentInfo !== 'function') {
      return;
    }
    setDocError(null);
    setDocLoading(true);
    try {
      const info = await fetchProtectedDocumentInfo(
        record,
        accessToken,
        `${cacheVersion || ''}-${retryCount}`,
      );
      setDocVerifiedInfo({
        mimeType: info.mimeType,
        sizeBytes: info.sizeBytes,
      });
    } catch (err) {
      setDocError(
        err instanceof Error
          ? err.message
          : 'Unable to load document from server.',
      );
    } finally {
      setDocLoading(false);
    }
  };

  return (
    <View style={styles.wrap}>
      {imageMode && resolvedSource ? (
        <View style={styles.imagePreviewBox}>
          {imgLoading ? (
            <View style={styles.overlayState}>
              <ActivityIndicator size="small" color={Colors.forestDeep} />
              <Text style={styles.stateText}>Loading preview...</Text>
            </View>
          ) : null}

          {imgError ? (
            <View style={styles.errorBox} testID={`doc-error-${record.docType || label}`}>
              <AlertCircle size={16} color={Colors.dangerText} />
              <Text style={styles.errorText}>{imgError}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => {
                  setImgError(null);
                  setRetryCount(c => c + 1);
                }}
                accessibilityRole="button"
                testID={`doc-retry-${record.docType || label}`}>
                <RefreshCw size={13} color={Colors.forestDeep} />
                <Text style={styles.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => setViewerOpen(true)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`View ${label}`}>
              <Image
                source={resolvedSource}
                style={styles.thumbnail}
                resizeMode="cover"
                onLoadStart={() => {
                  setImgLoading(true);
                  setImgError(null);
                }}
                onLoadEnd={() => setImgLoading(false)}
                onError={() => {
                  setImgLoading(false);
                  setImgError('Unable to load image preview. Tap Retry.');
                }}
              />
              <View style={styles.previewCaptionBar}>
                <Eye size={13} color={Colors.forestDeep} />
                <Text style={styles.previewCaptionText}>Tap to view full image</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>
      ) : hasDocUrl ? (
        <View style={styles.fileBox}>
          <View style={styles.fileTopRow}>
            <FileText size={16} color={Colors.forestDeep} />
            <Text style={styles.fileTitle} numberOfLines={1}>
              {record.name || record.fileName || `${label}.pdf`}
            </Text>
            <TouchableOpacity
              style={styles.viewBtn}
              onPress={handleOpenNonImageDocument}
              disabled={docLoading}
              accessibilityRole="button"
              testID={`doc-open-${record.docType || label}`}>
              {docLoading ? (
                <ActivityIndicator size="small" color={Colors.inkInverse} />
              ) : (
                <>
                  <Eye size={13} color={Colors.inkInverse} />
                  <Text style={styles.viewBtnText}>
                    {docVerifiedInfo ? 'Re-check' : 'View File'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {docVerifiedInfo ? (
            <View style={styles.verifiedRow}>
              <CheckCircle2 size={14} color={Colors.forestDeep} />
              <Text style={styles.verifiedText}>
                Verified on server ({docVerifiedInfo.mimeType}
                {docVerifiedInfo.sizeBytes > 0
                  ? ` · ${Math.max(1, Math.round(docVerifiedInfo.sizeBytes / 1024))} KB`
                  : ''}
                )
              </Text>
            </View>
          ) : null}

          {docError ? (
            <View style={styles.errorBox} testID={`doc-error-${record.docType || label}`}>
              <AlertCircle size={15} color={Colors.dangerText} />
              <Text style={styles.errorText}>{docError}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => {
                  setRetryCount(c => c + 1);
                  void handleOpenNonImageDocument();
                }}
                accessibilityRole="button"
                testID={`doc-retry-${record.docType || label}`}>
                <RefreshCw size={13} color={Colors.forestDeep} />
                <Text style={styles.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}

      {onReplace ? (
        <TouchableOpacity
          style={styles.replaceBtn}
          onPress={onReplace}
          disabled={replacing}
          accessibilityRole="button"
          testID={`doc-replace-${record.docType || label}`}>
          {replacing ? (
            <ActivityIndicator size="small" color={Colors.forestDeep} />
          ) : (
            <Upload size={14} color={Colors.forestDeep} />
          )}
          <Text style={styles.replaceBtnText}>
            {replacing ? 'Uploading replacement...' : 'Replace / Re-upload Document'}
          </Text>
        </TouchableOpacity>
      ) : null}

      {imageMode && resolvedSource ? (
        <Modal
          visible={viewerOpen}
          animationType="fade"
          onRequestClose={() => setViewerOpen(false)}>
          <SafeAreaView style={styles.modalRoot}>
            <View style={styles.modalHeader}>
              <Text style={[Typography.sectionTitle, { color: '#FFFFFF', flex: 1 }]}>
                {label}
              </Text>
              <TouchableOpacity
                onPress={() => setViewerOpen(false)}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel="Close document preview">
                <X size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Image
                source={resolvedSource}
                style={styles.fullImage}
                resizeMode="contain"
              />
            </View>
          </SafeAreaView>
        </Modal>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.xs,
    marginTop: 6,
  },
  imagePreviewBox: {
    borderRadius: Radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.ivoryWarm,
  },
  thumbnail: {
    width: '100%',
    height: 150,
    backgroundColor: Colors.ivoryWarm,
  },
  previewCaptionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  previewCaptionText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.forestDeep,
  },
  overlayState: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  stateText: {
    fontFamily: FontFamilies.sans,
    fontSize: 12.5,
    color: Colors.inkSecondary,
  },
  fileBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.ivoryWarm,
    padding: Spacing.sm,
    gap: 6,
  },
  fileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileTitle: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12.5,
    color: Colors.inkPrimary,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.forestDeep,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  viewBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.inkInverse,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  verifiedText: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: Colors.forestDeep,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerBg,
    borderRadius: Radii.sm,
    padding: Spacing.xs + 2,
  },
  errorText: {
    flex: 1,
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: Colors.dangerText,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surface,
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  retryBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11.5,
    color: Colors.forestDeep,
  },
  replaceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.forestDeep,
    backgroundColor: Colors.surface,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  replaceBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12.5,
    color: Colors.forestDeep,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: '#111111',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  modalCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  modalBody: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.base,
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
});
