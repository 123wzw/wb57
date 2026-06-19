import React, { useEffect, useRef } from 'react';
import { GameEngine } from '../../game/GameEngine';
import { useGameStore } from '../../store/useGameStore';
import { wsClient, entityInterpolator } from '../../network/NetworkEngine';
import { SpeedMeter } from './SpeedMeter';
import { Leaderboard } from './Leaderboard';
import { Minimap } from './Minimap';
import { formatTime } from '../../../shared/math/utils';
import { COLORS } from '../../../shared/constants';

interface GameCanvasProps {
  width: number;
  height: number;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ width, height }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameEngineRef = useRef<GameEngine | null>(null);
  const countdownRef = useRef<number | null>(null);

  const {
    playerId,
    track,
    gameState,
    gameStarted,
    gameFinished,
    localCarState,
    raceResults,
    currentRoom,
  } = useGameStore();

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    canvas.width = width;
    canvas.height = height;

    const gameEngine = new GameEngine(canvas);
    gameEngineRef.current = gameEngine;

    const handleGameState = (data: any) => {
      if (data.players) {
        for (const player of data.players) {
          if (player.id === playerId) {
            if (gameEngineRef.current && gameStarted) {
              gameEngineRef.current.onServerState(data.tick, player);
            }
          } else {
            entityInterpolator.addState(player.id, player);
          }
        }
      }
    };

    wsClient.on('server:game_state', handleGameState);

    const handleCountdown = (data: any) => {
      if (data.room?.status === 'countdown') {
        countdownRef.current = data.room.countdownValue;
      }
    };

    wsClient.on('server:room_state', handleCountdown);

    return () => {
      gameEngine.destroy();
      wsClient.off('server:game_state');
      wsClient.off('server:room_state');
    };
  }, [width, height]);

  useEffect(() => {
    if (!gameEngineRef.current || !track || !gameState || !playerId) return;

    const playerState = gameState.players.find((p) => p.id === playerId);
    if (!playerState) return;

    if (gameStarted && !gameFinished) {
      gameEngineRef.current.start(track, playerState, playerId);
    }
  }, [gameStarted, gameFinished, track, gameState, playerId]);

  useEffect(() => {
    return () => {
      if (gameEngineRef.current) {
        gameEngineRef.current.stop();
      }
    };
  }, []);

  if (!track || !gameState) {
    return (
      <div className="flex items-center justify-center h-full" style={{ background: COLORS.BACKGROUND }}>
        <div style={{ color: COLORS.PRIMARY, fontFamily: "'Orbitron', monospace" }}>
          正在加载游戏...
        </div>
      </div>
    );
  }

  const currentPlayer = gameState.players.find((p) => p.id === playerId);

  return (
    <div className="relative" style={{ width, height }}>
      <canvas ref={canvasRef} className="block" />

      {currentRoom?.status === 'countdown' && countdownRef.current !== null && countdownRef.current > 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div
            className="text-9xl font-bold"
            style={{
              color: COLORS.PRIMARY,
              fontFamily: "'Orbitron', monospace",
              textShadow: `0 0 50px ${COLORS.PRIMARY}, 0 0 100px ${COLORS.PRIMARY}`,
              animation: 'pulse 1s ease-in-out infinite',
            }}
          >
            {countdownRef.current}
          </div>
        </div>
      )}

      {currentPlayer && !gameFinished && (
        <>
          <SpeedMeter
            speed={currentPlayer.velocity}
            lap={currentPlayer.lap}
            totalLaps={track.laps}
            raceTime={currentPlayer.raceTime || (Date.now() - gameState.timestamp)}
          />
          <Leaderboard players={gameState.players} currentPlayerId={playerId} />
          <Minimap track={track} players={gameState.players} currentPlayerId={playerId} />
        </>
      )}

      {gameFinished && raceResults && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-y-auto py-8">
          <div
            className="rounded-xl p-8 max-w-2xl w-full mx-4"
            style={{
              background: 'rgba(18,18,26,0.98)',
              backdropFilter: 'blur(20px)',
              border: `2px solid ${COLORS.PRIMARY}`,
              boxShadow: `0 0 50px ${COLORS.PRIMARY}40`,
            }}
          >
            <h2
              className="text-5xl font-bold text-center mb-2"
              style={{
                color: COLORS.PRIMARY,
                fontFamily: "'Orbitron', monospace",
                textShadow: `0 0 30px ${COLORS.PRIMARY}`,
              }}
            >
              比赛结束!
            </h2>
            <p className="text-center text-gray-400 mb-8" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              本场比赛统计
            </p>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr style={{ borderBottom: `2px solid ${COLORS.PRIMARY}40` }}>
                    <th className="py-3 px-2 text-left text-xs text-gray-400 font-bold" style={{ fontFamily: "'Orbitron', monospace" }}>排名</th>
                    <th className="py-3 px-2 text-left text-xs text-gray-400 font-bold" style={{ fontFamily: "'Orbitron', monospace" }}>车手</th>
                    <th className="py-3 px-2 text-center text-xs text-gray-400 font-bold" style={{ fontFamily: "'Orbitron', monospace" }}>总成绩</th>
                    <th className="py-3 px-2 text-center text-xs text-gray-400 font-bold" style={{ fontFamily: "'Orbitron', monospace" }}>最佳单圈</th>
                    <th className="py-3 px-2 text-center text-xs text-gray-400 font-bold" style={{ fontFamily: "'Orbitron', monospace" }}>最高速度</th>
                    <th className="py-3 px-2 text-center text-xs text-gray-400 font-bold" style={{ fontFamily: "'Orbitron', monospace" }}>平均速度</th>
                    <th className="py-3 px-2 text-center text-xs text-gray-400 font-bold" style={{ fontFamily: "'Orbitron', monospace" }}>碰撞次数</th>
                  </tr>
                </thead>
                <tbody>
                  {raceResults.map((result, index) => (
                    <tr
                      key={result.playerId}
                      style={{
                        background: result.playerId === playerId ? `${COLORS.PRIMARY}15` : 'transparent',
                        borderBottom: index < raceResults.length - 1 ? '1px solid rgba(255,255,255,0.1)' : 'none',
                      }}
                    >
                      <td className="py-4 px-2">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold mx-auto"
                          style={{
                            background: result.position === 1 ? 'linear-gradient(135deg, #ffd700, #ff8c00)' :
                                       result.position === 2 ? 'linear-gradient(135deg, #c0c0c0, #808080)' :
                                       result.position === 3 ? 'linear-gradient(135deg, #cd7f32, #8b4513)' :
                                       COLORS.SURFACE_LIGHT,
                            color: result.position <= 3 ? '#000' : '#888',
                            fontFamily: "'Orbitron', monospace",
                            boxShadow: result.position <= 3 ? `0 0 15px ${result.position === 1 ? '#ffd700' : result.position === 2 ? '#c0c0c0' : '#cd7f32'}50` : 'none',
                          }}
                        >
                          {result.position}
                        </div>
                      </td>
                      <td className="py-4 px-2">
                        <div
                          className="font-bold text-base"
                          style={{
                            color: result.playerId === playerId ? COLORS.PRIMARY : '#fff',
                            fontFamily: "'JetBrains Mono', monospace",
                          }}
                        >
                          {result.playerName}
                          {result.playerId === playerId && (
                            <span
                              className="ml-2 text-xs px-2 py-0.5 rounded"
                              style={{ background: `${COLORS.PRIMARY}30`, color: COLORS.PRIMARY }}
                            >
                              你
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-2 text-center">
                        <div
                          className="font-bold text-lg"
                          style={{
                            color: COLORS.SUCCESS,
                            fontFamily: "'JetBrains Mono', monospace",
                          }}
                        >
                          {formatTime(result.totalTime)}
                        </div>
                      </td>
                      <td className="py-4 px-2 text-center">
                        <div
                          className="text-sm"
                          style={{
                            color: COLORS.WARNING,
                            fontFamily: "'JetBrains Mono', monospace",
                          }}
                        >
                          {formatTime(result.bestLap)}
                        </div>
                      </td>
                      <td className="py-4 px-2 text-center">
                        <div
                          className="text-sm font-bold"
                          style={{
                            color: '#f97316',
                            fontFamily: "'JetBrains Mono', monospace",
                          }}
                        >
                          {result.maxSpeed.toFixed(0)}
                          <span className="text-xs text-gray-500 ml-1">km/h</span>
                        </div>
                      </td>
                      <td className="py-4 px-2 text-center">
                        <div
                          className="text-sm"
                          style={{
                            color: '#22c55e',
                            fontFamily: "'JetBrains Mono', monospace",
                          }}
                        >
                          {result.avgSpeed.toFixed(0)}
                          <span className="text-xs text-gray-500 ml-1">km/h</span>
                        </div>
                      </td>
                      <td className="py-4 px-2 text-center">
                        <div
                          className="text-sm font-bold"
                          style={{
                            color: result.collisionCount > 5 ? COLORS.DANGER : result.collisionCount > 2 ? COLORS.WARNING : '#22c55e',
                            fontFamily: "'JetBrains Mono', monospace",
                          }}
                        >
                          {result.collisionCount}
                          <span className="text-xs text-gray-500 ml-1">次</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4">
              {raceResults.slice(0, 3).map((result) => (
                <div
                  key={result.playerId}
                  className="text-center p-4 rounded-lg"
                  style={{
                    background: result.position === 1 ? 'rgba(255, 215, 0, 0.1)' :
                               result.position === 2 ? 'rgba(192, 192, 192, 0.1)' :
                               'rgba(205, 127, 50, 0.1)',
                    border: `1px solid ${result.position === 1 ? '#ffd700' : result.position === 2 ? '#c0c0c0' : '#cd7f32'}40`,
                  }}
                >
                  <div
                    className="text-3xl mb-1"
                    style={{
                      color: result.position === 1 ? '#ffd700' : result.position === 2 ? '#c0c0c0' : '#cd7f32',
                    }}
                  >
                    {result.position === 1 ? '🥇' : result.position === 2 ? '🥈' : '🥉'}
                  </div>
                  <div
                    className="text-sm font-bold"
                    style={{
                      color: result.playerId === playerId ? COLORS.PRIMARY : '#fff',
                      fontFamily: "'JetBrains Mono', monospace",
                    }}
                  >
                    {result.playerName}
                  </div>
                  <div
                    className="text-xs text-gray-400 mt-1"
                    style={{ fontFamily: "'JetBrains Mono', monospace" }}
                  >
                    {formatTime(result.totalTime)}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 text-center text-gray-400 text-sm" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              5秒后自动返回房间...
            </div>
          </div>
        </div>
      )}

      <div className="absolute top-6 left-6 pointer-events-none">
        <div
          className="px-4 py-2 rounded-lg"
          style={{
            background: 'rgba(18,18,26,0.8)',
            border: `1px solid ${COLORS.SECONDARY}40`,
          }}
        >
          <div className="text-xs text-gray-400" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
            操作说明
          </div>
          <div className="text-sm" style={{ color: COLORS.SECONDARY, fontFamily: "'JetBrains Mono', monospace" }}>
            W/↑ 加速 · S/↓ 刹车 · A/← D/→ 转向 · 空格/Shift 漂移
          </div>
        </div>
      </div>
    </div>
  );
};
