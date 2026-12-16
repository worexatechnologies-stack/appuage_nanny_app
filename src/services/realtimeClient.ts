import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { ConnectionState } from '../components/ui/ConnectivityBanner';
import { NANNY_LIVE_WS_PATH, PARTNER_ENV_CONFIG } from './api/config';
import { PartnerSession } from '../types/domain';

export type RealtimeBroadcastEvent =
  | { type: 'REQUEST_CREATED'; requestId: string }
  | { type: 'REQUEST_UPDATED'; requestId: string }
  | { type: 'BOOKING_UPDATED'; bookingId: string }
  | { type: 'VERIFICATION_UPDATED' }
  | { type: 'nanny_applications_changed'; [key: string]: unknown }
  | { type: 'nanny_profiles_changed'; [key: string]: unknown }
  | { type: 'care_data_changed'; [key: string]: unknown };

export type RealtimeControlEvent =
  | { type: 'connected'; [key: string]: unknown }
  | { type: 'pong'; [key: string]: unknown }
  | { type: 'nanny.location_ack'; [key: string]: unknown }
  | { type: 'nanny.availability_ack'; [key: string]: unknown }
  | { type: 'error'; code?: string; message?: string; [key: string]: unknown };

export type RealtimeEvent = RealtimeBroadcastEvent | RealtimeControlEvent;

export interface StartRealtimeOptions {
  enableSocket?: boolean;
  onAuthFailure?: () => Promise<boolean>;
}

const WORKSPACE_REFRESH_TYPES = new Set<string>([
  'REQUEST_CREATED',
  'REQUEST_UPDATED',
  'BOOKING_UPDATED',
  'VERIFICATION_UPDATED',
  'nanny_applications_changed',
  'nanny_profiles_changed',
  'care_data_changed',
]);

type StateListener = (state: ConnectionState) => void;
type EventListener = (event: RealtimeBroadcastEvent) => void;
type ControlListener = (event: RealtimeControlEvent) => void;

function buildNannyLiveWsUrl(rawWsBase: string, accessToken: string): string {
  const trimmed = rawWsBase.replace(/\/+$/, '');
  const baseWithPath = trimmed.includes(NANNY_LIVE_WS_PATH)
    ? trimmed
    : `${trimmed}${NANNY_LIVE_WS_PATH}`;
  return `${baseWithPath}?token=${encodeURIComponent(accessToken)}`;
}

function isAuthErrorText(text?: string | null): boolean {
  if (!text) {
    return false;
  }
  const lower = text.toLowerCase();
  return (
    lower.includes('401') ||
    lower.includes('unauthorized') ||
    lower.includes('invalid token') ||
    lower.includes('expired') ||
    lower.includes('unverified')
  );
}

/**
 * Manages network reachability via NetInfo plus live WebSocket reconnection
 * against /api/v1/nannies/live for verified/active nanny sessions.
 */
export class RealtimeChannelManager {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private consecutivePreOpenFailures = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private netInfoUnsub: (() => void) | null = null;
  private currentState: ConnectionState = 'CONNECTED';
  private isNetworkReachable = true;
  private activeSession: PartnerSession | null = null;
  private socketEnabled = false;
  private socketOpenedThisAttempt = false;
  private sawExplicitAuthError = false;
  private authPaused = false;
  private authHandlingInFlight = false;
  private authRefreshAttemptedForToken: string | null = null;
  private authFailureHandler: (() => Promise<boolean>) | null = null;
  private stateListeners = new Set<StateListener>();
  private eventListeners = new Set<EventListener>();
  private controlListeners = new Set<ControlListener>();

  public start(
    session: PartnerSession,
    options: StartRealtimeOptions = {},
  ): void {
    this.activeSession = session;
    this.socketEnabled = options.enableSocket ?? !session.isOnboardingToken;
    this.authFailureHandler = options.onAuthFailure ?? null;
    this.authPaused = false;
    this.authHandlingInFlight = false;
    this.consecutivePreOpenFailures = 0;
    this.reconnectAttempts = 0;
    if (this.authRefreshAttemptedForToken !== session.accessToken) {
      this.authRefreshAttemptedForToken = null;
    }

    this.subscribeNetInfo();
    this.connect();
  }

  public stop(): void {
    this.activeSession = null;
    this.socketEnabled = false;
    this.authFailureHandler = null;
    this.authPaused = false;
    this.authHandlingInFlight = false;
    this.consecutivePreOpenFailures = 0;
    this.reconnectAttempts = 0;
    this.clearTimers();
    this.closeSocket();
    if (this.netInfoUnsub) {
      this.netInfoUnsub();
      this.netInfoUnsub = null;
    }
  }

  public retry(): void {
    this.reconnectAttempts = 0;
    this.consecutivePreOpenFailures = 0;
    this.authPaused = false;
    this.authHandlingInFlight = false;
    this.authRefreshAttemptedForToken = null;
    this.connect();
  }

  public getState(): ConnectionState {
    return this.currentState;
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.currentState);
    return () => this.stateListeners.delete(listener);
  }

  public subscribeEvents(listener: EventListener): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  public subscribeControlEvents(listener: ControlListener): () => void {
    this.controlListeners.add(listener);
    return () => this.controlListeners.delete(listener);
  }

  public sendPing(): boolean {
    return this.sendFrame({ type: 'ping' });
  }

  public sendLocationUpdate(payload: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    heading?: number;
    speed?: number;
    bookingId?: string;
    locality?: string;
    timestamp?: string;
  }): boolean {
    return this.sendFrame({
      type: 'nanny.location_update',
      ...payload,
    });
  }

  public sendAvailabilityChanged(payload: {
    isOnline: boolean;
    locality?: string;
  }): boolean {
    return this.sendFrame({
      type: 'nanny.availability_changed',
      ...payload,
    });
  }

  private sendFrame(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  private emitState(next: ConnectionState) {
    if (this.currentState === next) {
      return;
    }
    this.currentState = next;
    this.stateListeners.forEach(fn => fn(next));
  }

  private emitBroadcastEvent(event: RealtimeBroadcastEvent) {
    this.eventListeners.forEach(fn => fn(event));
  }

  private emitControlEvent(event: RealtimeControlEvent) {
    this.controlListeners.forEach(fn => fn(event));
  }

  private closeSocket() {
    if (this.ws) {
      const sock = this.ws;
      this.ws = null;
      try {
        sock.onopen = null;
        sock.onmessage = null;
        sock.onerror = null;
        sock.onclose = null;
        sock.close();
      } catch {
        // Ignore close errors
      }
    }
  }

  private subscribeNetInfo() {
    if (this.netInfoUnsub) {
      return;
    }
    try {
      this.netInfoUnsub = NetInfo.addEventListener((state: NetInfoState) => {
        const reachable =
          state.isConnected !== false && state.isInternetReachable !== false;
        this.isNetworkReachable = reachable;
        if (!reachable) {
          this.clearTimers();
          this.closeSocket();
          this.emitState('OFFLINE');
        } else if (this.activeSession) {
          this.connect();
        }
      });
    } catch {
      this.isNetworkReachable = true;
    }
  }

  private connect() {
    this.clearTimers();
    this.closeSocket();

    if (!this.isNetworkReachable) {
      this.emitState('OFFLINE');
      return;
    }

    if (!this.activeSession) {
      return;
    }

    if (this.activeSession.mode === 'DEMO' || !PARTNER_ENV_CONFIG.wsUrl) {
      this.emitState('DEMO_SANDBOX');
      return;
    }

    // Only open WebSocket for verified/active nanny sessions with a valid non-onboarding JWT.
    // Pending/unverified sessions or paused auth failures stay on NetInfo CONNECTED/OFFLINE.
    if (
      !this.socketEnabled ||
      this.activeSession.isOnboardingToken ||
      !this.activeSession.accessToken ||
      this.authPaused
    ) {
      this.emitState('CONNECTED');
      return;
    }

    this.socketOpenedThisAttempt = false;
    this.sawExplicitAuthError = false;
    this.emitState('RECONNECTING');

    try {
      const url = buildNannyLiveWsUrl(
        PARTNER_ENV_CONFIG.wsUrl,
        this.activeSession.accessToken,
      );
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        if (this.ws !== socket) {
          return;
        }
        this.socketOpenedThisAttempt = true;
        this.reconnectAttempts = 0;
        this.consecutivePreOpenFailures = 0;
        this.emitState('CONNECTED');
        this.heartbeatTimer = setInterval(() => {
          this.sendPing();
        }, 25000);
      };

      socket.onmessage = msg => {
        if (this.ws !== socket) {
          return;
        }
        try {
          const parsed = JSON.parse(String(msg.data)) as RealtimeEvent;
          if (!parsed || typeof parsed.type !== 'string') {
            return;
          }
          if (WORKSPACE_REFRESH_TYPES.has(parsed.type)) {
            this.emitBroadcastEvent(parsed as RealtimeBroadcastEvent);
            return;
          }
          if (parsed.type === 'connected') {
            this.socketOpenedThisAttempt = true;
            this.reconnectAttempts = 0;
            this.consecutivePreOpenFailures = 0;
            this.emitState('CONNECTED');
          } else if (parsed.type === 'error') {
            const errText = `${parsed.code || ''} ${parsed.message || ''}`;
            if (isAuthErrorText(errText)) {
              void this.handleAuthRejection();
            }
          }
          this.emitControlEvent(parsed as RealtimeControlEvent);
        } catch {
          // Ignore malformed frame
        }
      };

      socket.onerror = (evt: unknown) => {
        if (this.ws !== socket) {
          return;
        }
        const msg =
          evt && typeof evt === 'object' && 'message' in evt
            ? String((evt as { message?: unknown }).message ?? '')
            : '';
        if (isAuthErrorText(msg)) {
          this.sawExplicitAuthError = true;
        }
        this.handleSocketDisconnect(false);
      };

      socket.onclose = (evt: unknown) => {
        if (this.ws !== socket) {
          return;
        }
        const closeCode =
          evt && typeof evt === 'object' && 'code' in evt
            ? (evt as { code?: unknown }).code
            : undefined;
        const closeReason =
          evt && typeof evt === 'object' && 'reason' in evt
            ? String((evt as { reason?: unknown }).reason ?? '')
            : '';
        const authClose =
          this.sawExplicitAuthError ||
          closeCode === 1008 ||
          closeCode === 4001 ||
          closeCode === 4401 ||
          isAuthErrorText(closeReason);
        this.handleSocketDisconnect(authClose);
      };
    } catch {
      this.handleSocketDisconnect(false);
    }
  }

  private handleSocketDisconnect(isAuthFailure: boolean) {
    this.clearTimers();
    this.closeSocket();

    if (!this.isNetworkReachable) {
      this.emitState('OFFLINE');
      return;
    }

    if (!this.activeSession || this.activeSession.mode === 'DEMO' || !this.socketEnabled) {
      this.emitState(this.activeSession?.mode === 'DEMO' ? 'DEMO_SANDBOX' : 'CONNECTED');
      return;
    }

    if (isAuthFailure || this.sawExplicitAuthError) {
      void this.handleAuthRejection();
      return;
    }

    if (!this.socketOpenedThisAttempt) {
      this.consecutivePreOpenFailures += 1;
      if (this.consecutivePreOpenFailures >= 3) {
        void this.handleAuthRejection();
        return;
      }
    }

    this.scheduleReconnect();
  }

  private async handleAuthRejection() {
    if (this.authHandlingInFlight) {
      return;
    }
    this.authHandlingInFlight = true;
    this.clearTimers();
    this.closeSocket();

    try {
      const currentToken = this.activeSession?.accessToken;
      if (
        currentToken &&
        this.authFailureHandler &&
        this.authRefreshAttemptedForToken !== currentToken
      ) {
        this.authRefreshAttemptedForToken = currentToken;
        const refreshed = await this.authFailureHandler().catch(() => false);
        if (refreshed) {
          return;
        }
      }
      // Pause WebSocket reconnects instead of leaving ConnectivityBanner stuck on Reconnecting…
      this.authPaused = true;
      this.emitState(this.isNetworkReachable ? 'CONNECTED' : 'OFFLINE');
    } finally {
      this.authHandlingInFlight = false;
    }
  }

  private scheduleReconnect() {
    this.clearTimers();
    if (!this.isNetworkReachable) {
      this.emitState('OFFLINE');
      return;
    }
    if (
      !this.activeSession ||
      this.activeSession.mode === 'DEMO' ||
      !this.socketEnabled ||
      this.authPaused
    ) {
      return;
    }
    this.emitState('RECONNECTING');
    const delayMs = Math.min(30000, 1500 * Math.pow(2, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delayMs);
  }

  private clearTimers() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
}

export const realtimeChannel = new RealtimeChannelManager();
