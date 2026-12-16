import { PARTNER_ENV_CONFIG } from '../src/services/api/config';
import { RealtimeChannelManager } from '../src/services/realtimeClient';
import { PartnerSession } from '../src/types/domain';

class MockWebSocket {
  public static OPEN = 1;
  public static instances: MockWebSocket[] = [];
  public readyState = MockWebSocket.OPEN;
  public url: string;
  public sent: string[] = [];
  public onopen: (() => void) | null = null;
  public onmessage: ((msg: { data: string }) => void) | null = null;
  public onerror: ((evt: unknown) => void) | null = null;
  public onclose: ((evt: unknown) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.readyState = 3;
  }
}

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
}));

describe('RealtimeChannelManager (/api/v1/nannies/live)', () => {
  const originalWebSocket = (globalThis as { WebSocket?: unknown }).WebSocket;

  beforeEach(() => {
    MockWebSocket.instances = [];
    (globalThis as { WebSocket: unknown }).WebSocket = MockWebSocket;
  });

  afterEach(() => {
    (globalThis as { WebSocket?: unknown }).WebSocket = originalWebSocket;
  });

  const baseSession: PartnerSession = {
    accessToken: 'jwt-full-123',
    refreshToken: 'ref-123',
    partnerId: 'nanny-1',
    phone: '+919876543210',
    role: 'PARTNER_NANNY',
    mode: 'LIVE',
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    isOnboardingToken: false,
  };

  test('derives wsUrl with /api/v1/nannies/live path', () => {
    expect(PARTNER_ENV_CONFIG.wsUrl).toMatch(/^wss:\/\/.+\/api\/v1\/nannies\/live$/);
  });

  test('does not connect WebSocket for onboarding/unverified sessions and does not get stuck reconnecting', () => {
    const manager = new RealtimeChannelManager();
    const states: string[] = [];
    manager.subscribeState(s => states.push(s));

    manager.start(
      { ...baseSession, isOnboardingToken: true },
      { enableSocket: false },
    );

    expect(MockWebSocket.instances).toHaveLength(0);
    expect(manager.getState()).toBe('CONNECTED');
    expect(states).not.toContain('RECONNECTING');
    manager.stop();
  });

  test('connects to /api/v1/nannies/live?token=... and handles send/receive protocol events', () => {
    const manager = new RealtimeChannelManager();
    const broadcastEvents: string[] = [];
    const controlEvents: string[] = [];

    manager.subscribeEvents(e => broadcastEvents.push(e.type));
    manager.subscribeControlEvents(e => controlEvents.push(e.type));

    manager.start(baseSession, { enableSocket: true });
    expect(MockWebSocket.instances).toHaveLength(1);
    const sock = MockWebSocket.instances[0];
    expect(sock.url).toContain('/api/v1/nannies/live?token=jwt-full-123');

    sock.onopen?.();
    expect(manager.getState()).toBe('CONNECTED');

    manager.sendPing();
    manager.sendLocationUpdate({ latitude: 12.97, longitude: 77.59, locality: 'Indiranagar' });
    manager.sendAvailabilityChanged({ isOnline: true, locality: 'Indiranagar' });

    expect(sock.sent.map(raw => JSON.parse(raw))).toEqual([
      { type: 'ping' },
      {
        type: 'nanny.location_update',
        latitude: 12.97,
        longitude: 77.59,
        locality: 'Indiranagar',
      },
      {
        type: 'nanny.availability_changed',
        isOnline: true,
        locality: 'Indiranagar',
      },
    ]);

    sock.onmessage?.({ data: JSON.stringify({ type: 'connected' }) });
    sock.onmessage?.({ data: JSON.stringify({ type: 'pong' }) });
    sock.onmessage?.({ data: JSON.stringify({ type: 'nanny.location_ack' }) });
    sock.onmessage?.({ data: JSON.stringify({ type: 'nanny.availability_ack' }) });
    sock.onmessage?.({ data: JSON.stringify({ type: 'nanny_applications_changed' }) });
    sock.onmessage?.({ data: JSON.stringify({ type: 'nanny_profiles_changed' }) });
    sock.onmessage?.({ data: JSON.stringify({ type: 'care_data_changed' }) });

    expect(controlEvents).toEqual([
      'connected',
      'pong',
      'nanny.location_ack',
      'nanny.availability_ack',
    ]);
    expect(broadcastEvents).toEqual([
      'nanny_applications_changed',
      'nanny_profiles_changed',
      'care_data_changed',
    ]);

    manager.stop();
  });

  test('on 401 upgrade rejection calls onAuthFailure once and pauses reconnects instead of sticking on Reconnecting', async () => {
    const manager = new RealtimeChannelManager();
    const onAuthFailure = jest.fn().mockResolvedValue(false);

    manager.start(baseSession, { enableSocket: true, onAuthFailure });
    expect(MockWebSocket.instances).toHaveLength(1);
    const sock = MockWebSocket.instances[0];

    sock.onerror?.({
      message: "Expected HTTP 101 response but was '401 Unauthorized'",
    });
    sock.onclose?.({ code: 1006, reason: '' });

    await Promise.resolve();
    await Promise.resolve();

    expect(onAuthFailure).toHaveBeenCalledTimes(1);
    expect(manager.getState()).toBe('CONNECTED');
    manager.stop();
  });
});
