export type MessageType =
  | 'client:join_room'
  | 'client:leave_room'
  | 'client:ready'
  | 'client:input'
  | 'client:pong'
  | 'client:chat'
  | 'client:create_room'
  | 'client:quick_match'
  | 'server:room_list'
  | 'server:room_state'
  | 'server:game_start'
  | 'server:game_state'
  | 'server:player_state'
  | 'server:race_result'
  | 'server:ping'
  | 'server:chat'
  | 'error';

export interface InputState {
  left: boolean;
  right: boolean;
  accel: boolean;
  brake: boolean;
  drift: boolean;
}

export interface CarState {
  id: string;
  x: number;
  y: number;
  angle: number;
  velocity: number;
  angularVelocity: number;
  driftAngle: number;
}

export interface PlayerState extends CarState {
  name: string;
  color: string;
  lap: number;
  checkpoint: number;
  raceTime: number;
  bestLapTime: number;
  ping: number;
  finished: boolean;
  maxSpeed: number;
  totalDistance: number;
  collisionCount: number;
}

export interface GameState {
  tick: number;
  timestamp: number;
  players: PlayerState[];
  raceStarted: boolean;
  raceFinished: boolean;
  countdown: number;
  trackId: string;
}

export interface RoomInfo {
  id: string;
  name: string;
  trackId: string;
  maxPlayers: number;
  hostId: string;
  players: Array<{ id: string; name: string; ready: boolean; color: string }>;
  hasPassword: boolean;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  countdownValue?: number;
}

export interface TrackWaypoint {
  x: number;
  y: number;
}

export interface Track {
  id: string;
  name: string;
  waypoints: TrackWaypoint[];
  width: number;
  innerPolygon: TrackWaypoint[];
  outerPolygon: TrackWaypoint[];
  checkpoints: Array<{ x: number; y: number; radius: number }>;
  startPosition: { x: number; y: number; angle: number };
  startPositions: Array<{ x: number; y: number; angle: number }>;
  laps: number;
}

export interface Message<T = unknown> {
  type: MessageType;
  tick?: number;
  timestamp: number;
  data: T;
}

export interface ClientJoinRoomData {
  roomId: string;
  playerName: string;
  password?: string;
}

export interface ClientReadyData {
  roomId: string;
  ready: boolean;
}

export interface ClientInputData {
  tick: number;
  input: InputState;
  state: CarState;
}

export interface ServerRoomStateData {
  room: RoomInfo;
}

export interface ServerGameStartData {
  gameState: GameState;
  track: Track;
}

export interface ServerGameStateData {
  tick: number;
  players: PlayerState[];
  timestamp: number;
}

export interface ServerRaceResultData {
  results: Array<{
    position: number;
    playerId: string;
    playerName: string;
    totalTime: number;
    bestLap: number;
    maxSpeed: number;
    avgSpeed: number;
    collisionCount: number;
  }>;
}

export interface CarConstants {
  MAX_SPEED: number;
  ACCELERATION: number;
  BRAKE_FORCE: number;
  FRICTION: number;
  DRAG: number;
  STEER_ACCEL: number;
  MAX_STEER: number;
  STEER_RETURN: number;
  DRIFT_FACTOR: number;
  DRIFT_THRESHOLD: number;
  MASS: number;
  COLLISION_RADIUS: number;
}
