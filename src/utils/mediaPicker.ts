import { launchImageLibrary } from 'react-native-image-picker';
import { pick, types } from '@react-native-documents/picker';

export interface PickedMediaAsset {
  uri: string;
  fileName: string;
  mimeType: string;
  fileSize?: number;
}

const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
];

const ALLOWED_DOCUMENT_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  'application/pdf',
];

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MiB

export async function pickImageFromGallery(): Promise<{
  asset?: PickedMediaAsset;
  cancelled?: boolean;
  error?: string;
}> {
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

    const mimeType = (picked.type || 'image/jpeg').toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimeType)) {
      return {
        error: 'Unsupported image format. Please choose a JPG or PNG photo.',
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
        fileName: picked.fileName || `photo-${Date.now()}.jpg`,
        mimeType,
        fileSize: picked.fileSize,
      },
    };
  } catch {
    return { error: 'Unable to open photo library.' };
  }
}

export async function pickDocumentOrImage(): Promise<{
  asset?: PickedMediaAsset;
  cancelled?: boolean;
  error?: string;
}> {
  try {
    const results = await pick({
      type: [types.images, types.pdf],
      allowMultiSelection: false,
    });
    const picked = results[0];
    if (!picked?.uri) {
      return { error: 'No file was selected.' };
    }

    const mimeType = (picked.type || 'application/octet-stream').toLowerCase();
    if (!ALLOWED_DOCUMENT_MIME_TYPES.includes(mimeType)) {
      return {
        error: 'Unsupported file format. Please choose a JPG, PNG, or PDF.',
      };
    }

    if (picked.size && picked.size > MAX_FILE_SIZE_BYTES) {
      return {
        error: 'File is too large (max 5 MiB). Please choose a smaller file.',
      };
    }

    return {
      asset: {
        uri: picked.uri,
        fileName: picked.name || `document-${Date.now()}`,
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
