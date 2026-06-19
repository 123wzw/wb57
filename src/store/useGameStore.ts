import { create } from 'zustand';
import type {
  InputState,
  CarState,
  PlayerState,
  GameState,
  RoomInfo,
  Track,
  ServerGameStartData,
  ServerRaceResultData,
} from '../../shared/types';

interface GameStore {
  playerId: string;
  playerName: string;
  setPlayerName: (name: string) => void;
  setPlayerId: (id: string) => void;

  currentRoomId: string | null;
  currentRoom: RoomInfo | null;
  rooms: RoomInfo[];
  setRooms: (rooms: RoomInfo[]) => void;
  setCurrentRoom: (room: RoomInfo | null) => void;
  setCurrentRoomId: (id: string | null) => void;

  gameStarted: boolean;
  gameFinished: boolean;
  track: Track | null;
  gameState: GameState | null;
  raceResults: ServerRaceResultData['results'] | null;

  localCarState: CarState | null;
  otherPlayers: Map<string, PlayerState>;
  inputState: InputState;

  setGameStart: (data: ServerGameStartData) => void;
  setGameState: (state: GameState) => void;
  setLocalCarState: (state: CarState) => void;
  setOtherPlayer: (player: PlayerState) => void;
  setInputState: (input: Partial<InputState>) => void;
  setRaceResults: (results: ServerRaceResultData['results']) => void;
  resetGame: () => void;

  isConnected: boolean;
  setConnected: (connected: boolean) => void;
  ping: number;
  setPing: (ping: number) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  playerId: '',
  playerName: '',
  setPlayerName: (name) => set({ playerName: name }),
  setPlayerId: (id) => set({ playerId: id }),

  currentRoomId: null,
  currentRoom: null,
  rooms: [],
  setRooms: (rooms) => set({ rooms }),
  setCurrentRoom: (room) => set({ currentRoom: room }),
  setCurrentRoomId: (id) => set({ currentRoomId: id }),

  gameStarted: false,
  gameFinished: false,
  track: null,
  gameState: null,
  raceResults: null,

  localCarState: null,
  otherPlayers: new Map(),
  inputState: {
    left: false,
    right: false,
    accel: false,
    brake: false,
    drift: false,
  },

  setGameStart: (data) =>
    set({
      gameStarted: true,
      gameFinished: false,
      track: data.track,
      gameState: data.gameState,
      localCarState: data.gameState.players.find((p) => p.id === useGameStore.getState().playerId) || null,
      raceResults: null,
    }),

  setGameState: (state) =>
    set({ gameState: state }),

  setLocalCarState: (state) =>
    set({ localCarState: state }),

  setOtherPlayer: (player) =>
    set((state) => {
      const newOtherPlayers = new Map(state.otherPlayers);
      newOtherPlayers.set(player.id, player);
      return { otherPlayers: newOtherPlayers };
    }),

  setInputState: (input) =>
    set((state) => ({
      inputState: { ...state.inputState, ...input },
    })),

  setRaceResults: (results) =>
    set({ raceResults: results, gameFinished: true }),

  resetGame: () =>
    set({
      gameStarted: false,
      gameFinished: false,
      track: null,
      gameState: null,
      localCarState: null,
      otherPlayers: new Map(),
      raceResults: null,
      inputState: {
        left: false,
        right: false,
        accel: false,
        brake: false,
        drift: false,
      },
    }),

  isConnected: false,
  setConnected: (connected) => set({ isConnected: connected }),
  ping: 0,
  setPing: (ping) => set({ ping }),
}));
