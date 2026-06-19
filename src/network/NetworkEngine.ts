import type { CarState, InputState, PlayerState, Track } from '../../shared/types';
import { GAME_CONSTANTS } from '../../shared/constants';
import { updateCarPhysics } from '../../shared/physics/CarPhysics';
import { normalizeAngle, lerp } from '../../shared/math/utils';

interface InputEntry {
  tick: number;
  input: InputState;
  timestamp: number;
}

interface StateEntry {
  tick: number;
  state: CarState;
  timestamp: number;
}

export class NetworkEngine {
  private clientTick: number = 0;
  private serverTick: number = 0;
  private inputBuffer: InputEntry[] = [];
  private stateBuffer: StateEntry[] = [];
  private lastServerState: CarState | null = null;
  private track: Track | null = null;

  setTrack(track: Track): void {
    this.track = track;
  }

  reset(): void {
    this.clientTick = 0;
    this.serverTick = 0;
    this.inputBuffer = [];
    this.stateBuffer = [];
    this.lastServerState = null;
  }

  sendInput(
    input: InputState,
    currentState: CarState,
    sendFn: (data: { tick: number; input: InputState; state: CarState }) => void,
  ): number {
    this.clientTick++;

    this.inputBuffer.push({
      tick: this.clientTick,
      input: { ...input },
      timestamp: Date.now(),
    });

    this.stateBuffer.push({
      tick: this.clientTick,
      state: { ...currentState },
      timestamp: Date.now(),
    });

    if (this.inputBuffer.length > 30) {
      this.inputBuffer.shift();
      this.stateBuffer.shift();
    }

    sendFn({
      tick: this.clientTick,
      input,
      state: currentState,
    });

    return this.clientTick;
  }

  onServerState(
    serverTick: number,
    authoritativeState: CarState,
    currentState: CarState,
    track: Track,
  ): CarState {
    this.serverTick = serverTick;
    this.lastServerState = authoritativeState;

    this.inputBuffer = this.inputBuffer.filter((e) => e.tick > serverTick);
    this.stateBuffer = this.stateBuffer.filter((e) => e.tick > serverTick);

    let reconciledState = { ...authoritativeState };
    const dt = 1 / GAME_CONSTANTS.TICK_RATE;

    for (const entry of this.inputBuffer) {
      reconciledState = updateCarPhysics(reconciledState, entry.input, dt, track);
    }

    const lastClientState = this.stateBuffer[this.stateBuffer.length - 1]?.state;
    if (lastClientState) {
      const posError = Math.hypot(
        reconciledState.x - lastClientState.x,
        reconciledState.y - lastClientState.y,
      );

      if (posError > GAME_CONSTANTS.MAX_RECONCILE_ERROR) {
        return this.smoothCorrection(currentState, reconciledState);
      }
    }

    return currentState;
  }

  private smoothCorrection(from: CarState, to: CarState): CarState {
    const alpha = GAME_CONSTANTS.CORRECTION_SMOOTHING;
    return {
      ...from,
      x: from.x + (to.x - from.x) * alpha,
      y: from.y + (to.y - from.y) * alpha,
      angle: from.angle + normalizeAngle(to.angle - from.angle) * alpha,
      velocity: from.velocity + (to.velocity - from.velocity) * alpha,
      angularVelocity: from.angularVelocity + (to.angularVelocity - from.angularVelocity) * alpha,
      driftAngle: from.driftAngle + (to.driftAngle - from.driftAngle) * alpha,
    };
  }

  getCurrentTick(): number {
    return this.clientTick;
  }
}

export class EntityInterpolator {
  private positionBuffer: Map<string, Array<{ state: PlayerState; timestamp: number }>> =
    new Map();
  private interpolationDelay: number = GAME_CONSTANTS.INTERPOLATION_DELAY;
  private track: Track | null = null;

  setTrack(track: Track): void {
    this.track = track;
  }

  reset(): void {
    this.positionBuffer.clear();
  }

  addState(playerId: string, state: PlayerState): void {
    if (!this.positionBuffer.has(playerId)) {
      this.positionBuffer.set(playerId, []);
    }

    const buffer = this.positionBuffer.get(playerId)!;
    buffer.push({ state: { ...state }, timestamp: Date.now() });

    const cutoff = Date.now() - 1000;
    while (buffer.length > 0 && buffer[0].timestamp < cutoff) {
      buffer.shift();
    }

    while (buffer.length > 30) {
      buffer.shift();
    }
  }

  getInterpolatedState(playerId: string): PlayerState | null {
    const buffer = this.positionBuffer.get(playerId);
    if (!buffer || buffer.length === 0) return null;

    if (buffer.length < 2) {
      return buffer[buffer.length - 1].state;
    }

    const renderTime = Date.now() - this.interpolationDelay;

    for (let i = 0; i < buffer.length - 1; i++) {
      const prev = buffer[i];
      const next = buffer[i + 1];

      if (renderTime >= prev.timestamp && renderTime <= next.timestamp) {
        const t = (renderTime - prev.timestamp) / (next.timestamp - prev.timestamp);
        return this.lerpState(prev.state, next.state, t);
      }
    }

    const lastTwo = buffer.slice(-2);
    const timeDiff = lastTwo[1].timestamp - lastTwo[0].timestamp;
    if (timeDiff === 0) return lastTwo[1].state;

    const dt = (renderTime - lastTwo[1].timestamp) / timeDiff;
    return this.extrapolateState(lastTwo[0].state, lastTwo[1].state, Math.min(dt, 0.5));
  }

  getAllInterpolatedStates(): Map<string, PlayerState> {
    const result = new Map<string, PlayerState>();
    for (const playerId of this.positionBuffer.keys()) {
      const state = this.getInterpolatedState(playerId);
      if (state) {
        result.set(playerId, state);
      }
    }
    return result;
  }

  private lerpState(a: PlayerState, b: PlayerState, t: number): PlayerState {
    return {
      ...b,
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      angle: a.angle + normalizeAngle(b.angle - a.angle) * t,
      velocity: lerp(a.velocity, b.velocity, t),
      angularVelocity: lerp(a.angularVelocity, b.angularVelocity, t),
      driftAngle: lerp(a.driftAngle, b.driftAngle, t),
    };
  }

  private extrapolateState(a: PlayerState, b: PlayerState, t: number): PlayerState {
    const vx = Math.cos(b.angle) * b.velocity;
    const vy = Math.sin(b.angle) * b.velocity;

    return {
      ...b,
      x: b.x + vx * t * 0.05,
      y: b.y + vy * t * 0.05,
    };
  }
}

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;
  private reconnectDelay: number = 1000;
  private messageHandlers: Map<string, (data: any) => void> = new Map();
  private url: string;

  constructor() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname;
    const port = 3001;
    this.url = `${protocol}//${host}:${port}/ws`;
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);

        this.ws.onopen = () => {
          console.log('[WebSocket] Connected');
          this.reconnectAttempts = 0;
          this.emit('connected', null);
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (e) {
            console.error('[WebSocket] Message parse error:', e);
          }
        };

        this.ws.onclose = () => {
          console.log('[WebSocket] Disconnected');
          this.emit('disconnected', null);
          this.tryReconnect();
        };

        this.ws.onerror = (error) => {
          console.error('[WebSocket] Error:', error);
          reject(error);
        };
      } catch (e) {
        reject(e);
      }
    });
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private tryReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('[WebSocket] Max reconnect attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

    console.log(`[WebSocket] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    setTimeout(() => {
      this.connect().catch(() => {});
    }, delay);
  }

  send(type: string, data: any = {}): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('[WebSocket] Not connected, cannot send message');
      return;
    }

    const message = {
      type,
      timestamp: Date.now(),
      data,
    };

    this.ws.send(JSON.stringify(message));
  }

  on(type: string, handler: (data: any) => void): void {
    this.messageHandlers.set(type, handler);
  }

  off(type: string): void {
    this.messageHandlers.delete(type);
  }

  once(type: string, handler: (data: any) => void): void {
    const onceHandler = (data: any) => {
      handler(data);
      this.off(type);
    };
    this.on(type, onceHandler);
  }

  private handleMessage(message: { type: string; data: any }): void {
    const handler = this.messageHandlers.get(message.type);
    if (handler) {
      handler(message.data);
    }
  }

  private emit(type: string, data: any): void {
    const handler = this.messageHandlers.get(type);
    if (handler) {
      handler(data);
    }
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

export const networkEngine = new NetworkEngine();
export const entityInterpolator = new EntityInterpolator();
export const wsClient = new WebSocketClient();
