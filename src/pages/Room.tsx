import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, Check, X, Clock, Play } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { wsClient } from '../network/NetworkEngine';
import { NeonButton } from '../components/ui/NeonButton';
import { COLORS } from '../../shared/constants';
import { getTrackById } from '../../shared/tracks/tracks';
import type { RoomInfo, ServerGameStartData } from '../../shared/types';

export default function Room() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();

  const {
    currentRoom,
    setCurrentRoom,
    setCurrentRoomId,
    playerId,
    setGameStart,
    resetGame,
  } = useGameStore();

  const [isReady, setIsReady] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (!roomId) {
      navigate('/');
      return;
    }

    const handleRoomState = (data: { room: RoomInfo }) => {
      setCurrentRoom(data.room);

      if (data.room.status === 'countdown') {
        setCountdown(data.room.countdownValue);
      } else {
        setCountdown(null);
      }

      const player = data.room.players.find((p) => p.id === playerId);
      if (player) {
        setIsReady(player.ready);
      }
    };

    wsClient.on('server:room_state', handleRoomState);

    wsClient.on('server:game_start', (data: ServerGameStartData) => {
      setGameStart(data);
      navigate(`/game/${roomId}`);
    });

    wsClient.send('client:join_room', {
      roomId,
      playerName: useGameStore.getState().playerName,
    });

    return () => {
      wsClient.off('server:room_state');
      wsClient.off('server:game_start');
      wsClient.send('client:leave_room', { roomId });
      setCurrentRoom(null);
      setCurrentRoomId(null);
    };
  }, [roomId, navigate, setCurrentRoom, setCurrentRoomId, playerId, setGameStart]);

  const handleReady = () => {
    if (!roomId) return;

    const newReady = !isReady;
    setIsReady(newReady);
    wsClient.send('client:ready', {
      roomId,
      ready: newReady,
    });
  };

  const handleLeave = () => {
    navigate('/');
  };

  const track = currentRoom ? getTrackById(currentRoom.trackId) : null;
  const allReady = currentRoom?.players.every((p) => p.ready);
  const enoughPlayers = currentRoom && currentRoom.players.length >= 2;
  const canStart = allReady && enoughPlayers;

  return (
    <div
      className="min-h-screen p-8"
      style={{
        background: `
          radial-gradient(ellipse at top, ${COLORS.PRIMARY}10 0%, transparent 50%),
          radial-gradient(ellipse at bottom, ${COLORS.SECONDARY}10 0%, transparent 50%),
          ${COLORS.BACKGROUND}
        `,
      }}
    >
      <div className="max-w-4xl mx-auto">
        <button
          onClick={handleLeave}
          className="flex items-center gap-2 mb-8 text-gray-400 hover:text-white transition-colors"
          style={{ fontFamily: "'JetBrains Mono', monospace" }}
        >
          <ArrowLeft size={20} />
          返回大厅
        </button>

        {currentRoom && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2">
              <div
                className="rounded-2xl p-6 mb-6"
                style={{
                  background: 'linear-gradient(135deg, rgba(26,26,46,0.8) 0%, rgba(18,18,26,0.9) 100%)',
                  border: `1px solid ${COLORS.PRIMARY}40`,
                  boxShadow: `0 0 30px ${COLORS.PRIMARY}20`,
                }}
              >
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h1
                      className="text-3xl font-bold mb-2"
                      style={{
                        color: COLORS.PRIMARY,
                        fontFamily: "'Orbitron', monospace",
                        textShadow: `0 0 20px ${COLORS.PRIMARY}60`,
                      }}
                    >
                      {currentRoom.name}
                    </h1>
                    <div className="flex items-center gap-4 text-gray-400">
                      <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        赛道: {track?.name || '未知'}
                      </span>
                      <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        <Users size={16} className="inline mr-1" />
                        {currentRoom.players.length}/{currentRoom.maxPlayers}
                      </span>
                    </div>
                  </div>

                  <div
                    className="px-4 py-2 rounded-lg"
                    style={{
                      background: currentRoom.status === 'waiting'
                        ? `${COLORS.SUCCESS}20`
                        : currentRoom.status === 'countdown'
                        ? `${COLORS.WARNING}20`
                        : `${COLORS.DANGER}20`,
                      border: `1px solid ${currentRoom.status === 'waiting'
                        ? COLORS.SUCCESS
                        : currentRoom.status === 'countdown'
                        ? COLORS.WARNING
                        : COLORS.DANGER}40`,
                    }}
                  >
                    <span
                      style={{
                        color: currentRoom.status === 'waiting'
                          ? COLORS.SUCCESS
                          : currentRoom.status === 'countdown'
                          ? COLORS.WARNING
                          : COLORS.DANGER,
                        fontFamily: "'Orbitron', monospace",
                      }}
                    >
                      {currentRoom.status === 'waiting' && '等待中'}
                      {currentRoom.status === 'countdown' && '准备中'}
                      {currentRoom.status === 'racing' && '比赛中'}
                      {currentRoom.status === 'finished' && '已结束'}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {currentRoom.players.map((player, index) => (
                    <div
                      key={player.id}
                      className="flex items-center justify-between p-4 rounded-xl"
                      style={{
                        background: player.id === playerId
                          ? `${COLORS.PRIMARY}15`
                          : 'rgba(26,26,46,0.5)',
                        border: `1px solid ${player.id === playerId ? COLORS.PRIMARY : 'transparent'}40`,
                      }}
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className="w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold"
                          style={{
                            background: player.color,
                            boxShadow: `0 0 15px ${player.color}80`,
                            color: '#000',
                            fontFamily: "'Orbitron', monospace",
                          }}
                        >
                          {player.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div
                            className="text-lg font-medium"
                            style={{
                              color: player.id === playerId ? COLORS.PRIMARY : '#fff',
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          >
                            {player.name}
                            {player.id === currentRoom.hostId && (
                              <span className="ml-2 text-xs" style={{ color: COLORS.WARNING }}>
                                房主
                              </span>
                            )}
                            {player.id === playerId && (
                              <span className="ml-2 text-xs" style={{ color: COLORS.PRIMARY }}>
                                你
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500">
                            玩家 #{index + 1}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        {player.ready ? (
                          <div
                            className="flex items-center gap-1 px-3 py-1 rounded-full"
                            style={{
                              background: `${COLORS.SUCCESS}20`,
                              color: COLORS.SUCCESS,
                            }}
                          >
                            <Check size={16} />
                            <span className="text-sm" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                              已准备
                            </span>
                          </div>
                        ) : (
                          <div
                            className="flex items-center gap-1 px-3 py-1 rounded-full"
                            style={{
                              background: `${COLORS.DANGER}20`,
                              color: COLORS.DANGER,
                            }}
                          >
                            <X size={16} />
                            <span className="text-sm" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                              未准备
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {currentRoom.players.length < currentRoom.maxPlayers && (
                  <div
                    className="mt-4 p-4 rounded-xl border-2 border-dashed text-center"
                    style={{
                      borderColor: `${COLORS.PRIMARY}30`,
                      color: '#666',
                    }}
                  >
                    <Users size={24} className="mx-auto mb-2 opacity-50" />
                    <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      等待更多玩家加入... ({currentRoom.players.length}/{currentRoom.maxPlayers})
                    </span>
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <NeonButton
                  onClick={handleLeave}
                  variant="secondary"
                  size="lg"
                  className="flex-1"
                >
                  <span className="flex items-center justify-center gap-2">
                    <X size={20} />
                    离开房间
                  </span>
                </NeonButton>
                <NeonButton
                  onClick={handleReady}
                  variant={isReady ? 'danger' : 'success'}
                  size="lg"
                  className="flex-1"
                >
                  <span className="flex items-center justify-center gap-2">
                    {isReady ? <X size={20} /> : <Check size={20} />}
                    {isReady ? '取消准备' : '准备游戏'}
                  </span>
                </NeonButton>
              </div>
            </div>

            <div>
              <div
                className="rounded-2xl p-6 sticky top-8"
                style={{
                  background: 'linear-gradient(135deg, rgba(26,26,46,0.8) 0%, rgba(18,18,26,0.9) 100%)',
                  border: `1px solid ${COLORS.SECONDARY}40`,
                  boxShadow: `0 0 30px ${COLORS.SECONDARY}20`,
                }}
              >
                <h3
                  className="text-xl font-bold mb-4"
                  style={{
                    color: COLORS.SECONDARY,
                    fontFamily: "'Orbitron', monospace",
                    textShadow: `0 0 15px ${COLORS.SECONDARY}60`,
                  }}
                >
                  游戏信息
                </h3>

                <div className="space-y-4">
                  <div className="p-4 rounded-lg" style={{ background: 'rgba(10,10,15,0.5)' }}>
                    <div className="text-xs text-gray-400 mb-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      赛道
                    </div>
                    <div style={{ color: '#fff', fontFamily: "'JetBrains Mono', monospace" }}>
                      {track?.name || '未知赛道'}
                    </div>
                    <div className="text-xs text-gray-500 mt-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      {track?.laps || 3} 圈
                    </div>
                  </div>

                  <div className="p-4 rounded-lg" style={{ background: 'rgba(10,10,15,0.5)' }}>
                    <div className="text-xs text-gray-400 mb-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      准备状态
                    </div>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ background: canStart ? COLORS.SUCCESS : COLORS.WARNING }}
                      />
                      <span
                        style={{
                          color: canStart ? COLORS.SUCCESS : COLORS.WARNING,
                          fontFamily: "'JetBrains Mono', monospace",
                        }}
                      >
                        {canStart ? '可以开始' : enoughPlayers ? '等待其他玩家准备' : '至少需要2名玩家'}
                      </span>
                    </div>
                  </div>

                  {countdown !== null && countdown > 0 && (
                    <div
                      className="p-6 rounded-xl text-center"
                      style={{
                        background: `${COLORS.WARNING}20`,
                        border: `2px solid ${COLORS.WARNING}`,
                      }}
                    >
                      <Clock
                        size={32}
                        className="mx-auto mb-2 animate-pulse"
                        style={{ color: COLORS.WARNING }}
                      />
                      <div
                        className="text-5xl font-bold"
                        style={{
                          color: COLORS.WARNING,
                          fontFamily: "'Orbitron', monospace",
                          textShadow: `0 0 30px ${COLORS.WARNING}`,
                        }}
                      >
                        {countdown}
                      </div>
                      <div className="text-sm mt-2" style={{ color: COLORS.WARNING, fontFamily: "'JetBrains Mono', monospace" }}>
                        秒后开始游戏
                      </div>
                    </div>
                  )}

                  <div className="p-4 rounded-lg" style={{ background: 'rgba(10,10,15,0.5)' }}>
                    <div className="text-xs text-gray-400 mb-2" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      操作说明
                    </div>
                    <div className="space-y-1 text-sm" style={{ color: '#888', fontFamily: "'JetBrains Mono', monospace" }}>
                      <div>W / ↑ - 加速</div>
                      <div>S / ↓ - 刹车</div>
                      <div>A / ← - 左转</div>
                      <div>D / → - 右转</div>
                      <div>空格 / Shift - 漂移</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
