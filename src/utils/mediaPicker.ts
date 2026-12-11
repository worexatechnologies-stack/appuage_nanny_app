import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { keepLocalCopy, pick, types } from '@react-native-documents/picker';

export interface PickedMediaAsset {
  uri: string;
  fileName: string;
  mimeType: string;
  fileSize?: number;
}

export interface MediaPickResult {
  asset?: PickedMediaAsset;
  cancelled?: boolean;
  error?: string;
}

export type FilePickSource = 'camera' | 'gallery' | 'files';

const EXTENSION_MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  gif: 'image/gif',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
};

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif']);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MiB

function getExtension(fileName?: string | null): string {
  if (!fileName) {
    return '';
  }
  const idx = fileName.lastIndexOf('.');
  if (idx < 0 || idx === fileName.length - 1) {
    return '';
  }
  return fileName.slice(idx + 1).trim().toLowerCase();
}

function inferMimeType(fileName?: string | null, rawType?: string | null): string {
  const normalized = rawType?.trim().toLowerCase();
  if (normalized && normalized !== 'application/octet-stream') {
    return normalized;
  }
  const ext = getExtension(fileName);
  if (ext && EXTENSION_MIME_MAP[ext]) {
    return EXTENSION_MIME_MAP[ext];
  }
  return normalized || 'application/octet-stream';
}

function isImageFile(fileName?: string | null, mimeType?: string | null): boolean {
  if (mimeType && mimeType.toLowerCase().startsWith('image/')) {
    return true;
  }
  const ext = getExtension(fileName);
  return Boolean(ext && IMAGE_EXTENSIONS.has(ext));
}

function ensureFileNameExtension(fileName: string, mimeType: string): string {
  if (getExtension(fileName)) {
    return fileName;
  }
  if (mimeType === 'application/pdf') {
    return `${fileName}.pdf`;
  }
  if (mimeType.startsWith('image/')) {
    const sub = mimeType.split('/')[1] || 'jpg';
    const ext = sub === 'jpeg' ? 'jpg' : sub.split(';')[0];
    return `${fileName}.${ext}`;
  }
  return fileName;
}

export async function pickImageFromCamera(options?: {
  useFrontCamera?: boolean;
}): Promise<MediaPickResult> {
  try {
    const result = await launchCamera({
      mediaType: 'photo',
      cameraType: options?.useFrontCamera ? 'front' : 'back',
      quality: 0.8,
      maxWidth: 1600,
      maxHeight: 1600,
      saveToPhotos: false,
    });

    if (result.didCancel) {
      return { cancelled: true };
    }

    if (result.errorCode) {
      if (result.errorCode === 'camera_unavailable') {
        return { error: 'Camera is unavailable on this device.' };
      }
      if (result.errorCode === 'permission') {
        return { error: 'Camera permission is required to take a photo.' };
      }
      return { error: result.errorMessage || 'Unable to open camera.' };
    }

    const picked = result.assets?.[0];
    if (!picked?.uri) {
      return { error: 'No photo was captured.' };
    }

    const mimeType = inferMimeType(picked.fileName, picked.type || 'image/jpeg');
    if (picked.fileSize && picked.fileSize > MAX_FILE_SIZE_BYTES) {
      return {
        error: 'Photo is too large (max 5 MiB). Please try again.',
      };
    }

    return {
      asset: {
        uri: picked.uri,
        fileName: ensureFileNameExtension(
          picked.fileName || `camera-${Date.now()}.jpg`,
          mimeType,
        ),
        mimeType,
        fileSize: picked.fileSize,
      },
    };
  } catch {
    return { error: 'Unable to open camera.' };
  }
}

export async function pickImageFromGallery(): Promise<MediaPickResult> {
  try {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
      quality: 0.8,
      maxWidth: 1600,
      maxHeight: 1600,
    });

    if (result.didCancel) {
      return { cancelled: true };
    }

    if (result.errorCode) {
      if (result.errorCode === 'permission') {
        return {
          error: 'Photo library permission is required to select a photo.',
        };
      }
      return { error: result.errorMessage || 'Unable to open photo library.' };
    }

    const picked = result.assets?.[0];
    if (!picked?.uri) {
      return { error: 'No image was selected.' };
    }

    const mimeType = inferMimeType(picked.fileName, picked.type || 'image/jpeg');
    if (picked.type && !isImageFile(picked.fileName, mimeType)) {
      return {
        error: 'Please select an image file.',
      };
    }

    if (picked.fileSize && picked.fileSize > MAX_FILE_SIZE_BYTES) {
      return {
        error: 'Image is too large (max 5 MiB). Please choose a smaller photo.',
      };
    }

    return {
      asset: {
        uri: picked.uri,
        fileName: ensureFileNameExtension(
          picked.fileName || `photo-${Date.now()}.jpg`,
          mimeType,
        ),
        mimeType,
        fileSize: picked.fileSize,
      },
    };
  } catch {
    return { error: 'Unable to open photo library.' };
  }
}

export async function pickDocumentOrImage(options?: {
  imagesOnly?: boolean;
}): Promise<MediaPickResult> {
  try {
    // Use a single MIME filter (*/* or image/*) so Android file managers do not
    // receive an invalid pipe-joined intent type and show all selectable files cleanly.
    const results = await pick({
      type: [options?.imagesOnly ? types.images : types.allFiles],
      allowMultiSelection: false,
      allowVirtualFiles: true,
    });
    const picked = results[0];
    if (!picked?.uri) {
      return { error: 'No file was selected.' };
    }

    const virtualExportMime = picked.isVirtual
      ? picked.convertibleToMimeTypes?.[0]?.mimeType || 'application/pdf'
      : undefined;
    const rawName = picked.name || `document-${Date.now()}`;
    const mimeType = inferMimeType(
      rawName,
      virtualExportMime || picked.type,
    );

    if (options?.imagesOnly && !isImageFile(rawName, mimeType)) {
      return {
        error: 'Please select an image file (JPEG, PNG, or WebP).',
      };
    }

    if (picked.size && picked.size > MAX_FILE_SIZE_BYTES) {
      return {
        error: 'File is too large (max 5 MiB). Please choose a smaller file.',
      };
    }

    const fileName = ensureFileNameExtension(rawName, mimeType);
    let resolvedUri = picked.uri;

    // Copy content:// and virtual cloud files (Drive, Downloads, File Managers)
    // into app cache so multipart FormData upload always reads a real file:// URI.
    if (picked.isVirtual || picked.uri.startsWith('content://')) {
      try {
        const [copyResult] = await keepLocalCopy({
          files: [
            {
              uri: picked.uri,
              fileName,
              ...(virtualExportMime
                ? { convertVirtualFileToType: virtualExportMime }
                : {}),
            },
          ],
          destination: 'cachesDirectory',
        });
        if (copyResult?.status === 'success' && copyResult.localUri) {
          resolvedUri = copyResult.localUri;
        } else if (picked.isVirtual) {
          return {
            error:
              copyResult?.status === 'error'
                ? copyResult.copyError
                : 'Unable to export cloud file. Please save it locally and try again.',
          };
        }
      } catch {
        if (picked.isVirtual) {
          return {
            error:
              'Unable to export cloud file. Please download it to your device and try again.',
          };
        }
      }
    }

    return {
      asset: {
        uri: resolvedUri,
        fileName,
        mimeType,
        fileSize: picked.size ?? undefined,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '';
    if (
      message.toLowerCase().includes('cancel') ||
      (typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: string }).code === 'OPERATION_CANCELED')
    ) {
      return { cancelled: true };
    }
    return { error: 'Unable to open file picker.' };
  }
}

export async function pickMediaFromSource(
  source: FilePickSource,
  options?: { imagesOnly?: boolean; useFrontCamera?: boolean },
): Promise<MediaPickResult> {
  if (source === 'camera') {
    return pickImageFromCamera({ useFrontCamera: options?.useFrontCamera });
  }
  if (source === 'gallery') {
    return pickImageFromGallery();
  }
  return pickDocumentOrImage({ imagesOnly: options?.imagesOnly });
}
