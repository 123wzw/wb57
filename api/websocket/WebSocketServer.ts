import { WebSocketServer, WebSocket } from 'ws';
import type { Server as HttpServer } from 'http';
import { gameStore, broadcastRoomList } from '../store/GameStore';
import { roomManager } from '../rooms/RoomManager';
import { GAME_CONSTANTS } from '../../shared/constants';
import { generateId } from '../../shared/math/utils';
import type {
  ClientJoinRoomData,
  ClientReadyData,
  ClientInputData,
  Message,
} from '../../shared/types';

export class GameWebSocketServer {
  private wss: WebSocketServer;
  private pingTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(server: HttpServer) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.setupHandlers();
  }

  private setupHandlers(): void {
    this.wss.on('connection', (ws: WebSocket, req) => {
      const playerId = generateId();

      console.log(`[WebSocket] Player connected: ${playerId}`);

      gameStore.connections.set(playerId, ws);
      gameStore.players.set(playerId, {
        name: 'Player',
        socket: ws,
      });

      this.startPing(playerId, ws);

      ws.on('message', (data) => {
        try {
          const message: Message = JSON.parse(data.toString());
          this.handleMessage(playerId, ws, message);
        } catch (e) {
          console.error('[WebSocket] Message parse error:', e);
        }
      });

      ws.on('close', () => {
        console.log(`[WebSocket] Player disconnected: ${playerId}`);
        this.handleDisconnect(playerId);
      });

      ws.on('error', (error) => {
        console.error(`[WebSocket] Error for ${playerId}:`, error);
      });

      ws.send(
        JSON.stringify({
          type: 'server:player_id',
          timestamp: Date.now(),
          data: { playerId },
        }),
      );

      broadcastRoomList();
    });
  }

  private handleMessage(playerId: string, ws: WebSocket, message: Message): void {
    const player = gameStore.players.get(playerId);
    if (!player) return;

    switch (message.type) {
      case 'client:join_room': {
        const data = message.data as ClientJoinRoomData;
        if (data.playerName) {
          player.name = data.playerName;
        }

        const result = roomManager.joinRoom(
          data.roomId,
          playerId,
          player.name,
          ws,
          data.password,
        );

        if (result.success && result.room) {
          player.currentRoomId = data.roomId;
        } else {
          ws.send(
            JSON.stringify({
              type: 'error',
              timestamp: Date.now(),
              data: { message: result.error },
            }),
          );
        }
        break;
      }

      case 'client:leave_room': {
        const data = message.data as { roomId: string };
        roomManager.leaveRoom(data.roomId, playerId);
        player.currentRoomId = undefined;
        break;
      }

      case 'client:ready': {
        const data = message.data as ClientReadyData;
        roomManager.setPlayerReady(data.roomId, playerId, data.ready);
        break;
      }

      case 'client:input': {
        const data = message.data as ClientInputData;
        const roomId = player.currentRoomId;
        if (roomId) {
          roomManager.queueInput(
            roomId,
            playerId,
            data.tick,
            data.input,
            data.state,
          );
        }
        break;
      }

      case 'client:pong': {
        const ping = Date.now() - (message.data as { timestamp: number }).timestamp;
        roomManager.updatePing(playerId, ping);
        break;
      }

      case 'client:create_room': {
        const data = message.data as {
          name: string;
          trackId: string;
          maxPlayers: number;
          password?: string;
        };
        const room = roomManager.createRoom(
          playerId,
          player.name,
          data.name,
          data.trackId,
          data.maxPlayers,
          data.password,
        );
        if (room) {
          ws.send(
            JSON.stringify({
              type: 'server:room_created',
              timestamp: Date.now(),
              data: { roomId: room.id },
            }),
          );
        }
        break;
      }

      case 'client:quick_match': {
        const rooms = gameStore.rooms;
        let bestRoom = null;
        let bestScore = -1;

        for (const room of rooms.values()) {
          if (room.status === 'waiting' && room.players.size < room.maxPlayers) {
            const score = room.players.size;
            if (score > bestScore) {
              bestScore = score;
              bestRoom = room;
            }
          }
        }

        if (bestRoom) {
          const result = roomManager.joinRoom(
            bestRoom.id,
            playerId,
            player.name,
            ws,
          );
          if (result.success) {
            player.currentRoomId = bestRoom.id;
          }
        } else {
          const room = roomManager.createRoom(
            playerId,
            player.name,
            `${player.name}的房间`,
            'circuit-01',
            4,
          );
          if (room) {
            ws.send(
              JSON.stringify({
                type: 'server:room_created',
                timestamp: Date.now(),
                data: { roomId: room.id },
              }),
            );
          }
        }
        break;
      }
    }
  }

  private startPing(playerId: string, ws: WebSocket): void {
    const pingTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'server:ping',
            timestamp: Date.now(),
            data: { timestamp: Date.now() },
          }),
        );
      }
    }, GAME_CONSTANTS.PING_INTERVAL);

    this.pingTimers.set(playerId, pingTimer);
  }

  private handleDisconnect(playerId: string): void {
    const player = gameStore.players.get(playerId);
    if (player?.currentRoomId) {
      roomManager.leaveRoom(player.currentRoomId, playerId);
    }

    const pingTimer = this.pingTimers.get(playerId);
    if (pingTimer) {
      clearInterval(pingTimer);
      this.pingTimers.delete(playerId);
    }

    gameStore.connections.delete(playerId);
    gameStore.players.delete(playerId);
    broadcastRoomList();
  }
}
