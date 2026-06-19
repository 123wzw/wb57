import type { CarState, InputState, Track } from '../../shared/types';
import { GAME_CONSTANTS } from '../../shared/constants';
import { updateCarPhysics } from '../../shared/physics/CarPhysics';
import { CanvasRenderer, ParticleSystem } from './CanvasRenderer';
import { networkEngine, entityInterpolator, wsClient } from '../network/NetworkEngine';
import { useGameStore } from '../store/useGameStore';
import { normalizeAngle } from '../../shared/math/utils';

export class InputManager {
  private inputState: InputState = {
    left: false,
    right: false,
    accel: false,
    brake: false,
    drift: false,
  };
  private keyMap: Map<string, keyof InputState> = new Map([
    ['ArrowLeft', 'left'],
    ['KeyA', 'left'],
    ['ArrowRight', 'right'],
    ['KeyD', 'right'],
    ['ArrowUp', 'accel'],
    ['KeyW', 'accel'],
    ['ArrowDown', 'brake'],
    ['KeyS', 'brake'],
    ['Space', 'drift'],
    ['ShiftLeft', 'drift'],
    ['ShiftRight', 'drift'],
  ]);

  constructor() {
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    window.addEventListener('keydown', this.handleKeyDown.bind(this));
    window.addEventListener('keyup', this.handleKeyUp.bind(this));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const inputKey = this.keyMap.get(e.code);
    if (inputKey) {
      e.preventDefault();
      this.inputState[inputKey] = true;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const inputKey = this.keyMap.get(e.code);
    if (inputKey) {
      e.preventDefault();
      this.inputState[inputKey] = false;
    }
  }

  getInputState(): InputState {
    return { ...this.inputState };
  }

  reset(): void {
    this.inputState = {
      left: false,
      right: false,
      accel: false,
      brake: false,
      drift: false,
    };
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown.bind(this));
    window.removeEventListener('keyup', this.handleKeyUp.bind(this));
  }
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: CanvasRenderer;
  private inputManager: InputManager;
  private particleSystem: ParticleSystem;
  private track: Track | null = null;
  private localCarState: CarState | null = null;
  private otherPlayers: Map<string, CarState> = new Map();

  private animationFrameId: number | null = null;
  private lastTime: number = 0;
  private accumulator: number = 0;
  private tickInterval: number = 1000 / GAME_CONSTANTS.TICK_RATE;
  private lastInputSendTime: number = 0;
  private inputSendInterval: number = 1000 / GAME_CONSTANTS.INPUT_SEND_RATE;

  private cameraX: number = 0;
  private cameraY: number = 0;
  private cameraZoom: number = 1;
  private targetCameraZoom: number = 1;

  private collisionEffects: Array<{ x: number; y: number; time: number }> = [];

  private playerId: string = '';
  private isRunning: boolean = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.renderer = new CanvasRenderer(this.ctx, canvas.width, canvas.height);
    this.inputManager = new InputManager();
    this.particleSystem = new ParticleSystem();
  }

  start(track: Track, initialState: CarState, playerId: string): void {
    this.track = track;
    this.localCarState = { ...initialState };
    this.playerId = playerId;
    this.isRunning = true;

    networkEngine.setTrack(track);
    networkEngine.reset();
    entityInterpolator.setTrack(track);
    entityInterpolator.reset();
    this.particleSystem.clear();
    this.inputManager.reset();
    this.collisionEffects = [];

    this.renderer.preRenderTrack(track);

    this.cameraX = initialState.x;
    this.cameraY = initialState.y;

    this.lastTime = performance.now();
    this.accumulator = 0;
    this.lastInputSendTime = 0;

    this.gameLoop();
  }

  stop(): void {
    this.isRunning = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  private gameLoop(): void {
    if (!this.isRunning) return;

    this.animationFrameId = requestAnimationFrame(() => this.gameLoop());

    const now = performance.now();
    let frameTime = now - this.lastTime;
    this.lastTime = now;

    frameTime = Math.min(frameTime, this.tickInterval * 3);
    this.accumulator += frameTime;

    while (this.accumulator >= this.tickInterval) {
      this.tick();
      this.accumulator -= this.tickInterval;
    }

    if (now - this.lastInputSendTime >= this.inputSendInterval) {
      this.sendInput();
      this.lastInputSendTime = now;
    }

    this.updateCamera();
    this.render();
  }

  private tick(): void {
    if (!this.track || !this.localCarState) return;

    const dt = this.tickInterval / 1000;
    const input = this.inputManager.getInputState();

    const prevState = { ...this.localCarState };

    this.localCarState = updateCarPhysics(this.localCarState, input, dt, this.track);

    const speed = Math.abs(this.localCarState.velocity);
    if (this.localCarState.driftAngle > 0.5 && speed > 100) {
      if (Math.random() < 0.3) {
        this.particleSystem.emitDriftSparks(this.localCarState, 2);
      }
      if (Math.random() < 0.2) {
        this.particleSystem.emitSkidMark(this.localCarState);
      }
    }

    if (Math.random() < 0.1) {
      const now = performance.now();
      this.collisionEffects = this.collisionEffects.filter((e) => now - e.time < 500);
      for (const effect of this.collisionEffects) {
        if (now - effect.time < 100) {
          this.particleSystem.emitCollisionSparks(effect.x, effect.y, 2);
        }
      }
    }

    this.particleSystem.update(dt);

    useGameStore.getState().setInputState(input);
    useGameStore.getState().setLocalCarState({ ...this.localCarState });
  }

  private sendInput(): void {
    if (!this.localCarState) return;

    const input = this.inputManager.getInputState();

    networkEngine.sendInput(
      input,
      this.localCarState,
      (data) => {
        wsClient.send('client:input', data);
      },
    );
  }

  onServerState(tick: number, serverState: CarState): void {
    if (!this.track || !this.localCarState) return;

    const prevX = this.localCarState.x;
    const prevY = this.localCarState.y;

    this.localCarState = networkEngine.onServerState(
      tick,
      serverState,
      this.localCarState,
      this.track,
    );

    const posDelta = Math.hypot(this.localCarState.x - prevX, this.localCarState.y - prevY);
    if (posDelta > 5) {
      this.collisionEffects.push({
        x: this.localCarState.x,
        y: this.localCarState.y,
        time: performance.now(),
      });
    }
  }

  onOtherPlayerState(playerState: any): void {
    entityInterpolator.addState(playerState.id, playerState);
  }

  private updateCamera(): void {
    if (!this.localCarState) return;

    const speed = Math.abs(this.localCarState.velocity);
    const maxSpeed = 320;
    const speedFactor = Math.min(speed / maxSpeed, 1);

    const lookAhead = 60 + speedFactor * 80;
    const targetX = this.localCarState.x + Math.cos(this.localCarState.angle) * lookAhead;
    const targetY = this.localCarState.y + Math.sin(this.localCarState.angle) * lookAhead;

    this.cameraX += (targetX - this.cameraX) * 0.1;
    this.cameraY += (targetY - this.cameraY) * 0.1;

    this.targetCameraZoom = 1 - speedFactor * 0.15;
    this.cameraZoom += (this.targetCameraZoom - this.cameraZoom) * 0.05;
  }

  private render(): void {
    if (!this.track || !this.localCarState) return;

    this.renderer.clear();
    this.renderer.drawBackground(this.cameraX, this.cameraY, this.cameraZoom);
    this.renderer.drawTrack(this.track, this.cameraX, this.cameraY, this.cameraZoom);

    this.renderer.drawParticles(
      this.particleSystem.getParticles(),
      this.cameraX,
      this.cameraY,
      this.cameraZoom,
    );

    const interpolatedPlayers = entityInterpolator.getAllInterpolatedStates();
    for (const [id, player] of interpolatedPlayers) {
      if (id !== this.playerId) {
        this.renderer.drawCar(
          player,
          false,
          this.cameraX,
          this.cameraY,
          this.cameraZoom,
        );
      }
    }

    this.renderer.drawCar(
      this.localCarState,
      true,
      this.cameraX,
      this.cameraY,
      this.cameraZoom,
    );

    this.renderer.drawSpeedLines(this.localCarState.velocity, 320);
    this.renderer.drawVignette();
    this.renderer.drawScanlines();
  }

  resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
    this.renderer.setSize(width, height);
    if (this.track) {
      this.renderer.preRenderTrack(this.track);
    }
  }

  destroy(): void {
    this.stop();
    this.inputManager.destroy();
  }

  getLocalState(): CarState | null {
    return this.localCarState;
  }
}
