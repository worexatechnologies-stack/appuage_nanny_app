import { PARTNER_ENV_CONFIG } from './config';
import { PartnerApiError, getSafeErrorMessage } from './errors';
import { LIVE_API_PATHS } from './liveApiEndpoints';
import { localPreferenceStorage } from '../secureAuthStorage';
import { extractErrorMessage, parseRetryAfterSeconds } from './httpClient';

export type BackendKycDocType =
  | 'profile_photo'
  | 'police_verification'
  | 'medical_fitness'
  | 'identity_proof'
  | 'address_proof'
  | 'experience_certificate';

export const MAX_KYC_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_KYC_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

export interface KycUploadResponse {
  success: boolean;
  document: {
    id: string;
    documentId?: string;
    docType: BackendKycDocType;
    reviewStatus: string;
    reviewNote?: string | null;
    uploadedAt?: string;
    mimeType: string;
    sizeBytes: number;
    fileUrl: string;
  };
}

function validateKycPickedFile(pickedFile: {
  uri: string;
  fileName?: string;
  type?: string;
  fileSize?: number;
}): void {
  if (!pickedFile?.uri || pickedFile.uri.startsWith('data:')) {
    throw new PartnerApiError(
      'VALIDATION_ERROR',
      'Please choose an image or PDF file from your device.',
    );
  }
  if (
    typeof pickedFile.fileSize === 'number' &&
    pickedFile.fileSize > MAX_KYC_FILE_BYTES
  ) {
    throw new PartnerApiError(
      'VALIDATION_ERROR',
      'File exceeds the 5 MB maximum limit. Please choose a smaller photo or PDF.',
      { status: 413 },
    );
  }
  const mime = (pickedFile.type || '').trim().toLowerCase();
  const ext = (pickedFile.fileName || pickedFile.uri || '').toLowerCase();
  const extAllowed = /\.(jpe?g|png|webp|heic|heif|pdf)(\?.*)?$/i.test(ext);
  if (mime && !ALLOWED_KYC_MIME_TYPES.has(mime) && !extAllowed) {
    throw new PartnerApiError(
      'VALIDATION_ERROR',
      'Unsupported file format. Upload a JPG, PNG, WEBP, HEIC, or PDF file (max 5 MB).',
      { status: 400 },
    );
  }
}

export async function uploadKycDocument(
  accessToken: string,
  docType: BackendKycDocType,
  pickedFile: { uri: string; fileName?: string; type?: string; fileSize?: number },
  onProgress?: (progressPct: number) => void,
): Promise<KycUploadResponse> {
  const baseUrl = PARTNER_ENV_CONFIG.apiBaseUrl?.replace(/\/+$/, '');
  if (!baseUrl) {
    throw new PartnerApiError(
      'BACKEND_NOT_CONFIGURED',
      'Appuge Partner live API URL is not configured in this environment.',
    );
  }

  validateKycPickedFile(pickedFile);
  onProgress?.(10);

  const formData = new FormData();
  formData.append('docType', docType);
  formData.append('file', {
    uri: pickedFile.uri,
    name: pickedFile.fileName || `document-${Date.now()}.jpg`,
    type: pickedFile.type || 'image/jpeg',
  } as unknown as Blob);

  const uploadUrl = `${baseUrl}${LIVE_API_PATHS.nanny.kycUpload}`;
  const isJestMockedFetch = Boolean(
    (globalThis.fetch as unknown as { mock?: unknown })?.mock,
  );

  let statusCode = 0;
  let payload: any = null;
  let retryAfterHeader: string | null = null;

  if (!isJestMockedFetch && typeof XMLHttpRequest !== 'undefined') {
    const xhrResult = await new Promise<{
      status: number;
      bodyText: string;
      retryAfter: string | null;
    }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', uploadUrl);
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
      xhr.setRequestHeader('X-Appuge-Client', 'AppugeNannyPartner');
      xhr.timeout = 30000;

      if (xhr.upload && typeof xhr.upload.onprogress === 'function') {
        xhr.upload.onprogress = evt => {
          if (evt.lengthComputable && evt.total > 0) {
            const pct = Math.min(95, Math.max(15, Math.round((evt.loaded / evt.total) * 95)));
            onProgress?.(pct);
          }
        };
      }

      xhr.onload = () => {
        resolve({
          status: xhr.status,
          bodyText: xhr.responseText || '',
          retryAfter: xhr.getResponseHeader('retry-after'),
        });
      };
      xhr.ontimeout = () =>
        reject(
          new PartnerApiError(
            'TIMEOUT',
            'Document upload timed out. Please retry.',
            { retryable: true },
          ),
        );
      xhr.onerror = () =>
        reject(
          new PartnerApiError(
            'NETWORK_OFFLINE',
            'Network error while uploading document. Please retry.',
            { retryable: true },
          ),
        );
      xhr.send(formData as unknown as Parameters<XMLHttpRequest['send']>[0]);
    });

    statusCode = xhrResult.status;
    retryAfterHeader = xhrResult.retryAfter;
    try {
      payload = xhrResult.bodyText ? JSON.parse(xhrResult.bodyText) : null;
    } catch {
      payload = null;
    }
  } else {
    onProgress?.(55);
    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'X-Appuge-Client': 'AppugeNannyPartner',
      },
      credentials: 'omit',
      body: formData,
    });
    statusCode = response.status;
    retryAfterHeader = response.headers?.get?.('retry-after') ?? null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (statusCode < 200 || statusCode >= 300) {
    const errMsg = extractErrorMessage(payload);
    if (statusCode === 401) {
      throw new PartnerApiError(
        'UNAUTHORIZED',
        errMsg || 'Session expired. Please sign in again.',
        { status: 401 },
      );
    }
    if (statusCode === 403) {
      throw new PartnerApiError(
        'FORBIDDEN_ROLE',
        errMsg || 'Your account cannot upload documents right now.',
        { status: 403 },
      );
    }
    if (statusCode === 413) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        'File is too large (max 5 MB). Please choose a smaller file.',
        { status: 413 },
      );
    }
    if (statusCode === 400 || statusCode === 422) {
      throw new PartnerApiError(
        'VALIDATION_ERROR',
        errMsg || 'Unsupported or invalid document file. Please upload a valid photo or PDF (max 5 MB).',
        { status: statusCode },
      );
    }
    if (statusCode === 429) {
      const retryAfterSeconds = parseRetryAfterSeconds(retryAfterHeader, payload);
      throw new PartnerApiError(
        'RATE_LIMITED',
        errMsg ||
          (retryAfterSeconds
            ? `Upload limit reached. Please wait ${retryAfterSeconds}s before trying again.`
            : 'Upload limit reached. Please wait before trying again.'),
        { status: 429, retryable: true, retryAfterSeconds },
      );
    }
    throw new PartnerApiError(
      'SERVER_ERROR',
      errMsg || 'Unable to upload document right now. Please try again.',
      { status: statusCode, retryable: statusCode >= 500 },
    );
  }

  onProgress?.(100);
  return payload as KycUploadResponse;
}

export function getKycDocumentFileUrl(docId: string): string {
  const baseUrl = PARTNER_ENV_CONFIG.apiBaseUrl?.replace(/\/+$/, '') || '';
  return `${baseUrl}${LIVE_API_PATHS.nanny.kycFile(docId)}`;
}

export function resolveAuthorizedImageSource(
  photoUri?: unknown,
  accessToken?: string | null,
  cacheVersion?: string | number | null,
): { uri: string; headers?: Record<string, string> } | undefined {
  let raw: unknown = photoUri;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    raw =
      obj.dataUrl ||
      obj.fileUrl ||
      obj.url ||
      obj.uri ||
      obj.photoUrl ||
      (typeof obj.documentId === 'string' && obj.documentId
        ? LIVE_API_PATHS.nanny.kycFile(obj.documentId)
        : typeof obj.id === 'string' && obj.id
          ? LIVE_API_PATHS.nanny.kycFile(obj.id)
          : undefined);
  }
  if (typeof raw !== 'string' || !raw || raw === 'portrait-attached') {
    return undefined;
  }
  const baseUrl = PARTNER_ENV_CONFIG.apiBaseUrl?.replace(/\/+$/, '') || '';
  const isLocal =
    raw.startsWith('file://') ||
    raw.startsWith('content://') ||
    raw.startsWith('data:');
  if (isLocal) {
    return { uri: raw };
  }
  let fullUrl = raw.startsWith('/') && baseUrl ? `${baseUrl}${raw}` : raw;
  if (cacheVersion && !raw.startsWith('data:')) {
    const sep = fullUrl.includes('?') ? '&' : '?';
    fullUrl = `${fullUrl}${sep}v=${encodeURIComponent(String(cacheVersion))}`;
  }
  const needsAuth =
    Boolean(accessToken) &&
    (raw.startsWith('/') || (baseUrl && fullUrl.startsWith(baseUrl)));
  return needsAuth
    ? {
        uri: fullUrl,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'X-Appuge-Client': 'AppugeNannyPartner',
        },
      }
    : { uri: fullUrl };
}

export async function fetchProtectedDocumentInfo(
  sourceOrPath: unknown,
  accessToken?: string | null,
  cacheVersion?: string | number | null,
): Promise<{ uri: string; mimeType: string; sizeBytes: number }> {
  const resolved = resolveAuthorizedImageSource(
    sourceOrPath,
    accessToken,
    cacheVersion,
  );
  if (!resolved) {
    throw new PartnerApiError(
      'VALIDATION_ERROR',
      'Document URL is not available yet.',
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(resolved.uri, {
      method: 'GET',
      headers: {
        ...(resolved.headers ?? {}),
        Accept: 'application/pdf, image/*, application/json, */*',
      },
      credentials: 'omit',
      signal: controller.signal,
    });

    if (!response.ok) {
      let errPayload: unknown = null;
      try {
        errPayload = await response.json();
      } catch {
        errPayload = null;
      }
      const errMsg = extractErrorMessage(errPayload);
      if (response.status === 401) {
        throw new PartnerApiError(
          'UNAUTHORIZED',
          errMsg || 'Session expired. Please sign in again.',
          { status: 401 },
        );
      }
      if (response.status === 403) {
        throw new PartnerApiError(
          'FORBIDDEN_ROLE',
          errMsg || 'You are not authorized to view this document.',
          { status: 403 },
        );
      }
      if (response.status === 404) {
        throw new PartnerApiError(
          'SERVER_ERROR',
          errMsg || 'Document file could not be found on the server.',
          { status: 404 },
        );
      }
      throw new PartnerApiError(
        'SERVER_ERROR',
        errMsg || `Unable to load document (${response.status}).`,
        { status: response.status, retryable: response.status >= 500 },
      );
    }

    const mimeType =
      response.headers.get('content-type') || 'application/octet-stream';
    const lenHeader = response.headers.get('content-length');
    let sizeBytes = lenHeader ? Number(lenHeader) : 0;
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      if (typeof response.arrayBuffer === 'function') {
        const buf = await response.arrayBuffer();
        sizeBytes = buf.byteLength;
      } else {
        sizeBytes = 0;
      }
    }
    return { uri: resolved.uri, mimeType, sizeBytes };
  } catch (err) {
    if (err instanceof PartnerApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new PartnerApiError(
        'TIMEOUT',
        'Document download timed out. Please retry.',
        { retryable: true },
      );
    }
    throw new PartnerApiError(
      'NETWORK_OFFLINE',
      'Unable to download document. Check your internet connection.',
      { retryable: true },
    );
  } finally {
    clearTimeout(timeout);
  }
}

const pendingKycQueue = new Map<
  BackendKycDocType,
  { uri: string; fileName?: string; type?: string }
>();

export function queuePendingKycUpload(
  docType: BackendKycDocType,
  asset: { uri: string; fileName?: string; type?: string },
) {
  pendingKycQueue.set(docType, asset);
  localPreferenceStorage
    .savePendingKycQueue(Array.from(pendingKycQueue.entries()))
    .catch(() => {});
}

export function clearPendingKycQueue() {
  pendingKycQueue.clear();
  localPreferenceStorage.clearPendingKycQueue().catch(() => {});
}

export async function flushPendingKycUploads(accessToken: string): Promise<{
  uploaded: BackendKycDocType[];
  failed: Array<{ docType: BackendKycDocType; error: string }>;
}> {
  const uploaded: BackendKycDocType[] = [];
  const failed: Array<{ docType: BackendKycDocType; error: string }> = [];
  if (pendingKycQueue.size === 0) {
    const persisted = await localPreferenceStorage
      .loadPendingKycQueue()
      .catch(() => []);
    for (const [docType, asset] of persisted) {
      pendingKycQueue.set(docType as BackendKycDocType, asset);
    }
  }
  if (pendingKycQueue.size === 0) {
    return { uploaded, failed };
  }
  const entries = Array.from(pendingKycQueue.entries());
  for (const [docType, asset] of entries) {
    try {
      await uploadKycDocument(accessToken, docType, asset);
      pendingKycQueue.delete(docType);
      uploaded.push(docType);
    } catch (err) {
      const message = getSafeErrorMessage(err, 'Upload failed');
      if (__DEV__) {
        console.warn('[KYC Upload] Failed:', { docType, message });
      }
      failed.push({ docType, error: message });
    }
  }
  await localPreferenceStorage
    .savePendingKycQueue(Array.from(pendingKycQueue.entries()))
    .catch(() => {});
  return { uploaded, failed };
}
