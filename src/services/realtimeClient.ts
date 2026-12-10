import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { ConnectionState } from '../components/ui/ConnectivityBanner';
import { PARTNER_ENV_CONFIG } from './api/config';
import { PartnerSession } from '../types/domain';

export type RealtimeEvent =
  | { type: 'REQUEST_CREATED'; requestId: string }
  | { type: 'REQUEST_UPDATED'; requestId: string }
  | { type: 'BOOKING_UPDATED'; bookingId: string }
  | { type: 'VERIFICATION_UPDATED' };

type StateListener = (state: ConnectionState) => void;
type EventListener = (event: RealtimeEvent) => void;

/**
 * Manages network reachability via NetInfo plus live WebSocket reconnection with
 * exponential backoff when a remote WS URL is configured.
 */
class RealtimeChannelManager {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private netInfoUnsub: (() => void) | null = null;
  private currentState: ConnectionState = 'CONNECTED';
  private isNetworkReachable = true;
  private activeSession: PartnerSession | null = null;
  private stateListeners = new Set<StateListener>();
  private eventListeners = new Set<EventListener>();

  public start(session: PartnerSession): void {
    this.activeSession = session;
    this.subscribeNetInfo();
    this.connect();
  }

  public stop(): void {
    this.activeSession = null;
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    if (this.netInfoUnsub) {
      this.netInfoUnsub();
      this.netInfoUnsub = null;
    }
  }

  public retry(): void {
    this.reconnectAttempts = 0;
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

  private emitState(next: ConnectionState) {
    if (this.currentState === next) {
      return;
    }
    this.currentState = next;
    this.stateListeners.forEach(fn => fn(next));
  }

  private emitEvent(event: RealtimeEvent) {
    this.eventListeners.forEach(fn => fn(event));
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

    this.emitState('RECONNECTING');
    try {
      const url = `${PARTNER_ENV_CONFIG.wsUrl}?token=${encodeURIComponent(
        this.activeSession.accessToken,
      )}`;
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.emitState('CONNECTED');
        this.heartbeatTimer = setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'PING' }));
          }
        }, 25000);
      };

      this.ws.onmessage = msg => {
        try {
          const parsed = JSON.parse(String(msg.data)) as RealtimeEvent;
          if (parsed && parsed.type) {
            this.emitEvent(parsed);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      this.ws.onerror = () => {
        this.scheduleReconnect();
      };

      this.ws.onclose = () => {
        this.scheduleReconnect();
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    this.clearTimers();
    if (!this.isNetworkReachable) {
      this.emitState('OFFLINE');
      return;
    }
    if (!this.activeSession || this.activeSession.mode === 'DEMO') {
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
