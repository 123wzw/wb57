import type {
  CarState,
  InputState,
  GameState,
  PlayerState,
  Track,
} from '../../shared/types';
import { GAME_CONSTANTS, CAR_CONSTANTS } from '../../shared/constants';
import { updateCarPhysics, handleCarCollisions } from '../../shared/physics/CarPhysics';
import { antiCheat } from '../anticheat/AntiCheat';
import { checkCheckpoint, checkLapComplete } from '../collision/TrackCollision';
import type { Room } from '../store/GameStore';

export class GameLoop {
  private track: Track;
  private room: Room;
  private lastTime: number = 0;
  private accumulator: number = 0;
  private tickInterval: number = 1000 / GAME_CONSTANTS.TICK_RATE;

  constructor(room: Room, track: Track) {
    this.room = room;
    this.track = track;
  }

  start(): void {
    this.lastTime = performance.now();
    this.accumulator = 0;

    this.room.gameLoop = setInterval(() => {
      const now = performance.now();
      const frameTime = Math.min(now - this.lastTime, this.tickInterval * 3);
      this.lastTime = now;

      this.accumulator += frameTime;

      while (this.accumulator >= this.tickInterval) {
        this.tick();
        this.accumulator -= this.tickInterval;
      }
    }, this.tickInterval);
  }

  stop(): void {
    if (this.room.gameLoop) {
      clearInterval(this.room.gameLoop);
      this.room.gameLoop = undefined;
    }
  }

  private tick(): void {
    if (!this.room.gameState) return;
    if (!this.room.gameState.raceStarted || this.room.gameState.raceFinished) return;

    this.room.lastTick++;
    const dt = this.tickInterval / 1000;

    const playerStates: PlayerState[] = [];

    for (const player of this.room.players.values()) {
      if (!player.playerState || player.playerState.finished) {
        if (player.playerState) {
          playerStates.push(player.playerState);
        }
        continue;
      }

      let state = { ...player.playerState };

      const inputQueue = this.room.inputQueues.get(player.id) || [];
      let input: InputState = {
        left: false,
        right: false,
        accel: false,
        brake: false,
        drift: false,
      };

      while (inputQueue.length > 0 && inputQueue[0].tick <= this.room.lastTick) {
        const queued = inputQueue.shift()!;
        input = queued.input;
      }

      const previousState = { ...state };
      const previousCheckpoint = state.checkpoint;
      const previousVelocity = state.velocity;
      const previousX = state.x;
      const previousY = state.y;

      const validation = antiCheat.validatePlayerInput(
        player.id,
        state,
        input,
        previousState,
        dt,
        this.track,
      );

      if (!validation.valid && validation.correctedState) {
        const shouldKick = antiCheat.onViolation(
          player.id,
          validation.reason || 'Unknown violation',
          this.room.players,
        );

        if (shouldKick) {
          this.kickPlayer(player.id);
          continue;
        }

        state = validation.correctedState as PlayerState;
      } else {
        state = updateCarPhysics(state, input, dt, this.track) as PlayerState;
      }

      const allOtherStates = Array.from(this.room.players.values())
        .filter((p) => p.id !== player.id && p.playerState && !p.playerState.finished)
        .map((p) => p.playerState!);

      handleCarCollisions(state, allOtherStates);

      const currentSpeed = Math.abs(state.velocity);
      if (currentSpeed > state.maxSpeed) {
        state.maxSpeed = currentSpeed;
      }

      const distanceMoved = Math.hypot(state.x - previousX, state.y - previousY);
      state.totalDistance += distanceMoved;

      const speedDotNormal = (state.velocity - previousVelocity) * Math.sign(previousVelocity || 1);
      if (speedDotNormal < -CAR_CONSTANTS.MAX_SPEED * 0.3) {
        state.collisionCount++;
      }

      const checkpointResult = checkCheckpoint(state, this.track);
      if (checkpointResult.passed) {
        state.checkpoint = checkpointResult.checkpointIndex;

        const lapResult = checkLapComplete(state, this.track, previousCheckpoint);
        if (lapResult.lapComplete) {
          const lapTime = Date.now() - player.lapStartTime;
          if (lapTime < state.bestLapTime || state.bestLapTime === 0) {
            state.bestLapTime = lapTime;
            player.bestLapTime = lapTime;
          }
          player.lapStartTime = Date.now();
          state.lap = lapResult.newLap;

          if (state.lap > this.track.laps) {
            state.finished = true;
            state.raceTime = Date.now() - this.room.gameState.timestamp;
          }
        }
      }

      state.ping = player.ping;
      player.playerState = state;
      playerStates.push(state);
    }

    this.room.gameState.tick = this.room.lastTick;
    this.room.gameState.timestamp = Date.now();
    this.room.gameState.players = playerStates;

    const allFinished = playerStates.every((p) => p.finished);
    if (allFinished && playerStates.length > 0) {
      this.room.gameState.raceFinished = true;
      this.stop();
    }
  }

  private kickPlayer(playerId: string): void {
    const player = this.room.players.get(playerId);
    if (player?.socket) {
      player.socket.send(
        JSON.stringify({
          type: 'error',
          timestamp: Date.now(),
          data: { message: 'Kicked for cheating' },
        }),
      );
      player.socket.close();
    }
  }
}
