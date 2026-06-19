## 1. 架构设计

```mermaid
graph TD
    subgraph "客户端"
        A["React UI 层"] --> B["游戏状态管理 (Zustand)"]
        B --> C["Canvas 渲染引擎"]
        D["输入系统 (键盘/触摸)"] --> E["客户端预测引擎"]
        E --> F["物理引擎"]
        F --> C
        G["网络层 (WebSocket)"] <--> B
        G <--> E
        H["插值/外推器"] --> C
        G --> H
    end

    subgraph "网络层"
        I["WebSocket 协议"]
        J["UDP 模拟 (心跳 + 序号)"]
        K["消息压缩 (delta encoding)"]
    end

    subgraph "服务器"
        L["WebSocket 服务器 (ws)"] <--> I
        L --> M["房间管理器"]
        M --> N["游戏循环 (60Hz)"]
        N --> O["权威物理引擎"]
        O --> P["碰撞检测系统"]
        N --> Q["状态同步器"]
        Q --> L
        R["反作弊模块"] --> O
        S["延迟补偿器"] --> O
    end

    subgraph "共享层"
        T["类型定义 (shared/types)"]
        U["常量配置 (shared/constants)"]
        V["数学工具 (shared/math)"]
    end

    T --> F
    T --> O
    U --> F
    U --> O
    V --> F
    V --> O
```

## 2. 技术描述

- **前端**：React 18 + TypeScript + Vite + Tailwind CSS 3 + Zustand
- **Canvas 渲染**：原生 2D Context，60fps 渲染循环
- **后端**：Express 4 + TypeScript + WebSocket (ws 库)
- **状态同步**：服务器授权模式 (Server Authority) + 客户端预测 + 服务器回滚
- **网络协议**：WebSocket + 自定义二进制消息格式 + 消息序号 + 丢包重传
- **物理引擎**：自定义 2D 刚体物理，支持摩擦、弹性碰撞、漂移力学
- **碰撞检测**：分离轴定理 (SAT) + 赛道多边形碰撞 + 空间网格划分

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 游戏大厅页面 |
| /room/:roomId | 游戏房间页面 |
| /game/:roomId | 游戏对战页面 |

## 4. WebSocket 消息协议

### 4.1 消息类型定义

```typescript
// shared/types.ts

export type MessageType =
  | 'client:join_room'
  | 'client:leave_room'
  | 'client:ready'
  | 'client:input'
  | 'client:pong'
  | 'server:room_state'
  | 'server:game_start'
  | 'server:game_state'
  | 'server:player_state'
  | 'server:race_result'
  | 'server:ping'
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
  ping: number;
}

export interface GameState {
  tick: number;
  timestamp: number;
  players: PlayerState[];
  raceStarted: boolean;
  raceFinished: boolean;
  countdown: number;
}

export interface RoomInfo {
  id: string;
  name: string;
  trackId: string;
  maxPlayers: number;
  players: Array<{ id: string; name: string; ready: boolean }>;
  hasPassword: boolean;
}
```

### 4.2 消息频率
- 客户端输入：30Hz (每 33ms 发送一次)
- 服务器状态同步：20Hz (每 50ms 发送一次)
- Ping/Pong：每秒一次

### 4.3 消息格式
```
[消息类型(1字节)][序号(4字节)][时间戳(8字节)][Payload(N字节)]
```

## 5. 服务器架构

```mermaid
graph TD
    A["WebSocket 连接层"] --> B["消息路由器"]
    B --> C["认证/会话管理"]
    B --> D["房间管理器"]
    D --> E["房间实例池"]
    E --> F["游戏房间 1"]
    E --> G["游戏房间 2"]
    E --> H["游戏房间 N"]
    
    subgraph "游戏房间"
        I["游戏循环 (60Hz)"] --> J["输入队列"]
        J --> K["权威物理模拟"]
        K --> L["碰撞检测"]
        K --> M["反作弊校验"]
        L --> N["状态更新"]
        M --> N
        N --> O["状态广播 (20Hz)"]
        P["延迟补偿器"] --> K
    end
    
    Q["全局状态存储 (内存)"] --> D
    R["日志系统"] --> A
    R --> D
    R --> I
```

## 6. 核心技术实现

### 6.1 物理引擎 (Car Physics)

```typescript
// shared/physics/CarPhysics.ts

export const CAR_CONSTANTS = {
  MAX_SPEED: 320,
  ACCELERATION: 220,
  BRAKE_FORCE: 350,
  FRICTION: 0.6,
  DRAG: 0.0005,
  STEER_ACCEL: 6,
  MAX_STEER: 2.2,
  STEER_RETURN: 5,
  DRIFT_FACTOR: 0.8,
  DRIFT_THRESHOLD: 0.4,
  MASS: 80,
  COLLISION_RADIUS: 18,
};

export function updateCarPhysics(
  car: CarState,
  input: InputState,
  dt: number,
  track: Track
): CarState {
  // 加速/刹车
  if (input.accel) {
    car.velocity = Math.min(car.velocity + CAR_CONSTANTS.ACCELERATION * dt, CAR_CONSTANTS.MAX_SPEED);
  }
  if (input.brake) {
    car.velocity = Math.max(car.velocity - CAR_CONSTANTS.BRAKE_FORCE * dt, -CAR_CONSTANTS.MAX_SPEED * 0.3);
  }
  
  // 摩擦和空气阻力
  car.velocity *= 1 - CAR_CONSTANTS.FRICTION * dt;
  car.velocity *= 1 - CAR_CONSTANTS.DRAG * Math.abs(car.velocity) * dt;
  
  // 转向
  const speedFactor = Math.min(Math.abs(car.velocity) / (CAR_CONSTANTS.MAX_SPEED * 0.5), 1);
  let steerAmount = 0;
  if (input.left) steerAmount -= CAR_CONSTANTS.STEER_ACCEL * dt * speedFactor;
  if (input.right) steerAmount += CAR_CONSTANTS.STEER_ACCEL * dt * speedFactor;
  
  // 漂移处理
  if (input.drift && Math.abs(car.velocity) > CAR_CONSTANTS.MAX_SPEED * 0.3) {
    car.driftAngle = Math.min(car.driftAngle + dt * 3, 1);
    steerAmount *= 1.5;
  } else {
    car.driftAngle = Math.max(0, car.driftAngle - dt * 2);
  }
  
  car.angularVelocity += steerAmount;
  car.angularVelocity *= 1 - CAR_CONSTANTS.STEER_RETURN * dt;
  car.angularVelocity = Math.max(-CAR_CONSTANTS.MAX_STEER, Math.min(CAR_CONSTANTS.MAX_STEER, car.angularVelocity));
  
  car.angle += car.angularVelocity * dt;
  
  // 位置更新（带漂移效果）
  const driftOffset = car.driftAngle * CAR_CONSTANTS.DRIFT_FACTOR;
  const moveAngle = car.angle + car.angularVelocity * driftOffset * 0.5;
  
  car.x += Math.cos(moveAngle) * car.velocity * dt;
  car.y += Math.sin(moveAngle) * car.velocity * dt;
  
  // 赛道碰撞检测和响应
  handleTrackCollision(car, track);
  
  // 赛车之间碰撞
  // handleCarCollisions(car, otherCars);
  
  return car;
}
```

### 6.2 赛道碰撞检测

使用多边形赛道 + 线段碰撞检测：

```typescript
// server/collision/TrackCollision.ts

export interface Track {
  waypoints: Array<{ x: number; y: number }>;
  width: number;
  innerPolygon: Array<{ x: number; y: number }>;
  outerPolygon: Array<{ x: number; y: number }>;
  checkpoints: Array<{ x: number; y: number; radius: number }>;
}

export function pointToSegmentDistance(
  px: number, py: number,
  x1: number, y1: number,
  x2: number, y2: number
): { distance: number; closestX: number; closestY: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  
  if (lenSq === 0) {
    return { distance: Math.hypot(px - x1, py - y1), closestX: x1, closestY: y1, t: 0 };
  }
  
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  
  const closestX = x1 + t * dx;
  const closestY = y1 + t * dy;
  
  return {
    distance: Math.hypot(px - closestX, py - closestY),
    closestX,
    closestY,
    t,
  };
}

export function handleTrackCollision(car: CarState, track: Track): void {
  let minDist = Infinity;
  let closestPoint = { x: 0, y: 0 };
  let normal = { x: 0, y: 0 };
  
  // 检查与赛道内外边界的碰撞
  const allEdges = [...track.outerPolygon, ...track.innerPolygon];
  
  for (let i = 0; i < allEdges.length; i++) {
    const p1 = allEdges[i];
    const p2 = allEdges[(i + 1) % allEdges.length];
    
    const result = pointToSegmentDistance(car.x, car.y, p1.x, p1.y, p2.x, p2.y);
    
    if (result.distance < minDist) {
      minDist = result.distance;
      closestPoint = { x: result.closestX, y: result.closestY };
      
      // 计算法线
      const dx = car.x - result.closestX;
      const dy = car.y - result.closestY;
      const len = Math.hypot(dx, dy) || 1;
      normal = { x: dx / len, y: dy / len };
    }
  }
  
  // 碰撞响应
  const collisionRadius = CAR_CONSTANTS.COLLISION_RADIUS;
  if (minDist < collisionRadius) {
    const pushDistance = collisionRadius - minDist;
    
    // 推出赛道
    car.x += normal.x * pushDistance;
    car.y += normal.y * pushDistance;
    
    // 速度反射和衰减
    const dotProduct = car.velocity * (Math.cos(car.angle) * normal.x + Math.sin(car.angle) * normal.y);
    
    if (dotProduct < 0) {
      // 反射速度方向
      const reflectionAngle = 2 * Math.atan2(normal.y, normal.x) - car.angle;
      
      // 能量损失（弹性碰撞系数）
      const elasticity = 0.4;
      car.velocity *= elasticity;
      
      // 应用反射
      car.angle = reflectionAngle;
    }
  }
}
```

### 6.3 网络延迟补偿 (Client-Side Prediction + Server Reconciliation)

```typescript
// client/network/NetworkEngine.ts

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
  private clientTick = 0;
  private serverTick = 0;
  private inputBuffer: InputEntry[] = [];
  private stateBuffer: StateEntry[] = [];
  private lastServerState: CarState | null = null;
  
  // 客户端发送输入
  sendInput(input: InputState, currentState: CarState): void {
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
    
    // 发送到服务器
    this.sendMessage('client:input', {
      tick: this.clientTick,
      input,
    });
  }
  
  // 接收服务器状态
  onServerState(serverState: { tick: number; state: CarState }): void {
    this.serverTick = serverState.tick;
    this.lastServerState = serverState.state;
    
    // 客户端预测回滚
    this.reconcileStates(serverState.tick, serverState.state);
  }
  
  // 状态校正
  private reconcileStates(authoritativeTick: number, authoritativeState: CarState): void {
    // 移除已经确认的输入和状态
    this.inputBuffer = this.inputBuffer.filter(e => e.tick > authoritativeTick);
    this.stateBuffer = this.stateBuffer.filter(e => e.tick > authoritativeTick);
    
    // 从权威状态开始，重新应用所有未确认的输入
    let reconciledState = { ...authoritativeState };
    
    for (const entry of this.inputBuffer) {
      reconciledState = updateCarPhysics(reconciledState, entry.input, 1 / 60, currentTrack);
    }
    
    // 计算误差，平滑过渡
    const currentClientState = this.stateBuffer[this.stateBuffer.length - 1]?.state;
    if (currentClientState) {
      const posError = Math.hypot(
        reconciledState.x - currentClientState.x,
        reconciledState.y - currentClientState.y
      );
      
      // 如果误差超过阈值，进行平滑校正
      if (posError > 5) {
        this.smoothCorrection(currentClientState, reconciledState);
      }
    }
  }
  
  // 平滑校正（避免位置跳变）
  private smoothCorrection(from: CarState, to: CarState): void {
    const alpha = 0.15; // 每帧校正 15%
    carState.x += (to.x - from.x) * alpha;
    carState.y += (to.y - from.y) * alpha;
    carState.angle += normalizeAngle(to.angle - from.angle) * alpha;
    carState.velocity += (to.velocity - from.velocity) * alpha;
  }
}

// 其他玩家位置插值
export class EntityInterpolator {
  private positionBuffer: Array<{ state: PlayerState; timestamp: number }> = [];
  private interpolationDelay = 100; // 100ms 延迟
  
  addState(state: PlayerState): void {
    this.positionBuffer.push({ state, timestamp: Date.now() });
    
    // 保留最近 1 秒的数据
    const cutoff = Date.now() - 1000;
    this.positionBuffer = this.positionBuffer.filter(e => e.timestamp > cutoff);
  }
  
  getInterpolatedState(): PlayerState | null {
    if (this.positionBuffer.length < 2) {
      return this.positionBuffer[0]?.state || null;
    }
    
    const renderTime = Date.now() - this.interpolationDelay;
    
    // 找到插值区间
    for (let i = 0; i < this.positionBuffer.length - 1; i++) {
      const prev = this.positionBuffer[i];
      const next = this.positionBuffer[i + 1];
      
      if (renderTime >= prev.timestamp && renderTime <= next.timestamp) {
        const t = (renderTime - prev.timestamp) / (next.timestamp - prev.timestamp);
        return this.lerpState(prev.state, next.state, t);
      }
    }
    
    // 如果渲染时间超过最新状态，使用外推
    const lastTwo = this.positionBuffer.slice(-2);
    const dt = (renderTime - lastTwo[1].timestamp) / (lastTwo[1].timestamp - lastTwo[0].timestamp);
    return this.extrapolateState(lastTwo[0].state, lastTwo[1].state, Math.min(dt, 0.5));
  }
  
  private lerpState(a: PlayerState, b: PlayerState, t: number): PlayerState {
    return {
      ...b,
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: a.angle + normalizeAngle(b.angle - a.angle) * t,
      velocity: a.velocity + (b.velocity - a.velocity) * t,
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
```

### 6.4 服务器授权与反作弊

```typescript
// server/anticheat/AntiCheat.ts

export class AntiCheatModule {
  // 最大允许的位置误差（像素）
  private readonly MAX_POSITION_ERROR = 30;
  private readonly MAX_SPEED_MULTIPLIER = 1.2;
  
  validatePlayerInput(
    playerId: string,
    clientState: CarState,
    input: InputState,
    serverState: CarState,
    dt: number
  ): { valid: boolean; reason?: string; correctedState?: CarState } {
    // 1. 速度检查
    const maxAllowedSpeed = CAR_CONSTANTS.MAX_SPEED * this.MAX_SPEED_MULTIPLIER;
    if (Math.abs(clientState.velocity) > maxAllowedSpeed) {
      return {
        valid: false,
        reason: 'Speed hack detected',
        correctedState: { ...serverState, velocity: Math.sign(clientState.velocity) * maxAllowedSpeed },
      };
    }
    
    // 2. 位置跳变检查
    const posDelta = Math.hypot(clientState.x - serverState.x, clientState.y - serverState.y);
    const maxPossibleDistance = maxAllowedSpeed * dt * 2; // 2倍冗余
    
    if (posDelta > maxPossibleDistance) {
      return {
        valid: false,
        reason: 'Teleport detected',
        correctedState: { ...serverState },
      };
    }
    
    // 3. 模拟物理检查（重新运行物理模拟来验证）
    const simulatedState = updateCarPhysics({ ...serverState }, input, dt, track);
    const simError = Math.hypot(simulatedState.x - clientState.x, simulatedState.y - clientState.y);
    
    if (simError > this.MAX_POSITION_ERROR) {
      return {
        valid: false,
        reason: 'Physics mismatch',
        correctedState: simulatedState,
      };
    }
    
    return { valid: true };
  }
  
  // 统计异常行为
  private playerViolations = new Map<string, number>();
  
  onViolation(playerId: string, reason: string): void {
    const count = (this.playerViolations.get(playerId) || 0) + 1;
    this.playerViolations.set(playerId, count);
    
    console.warn(`[AntiCheat] Violation for ${playerId}: ${reason} (count: ${count})`);
    
    // 超过阈值踢出
    if (count >= 5) {
      this.kickPlayer(playerId, 'Too many cheating attempts');
    }
  }
}
```

## 7. 数据模型

### 7.1 实体关系图

```mermaid
erDiagram
    PLAYER ||--o{ ROOM_MEMBER : "is in"
    ROOM ||--o{ ROOM_MEMBER : "has"
    ROOM ||--|| TRACK : "uses"
    PLAYER ||--o{ RACE_RESULT : "has"
    ROOM ||--o{ RACE_RESULT : "produces"
    
    PLAYER {
        string id PK
        string name
        string color
        number ping
        boolean isReady
    }
    
    ROOM {
        string id PK
        string name
        string trackId FK
        number maxPlayers
        boolean hasPassword
        string password
        string status
        Date createdAt
    }
    
    ROOM_MEMBER {
        string playerId FK
        string roomId FK
        Date joinedAt
        boolean isReady
        number carColor
    }
    
    TRACK {
        string id PK
        string name
        JSON waypoints
        number width
        number laps
    }
    
    RACE_RESULT {
        string id PK
        string roomId FK
        string playerId FK
        number position
        number totalTime
        number bestLap
        Date finishedAt
    }
```

### 7.2 内存数据存储

```typescript
// server/store/GameStore.ts

interface GameStore {
  rooms: Map<string, Room>;
  players: Map<string, Player>;
  connections: Map<string, WebSocket>;
}

export const gameStore: GameStore = {
  rooms: new Map(),
  players: new Map(),
  connections: new Map(),
};

// 房间状态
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
  createdAt: number;
}

export interface RoomPlayer {
  id: string;
  name: string;
  color: string;
  ready: boolean;
  ping: number;
  lastPingTime: number;
}
```

## 8. 项目结构

```
wb57/
├── shared/                    # 前后端共享代码
│   ├── types.ts               # 公共类型定义
│   ├── constants.ts           # 游戏常量配置
│   ├── physics/
│   │   └── CarPhysics.ts      # 共享物理引擎
│   └── math/
│       └── utils.ts           # 数学工具函数
├── client/                    # 前端代码 (React)
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Lobby.tsx      # 游戏大厅
│   │   │   ├── Room.tsx       # 房间页面
│   │   │   └── Game.tsx       # 游戏对战页面
│   │   ├── components/
│   │   │   ├── game/
│   │   │   │   ├── GameCanvas.tsx    # Canvas 渲染组件
│   │   │   │   ├── SpeedMeter.tsx    # 速度表
│   │   │   │   ├── Leaderboard.tsx   # 排名面板
│   │   │   │   └── Minimap.tsx       # 迷你地图
│   │   │   └── ui/
│   │   │       ├── RoomCard.tsx      # 房间卡片
│   │   │       └── NeonButton.tsx    # 霓虹按钮
│   │   ├── game/
│   │   │   ├── GameEngine.ts         # 游戏主循环
│   │   │   ├── CanvasRenderer.ts     # Canvas 渲染器
│   │   │   ├── InputManager.ts       # 输入管理
│   │   │   └── ParticleSystem.ts     # 粒子特效系统
│   │   ├── network/
│   │   │   ├── NetworkEngine.ts      # 网络引擎（预测+回滚）
│   │   │   └── EntityInterpolator.ts # 实体插值器
│   │   ├── store/
│   │   │   └── useGameStore.ts       # Zustand 状态管理
│   │   └── utils/
│   └── ...
├── server/                    # 后端代码 (Express + WebSocket)
│   ├── src/
│   │   ├── index.ts           # 服务器入口
│   │   ├── websocket/
│   │   │   └── WebSocketServer.ts  # WebSocket 服务器
│   │   ├── rooms/
│   │   │   ├── RoomManager.ts      # 房间管理器
│   │   │   └── GameRoom.ts         # 游戏房间实例
│   │   ├── game/
│   │   │   ├── GameLoop.ts         # 游戏主循环 (60Hz)
│   │   │   ├── StateBroadcaster.ts # 状态同步器
│   │   │   └── ServerPhysics.ts    # 服务器权威物理
│   │   ├── collision/
│   │   │   └── TrackCollision.ts   # 碰撞检测系统
│   │   ├── anticheat/
│   │   │   └── AntiCheat.ts        # 反作弊模块
│   │   ├── store/
│   │   │   └── GameStore.ts        # 内存数据存储
│   │   └── tracks/
│   │       └── Track1.ts           # 赛道数据
│   └── ...
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 9. 性能优化

### 9.1 前端优化
- Canvas 分层渲染：静态赛道一层，动态物体一层，UI 一层
- 离屏 Canvas 预渲染赛道背景
- 粒子系统对象池复用
- 帧率自适应：根据设备性能动态调整渲染质量

### 9.2 网络优化
- Delta 编码：只发送状态变化部分
- 消息合并：将多个小消息合并发送
- 关键帧插值：每 5 帧发送一个完整状态，中间只发送增量
- 带宽限制：根据网络状况动态调整发送频率

### 9.3 服务器优化
- 空间网格划分：减少碰撞检测的计算量
- 物理模拟并行化：使用 worker threads
- 内存池：重用游戏对象，减少 GC 压力
