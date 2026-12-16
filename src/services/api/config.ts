/**
 * Runtime Environment Configuration for Appuge Nanny Partner.
 *
 * Leave `apiBaseUrl` and `wsUrl` unset (`null`) until connected to the live
 * Appuge Partner backend API. Builds without a remote API run in the local
 * demo sandbox so release APKs remain testable on physical devices.
 */
export interface AppugePartnerConfig {
  apiBaseUrl: string | null;
  wsUrl: string | null;
  requestTimeoutMs: number;
  allowDemoSandbox: boolean;
}

function readEnvString(key: string): string | null {
  const env = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const val = env?.[key]?.trim();
  return val ? val : null;
}

const DEFAULT_API_BASE_URL: string | null =
  'https://lewis-misc-dog-dividend.trycloudflare.com';

export const NANNY_LIVE_WS_PATH = '/api/v1/nannies/live';

const API_BASE_URL: string | null =
  readEnvString('APPUGE_API_BASE_URL') ||
  readEnvString('API_BASE_URL') ||
  DEFAULT_API_BASE_URL;

const WS_BASE_URL: string | null =
  readEnvString('APPUGE_WS_URL') ||
  readEnvString('WS_URL') ||
  (API_BASE_URL
    ? `${API_BASE_URL.replace(/\/+$/, '')
        .replace(/^http:/i, 'ws:')
        .replace(/^https:/i, 'wss:')}${NANNY_LIVE_WS_PATH}`
    : null);

export const APP_VERSION = '0.0.1';

export const PARTNER_ENV_CONFIG: AppugePartnerConfig = {
  apiBaseUrl: API_BASE_URL,
  wsUrl: WS_BASE_URL,
  requestTimeoutMs: 12000,
  allowDemoSandbox: !API_BASE_URL,
};

export const GOOGLE_OAUTH_WEB_CLIENT_ID =
  '282111350239-8asd3h1pjof15vm6k6tn94uvt0m4rg8j.apps.googleusercontent.com';

export function isRemoteBackendConfigured(
  config: AppugePartnerConfig = PARTNER_ENV_CONFIG,
): boolean {
  return Boolean(config.apiBaseUrl && config.apiBaseUrl.trim().length > 0);
}
