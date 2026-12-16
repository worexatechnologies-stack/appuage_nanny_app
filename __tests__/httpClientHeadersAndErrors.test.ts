import { PartnerHttpClient } from '../src/services/api/httpClient';
import {
  PartnerApiError,
  getSafeErrorMessage,
  isRecoverableNetworkError,
  isSessionRevokedOrExpiredError,
} from '../src/services/api/errors';

describe('PartnerHttpClient & Safe Error Normalization', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test('sends originless mobile headers with X-Appuge-Client and no Origin or unwanted credentials', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => JSON.stringify({ ok: true }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = new PartnerHttpClient('https://api.appuge.test', 5000);
    await client.request('/api/v1/nanny/me', {
      method: 'GET',
      token: 'jwt-abc-123',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.credentials).toBe('omit');
    expect(init.headers).toEqual({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Appuge-Client': 'AppugeNannyPartner',
      Authorization: 'Bearer jwt-abc-123',
    });
    expect(init.headers).not.toHaveProperty('Origin');
    expect(init.headers).not.toHaveProperty('origin');

    // Unauthenticated call omits Authorization
    await client.request('/api/v1/partner/auth/login', {
      method: 'POST',
      body: { phoneOrEmail: 'test@example.com', password: 'secret' },
    });
    const [, unauthInit] = fetchMock.mock.calls[1];
    expect(unauthInit.headers).not.toHaveProperty('Authorization');
    expect(unauthInit.headers).not.toHaveProperty('Origin');
  });

  test('multipart uploadFormData lets FormData set boundary and never sets Content-Type or Origin', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => JSON.stringify({ success: true }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = new PartnerHttpClient('https://api.appuge.test', 5000);
    const formData = new FormData();
    await client.uploadFormData('/api/v1/nanny/kyc', formData, {
      token: 'tok-upload',
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers['X-Appuge-Client']).toBe('AppugeNannyPartner');
    expect(init.headers.Authorization).toBe('Bearer tok-upload');
    expect(init.headers).not.toHaveProperty('Content-Type');
    expect(init.headers).not.toHaveProperty('Origin');
  });

  test('sanitizes Postgres DLL paths, SQL, stack traces, Redis throttle misdirection, and tokens', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        headers: { get: (k: string) => (k === 'x-request-id' ? 'req-pg-1' : null) },
        text: async () =>
          JSON.stringify({
            message:
              'could not load library "C:/Program Files/PostgreSQL/18/lib/pg_trgm.dll": An Application Control policy has blocked this file.',
          }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: { get: () => null },
        text: async () =>
          JSON.stringify({
            message: 'We cannot send a verification code right now.',
            requestId: 'req-redis-2',
          }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 502,
        headers: { get: () => null },
        text: async () => '<!DOCTYPE html><html><title>Cloudflare Origin Error</title></html>',
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: { get: (k: string) => (k === 'retry-after' ? '45' : null) },
        text: async () => JSON.stringify({ message: 'Rate limited' }),
      });

    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const client = new PartnerHttpClient('https://api.appuge.test', 5000);

    // 1. DLL / SQL path sanitized with Ref ID
    let err1: unknown;
    try {
      await client.request('/api/v1/partner/auth/login', { method: 'POST', body: {} });
    } catch (e) {
      err1 = e;
    }
    expect(err1).toBeInstanceOf(PartnerApiError);
    expect((err1 as PartnerApiError).message).not.toMatch(/pg_trgm|PostgreSQL|Program Files|\.dll/i);
    expect((err1 as PartnerApiError).message).toContain('Ref: req-pg-1');
    expect(isRecoverableNetworkError(err1)).toBe(true);

    // 2. Misleading Redis message on non-OTP login endpoint sanitized
    let err2: unknown;
    try {
      await client.request('/api/v1/partner/auth/login', { method: 'POST', body: {} });
    } catch (e) {
      err2 = e;
    }
    expect((err2 as PartnerApiError).message).not.toContain('verification code');
    expect((err2 as PartnerApiError).message).toContain('Ref: req-redis-2');

    // 3. Cloudflare HTML body sanitized
    let err3: unknown;
    try {
      await client.request('/api/v1/nanny/me');
    } catch (e) {
      err3 = e;
    }
    expect((err3 as PartnerApiError).message).not.toMatch(/cloudflare|<!doctype|<html/i);

    // 4. Rate-limit Retry-After extracted cleanly
    let err4: unknown;
    try {
      await client.request('/api/v1/partner/auth/otp/request', { method: 'POST', body: {} });
    } catch (e) {
      err4 = e;
    }
    expect((err4 as PartnerApiError).code).toBe('RATE_LIMITED');
    expect((err4 as PartnerApiError).retryAfterSeconds).toBe(45);
    expect((err4 as PartnerApiError).message).toContain('45 seconds');

    // 5. Direct string/error sanitization never leaks SQL or JWT secrets
    const safeSql = getSafeErrorMessage(
      new Error('SELECT * FROM users WHERE password_hash = $1 at line 42'),
      'Request failed.',
    );
    expect(safeSql).toBe('Request failed.');

    expect(
      isSessionRevokedOrExpiredError(
        new PartnerApiError('FORBIDDEN_ROLE', 'revoked', {
          backendCode: 'SESSION_REVOKED',
        }),
      ),
    ).toBe(true);
  });

  test('external AbortSignal yields REQUEST_ABORTED without false timeout message', async () => {
    const controller = new AbortController();
    controller.abort();
    const client = new PartnerHttpClient('https://api.appuge.test', 5000);

    await expect(
      client.request('/api/v1/nanny/me', { signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'REQUEST_ABORTED' });
  });
});
