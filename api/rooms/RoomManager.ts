import type { WebSocket } from 'ws';
import type { GameState, PlayerState, RoomInfo } from '../../shared/types';
import { GAME_CONSTANTS, PLAYER_COLORS } from '../../shared/constants';
import { generateId } from '../../shared/math/utils';
import { gameStore, broadcastToRoom, broadcastRoomList } from '../store/GameStore';
import { getTrackById } from '../../shared/tracks/tracks';
import type { Room, RoomPlayer } from '../store/GameStore';
import { GameLoop } from '../game/GameLoop';
import { calculateRaceResults } from '../collision/TrackCollision';

export class StateBroadcaster {
  private room: Room;
  private broadcastInterval: number = 1000 / GAME_CONSTANTS.STATE_SYNC_RATE;

  constructor(room: Room) {
    this.room = room;
  }

  start(): void {
    this.room.broadcastTimer = setInterval(() => {
      this.broadcastState();
    }, this.broadcastInterval);
  }

  stop(): void {
    if (this.room.broadcastTimer) {
      clearInterval(this.room.broadcastTimer);
      this.room.broadcastTimer = undefined;
    }
  }

  private broadcastState(): void {
    if (!this.room.gameState) return;

    const stateData = {
      type: 'server:game_state',
      tick: this.room.lastTick,
      timestamp: Date.now(),
      data: {
        tick: this.room.lastTick,
        players: this.room.gameState.players,
        timestamp: Date.now(),
      },
    };

    broadcastToRoom(this.room.id, stateData);
  }

  broadcastRaceResult(): void {
    if (!this.room.gameState) return;

    const results = calculateRaceResults(this.room.gameState.players);

    const resultData = {
      type: 'server:race_result',
      timestamp: Date.now(),
      data: { results },
    };

    broadcastToRoom(this.room.id, resultData);
  }
}

export class RoomManager {
  createRoom(
    hostId: string,
    hostName: string,
    name: string,
    trackId: string,
    maxPlayers: number = 4,
    password?: string,
  ): Room | null {
    const track = getTrackById(trackId);
    if (!track) return null;

    const roomId = generateId();
    const colorIndex = 0;

    const room: Room = {
      id: roomId,
      name,
      trackId,
      maxPlayers: Math.min(Math.max(maxPlayers, 2), 8),
      password,
      hostId,
      players: new Map(),
      status: 'waiting',
      createdAt: Date.now(),
      inputQueues: new Map(),
      lastTick: 0,
      lastBroadcastTick: 0,
      countdownValue: GAME_CONSTANTS.COUNTDOWN_TIME,
    };

    const player: RoomPlayer = {
      id: hostId,
      name: hostName,
      color: PLAYER_COLORS[colorIndex],
      ready: false,
      ping: 0,
      lastPingTime: Date.now(),
      lastInputTick: 0,
      violations: 0,
      lapStartTime: 0,
      bestLapTime: 0,
    };

    room.players.set(hostId, player);
    room.inputQueues.set(hostId, []);

    gameStore.rooms.set(roomId, room);
    broadcastRoomList();

    return room;
  }

  joinRoom(
    roomId: string,
    playerId: string,
    playerName: string,
    socket: WebSocket,
    password?: string,
  ): { success: boolean; room?: Room; error?: string } {
    const room = gameStore.rooms.get(roomId);
    if (!room) {
      return { success: false, error: 'Room not found' };
    }

    if (room.password && room.password !== password) {
      return { success: false, error: 'Wrong password' };
    }

    if (room.players.size >= room.maxPlayers) {
      return { success: false, error: 'Room is full' };
    }

    if (room.status !== 'waiting') {
      return { success: false, error: 'Game already started' };
    }

    if (room.players.has(playerId)) {
      return { success: false, error: 'Already in room' };
    }

    const usedColors = Array.from(room.players.values()).map((p) => p.color);
    const availableColor = PLAYER_COLORS.find((c) => !usedColors.includes(c)) || PLAYER_COLORS[0];

    const player: RoomPlayer = {
      id: playerId,
      name: playerName,
      color: availableColor,
      ready: false,
      ping: 0,
      lastPingTime: Date.now(),
      socket,
      lastInputTick: 0,
      violations: 0,
      lapStartTime: 0,
      bestLapTime: 0,
    };

    room.players.set(playerId, player);
    room.inputQueues.set(playerId, []);

    this.broadcastRoomState(room);
    broadcastRoomList();

    return { success: true, room };
  }

  leaveRoom(roomId: string, playerId: string): void {
    const room = gameStore.rooms.get(roomId);
    if (!room) return;

    room.players.delete(playerId);
    room.inputQueues.delete(playerId);

    if (room.players.size === 0) {
      this.destroyRoom(roomId);
    } else {
      if (room.hostId === playerId) {
        room.hostId = Array.from(room.players.keys())[0];
      }
      this.broadcastRoomState(room);
    }

    broadcastRoomList();
  }

  setPlayerReady(roomId: string, playerId: string, ready: boolean): void {
    const room = gameStore.rooms.get(roomId);
    if (!room) return;
    if (room.status !== 'waiting' && room.status !== 'countdown') return;

    const player = room.players.get(playerId);
    if (!player) return;

    player.ready = ready;
    this.broadcastRoomState(room);

    const allReady = Array.from(room.players.values()).every((p) => p.ready);
    const enoughPlayers = room.players.size >= 2;

    if (allReady && enoughPlayers && room.status === 'waiting') {
      this.startCountdown(room);
    } else if ((!allReady || !enoughPlayers) && room.status === 'countdown') {
      this.cancelCountdown(room);
    }
  }

  private startCountdown(room: Room): void {
    room.status = 'countdown';
    room.countdownValue = GAME_CONSTANTS.COUNTDOWN_TIME;
    this.broadcastRoomState(room);

    room.countdownTimer = setInterval(() => {
      room.countdownValue--;
      this.broadcastRoomState(room);

      if (room.countdownValue <= 0) {
        this.cancelCountdown(room);
        this.startGame(room);
      }
    }, 1000);
  }

  private cancelCountdown(room: Room): void {
    if (room.countdownTimer) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = undefined;
    }
    room.status = 'waiting';
    this.broadcastRoomState(room);
  }

  private startGame(room: Room): void {
    const track = getTrackById(room.trackId);
    if (!track) return;

    room.status = 'racing';

    const players: PlayerState[] = [];
    const startPositions = [...track.startPositions];

    let posIndex = 0;
    for (const roomPlayer of room.players.values()) {
      const startPos = startPositions[posIndex % startPositions.length];
      posIndex++;

      const playerState: PlayerState = {
        id: roomPlayer.id,
        name: roomPlayer.name,
        color: roomPlayer.color,
        x: startPos.x,
        y: startPos.y,
        angle: startPos.angle,
        velocity: 0,
        angularVelocity: 0,
        driftAngle: 0,
        lap: 1,
        checkpoint: 0,
        raceTime: 0,
        bestLapTime: 0,
        ping: roomPlayer.ping,
        finished: false,
        maxSpeed: 0,
        totalDistance: 0,
        collisionCount: 0,
      };

      roomPlayer.playerState = playerState;
      roomPlayer.lapStartTime = Date.now();
      players.push(playerState);
    }

    const gameState: GameState = {
      tick: 0,
      timestamp: Date.now(),
      players,
      raceStarted: true,
      raceFinished: false,
      countdown: 0,
      trackId: track.id,
    };

    room.gameState = gameState;

    const startData = {
      type: 'server:game_start',
      timestamp: Date.now(),
      data: {
        gameState,
        track,
      },
    };

    broadcastToRoom(room.id, startData);

    const gameLoop = new GameLoop(room, track);
    gameLoop.start();

    const broadcaster = new StateBroadcaster(room);
    broadcaster.start();

    broadcastRoomList();
  }

  endGame(room: Room): void {
    room.status = 'finished';

    if (room.gameLoop) {
      clearInterval(room.gameLoop);
      room.gameLoop = undefined;
    }

    if (room.broadcastTimer) {
      clearInterval(room.broadcastTimer);
      room.broadcastTimer = undefined;
    }

    const broadcaster = new StateBroadcaster(room);
    broadcaster.broadcastRaceResult();

    setTimeout(() => {
      room.status = 'waiting';
      for (const player of room.players.values()) {
        player.ready = false;
        player.playerState = undefined;
      }
      room.gameState = undefined;
      room.lastTick = 0;
      this.broadcastRoomState(room);
      broadcastRoomList();
    }, 5000);
  }

  queueInput(
    roomId: string,
    playerId: string,
    tick: number,
    input: any,
    state: any,
  ): void {
    const room = gameStore.rooms.get(roomId);
    if (!room || room.status !== 'racing') return;

    const queue = room.inputQueues.get(playerId);
    if (!queue) return;

    const player = room.players.get(playerId);
    if (!player) return;

    if (tick > player.lastInputTick) {
      player.lastInputTick = tick;
      queue.push({ tick, input, timestamp: Date.now() });
    }

    while (queue.length > 10) {
      queue.shift();
    }
  }

  private destroyRoom(roomId: string): void {
    const room = gameStore.rooms.get(roomId);
    if (!room) return;

    if (room.gameLoop) clearInterval(room.gameLoop);
    if (room.broadcastTimer) clearInterval(room.broadcastTimer);
    if (room.countdownTimer) clearInterval(room.countdownTimer);

    gameStore.rooms.delete(roomId);
    broadcastRoomList();
  }

  broadcastRoomState(room: Room): void {
    const roomInfo: RoomInfo = {
      id: room.id,
      name: room.name,
      trackId: room.trackId,
      maxPlayers: room.maxPlayers,
      hostId: room.hostId,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        ready: p.ready,
        color: p.color,
      })),
      hasPassword: !!room.password,
      status: room.status,
      countdownValue: room.countdownValue,
    };

    const stateData = {
      type: 'server:room_state',
      timestamp: Date.now(),
      data: { room: roomInfo },
    };

    broadcastToRoom(room.id, stateData);
  }

  updatePing(playerId: string, ping: number): void {
    for (const room of gameStore.rooms.values()) {
      const player = room.players.get(playerId);
      if (player) {
        player.ping = ping;
        player.lastPingTime = Date.now();
        if (player.playerState) {
          player.playerState.ping = ping;
        }
      }
    }
  }
}

export const roomManager = new RoomManager();
