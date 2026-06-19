import type { WebSocket } from 'ws';
import type { GameState, PlayerState, RoomInfo } from '../../shared/types';

export interface Room {
  id: string;
  name: string;
  trackId: string;
  maxPlayers: number;
  password?: string;
  hostId: string;
  players: Map<string, RoomPlayer>;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  gameState?: GameState;
  gameLoop?: NodeJS.Timeout;
  broadcastTimer?: NodeJS.Timeout;
  createdAt: number;
  inputQueues: Map<string, Array<{ tick: number; input: any; timestamp: number }>>;
  lastTick: number;
  lastBroadcastTick: number;
  countdownTimer?: NodeJS.Timeout;
  countdownValue: number;
}

export interface RoomPlayer {
  id: string;
  name: string;
  color: string;
  ready: boolean;
  ping: number;
  lastPingTime: number;
  socket?: WebSocket;
  playerState?: PlayerState;
  lastInputTick: number;
  violations: number;
  lapStartTime: number;
  bestLapTime: number;
}

interface GameStore {
  rooms: Map<string, Room>;
  players: Map<string, { name: string; socket?: WebSocket; currentRoomId?: string }>;
  connections: Map<string, WebSocket>;
}

export const gameStore: GameStore = {
  rooms: new Map(),
  players: new Map(),
  connections: new Map(),
};

export function getRoomList(): RoomInfo[] {
  const rooms: RoomInfo[] = [];
  for (const room of gameStore.rooms.values()) {
    if (room.status === 'racing') continue;
    rooms.push({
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
    });
  }
  return rooms;
}

export function broadcastToRoom(roomId: string, message: any): void {
  const room = gameStore.rooms.get(roomId);
  if (!room) return;

  const data = JSON.stringify(message);
  for (const player of room.players.values()) {
    if (player.socket && player.socket.readyState === 1) {
      player.socket.send(data);
    }
  }
}

export function broadcastRoomList(): void {
  const roomList = getRoomList();
  const message = JSON.stringify({
    type: 'server:room_list',
    timestamp: Date.now(),
    data: { rooms: roomList },
  });

  for (const [playerId, player] of gameStore.players) {
    if (!player.currentRoomId && player.socket && player.socket.readyState === 1) {
      player.socket.send(message);
    }
  }
}
