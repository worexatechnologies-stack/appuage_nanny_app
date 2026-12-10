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

const API_BASE_URL: string | null = 'https://favorites-novels-scoop-disabilities.trycloudflare.com';

export const PARTNER_ENV_CONFIG: AppugePartnerConfig = {
  apiBaseUrl: API_BASE_URL,
  wsUrl: 'wss://favorites-novels-scoop-disabilities.trycloudflare.com',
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
