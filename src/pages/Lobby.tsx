import React, { useState, useEffect } from 'react';
import { Plus, Zap, Settings, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../store/useGameStore';
import { wsClient } from '../network/NetworkEngine';
import { NeonButton } from '../components/ui/NeonButton';
import { RoomCard } from '../components/ui/RoomCard';
import { COLORS, PLAYER_COLORS } from '../../shared/constants';
import { getTracksList } from '../../shared/tracks/tracks';
import type { RoomInfo } from '../../shared/types';

export default function Lobby() {
  const navigate = useNavigate();
  const {
    playerName, setPlayerName, playerId, rooms, setRooms, setCurrentRoomId, isConnected, ping,
  } = useGameStore();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [selectedTrack, setSelectedTrack] = useState('circuit-01');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [password, setPassword] = useState('');
  const [nameInput, setNameInput] = useState(playerName || '');

  const tracks = getTracksList();

  useEffect(() => {
    const handleRoomList = (data: { rooms: RoomInfo[] }) => {
      setRooms(data.rooms);
    };

    wsClient.on('server:room_list', handleRoomList);

    return () => {
      wsClient.off('server:room_list');
    };
  }, [setRooms]);

  const handleQuickMatch = () => {
    if (!playerName.trim()) {
      alert('请先输入昵称');
      return;
    }

    wsClient.send('client:quick_match', {
      playerName: playerName.trim(),
    });

    wsClient.once('server:room_created', (data: { roomId: string }) => {
      setCurrentRoomId(data.roomId);
      navigate(`/room/${data.roomId}`);
    });
  };

  const handleCreateRoom = () => {
    if (!playerName.trim()) {
      alert('请先输入昵称');
      return;
    }

    wsClient.send('client:create_room', {
      name: roomName || `${playerName}的房间`,
      trackId: selectedTrack,
      maxPlayers,
      password: password || undefined,
    });

    wsClient.once('server:room_created', (data: { roomId: string }) => {
      setCurrentRoomId(data.roomId);
      navigate(`/room/${data.roomId}`);
      setShowCreateModal(false);
    });
  };

  const handleJoinRoom = (roomId: string) => {
    if (!playerName.trim()) {
      alert('请先输入昵称');
      return;
    }

    wsClient.send('client:join_room', {
      roomId,
      playerName: playerName.trim(),
    });

    wsClient.once('server:room_state', () => {
      setCurrentRoomId(roomId);
      navigate(`/room/${roomId}`);
    });

    wsClient.once('error', (data: { message: string }) => {
      alert(data.message);
    });
  };

  const handleSaveName = () => {
    if (nameInput.trim()) {
      setPlayerName(nameInput.trim());
    }
  };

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
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1
                className="text-5xl font-bold mb-2"
                style={{
                  color: COLORS.PRIMARY,
                  fontFamily: "'Orbitron', monospace",
                  textShadow: `0 0 30px ${COLORS.PRIMARY}, 0 0 60px ${COLORS.PRIMARY}40`,
                }}
              >
                NEON RACER
              </h1>
              <p
                className="text-gray-400 text-lg"
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                多人在线 2D 赛车游戏
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div
                className="flex items-center gap-2 px-4 py-2 rounded-lg"
                style={{
                  background: 'rgba(18,18,26,0.8)',
                  border: `1px solid ${isConnected ? COLORS.SUCCESS : COLORS.DANGER}40`,
                }}
              >
                <div
                  className="w-3 h-3 rounded-full animate-pulse"
                  style={{ background: isConnected ? COLORS.SUCCESS : COLORS.DANGER }}
                />
                <span style={{ color: isConnected ? COLORS.SUCCESS : COLORS.DANGER, fontFamily: "'JetBrains Mono', monospace" }}>
                  {isConnected ? '已连接' : '断开'}
                </span>
                {ping > 0 && (
                  <span className="text-gray-400" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                    · {ping}ms
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold"
                  style={{
                    background: PLAYER_COLORS[0],
                    boxShadow: `0 0 15px ${PLAYER_COLORS[0]}80`,
                  }}
                >
                  <User size={20} style={{ color: '#000' }} />
                </div>
                <div>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    onBlur={handleSaveName}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                    placeholder="输入昵称..."
                    className="bg-transparent border-b-2 outline-none text-white text-lg px-2 py-1 w-32"
                    style={{
                      borderColor: COLORS.PRIMARY,
                      fontFamily: "'JetBrains Mono', monospace",
                    }}
                    maxLength={12}
                  />
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="flex gap-4 mb-8">
          <NeonButton onClick={handleQuickMatch} variant="success" size="lg" className="flex-1">
            <span className="flex items-center justify-center gap-2">
              <Zap size={24} />
              快速匹配
            </span>
          </NeonButton>
          <NeonButton onClick={() => setShowCreateModal(true)} variant="primary" size="lg" className="flex-1">
            <span className="flex items-center justify-center gap-2">
              <Plus size={24} />
              创建房间
            </span>
          </NeonButton>
        </div>

        <div>
          <h2
            className="text-2xl font-bold mb-4"
            style={{
              color: COLORS.SECONDARY,
              fontFamily: "'Orbitron', monospace",
              textShadow: `0 0 15px ${COLORS.SECONDARY}60`,
            }}
          >
            游戏房间
          </h2>

          {rooms.length === 0 ? (
            <div
              className="rounded-xl p-12 text-center"
              style={{
                background: 'rgba(18,18,26,0.5)',
                border: `2px dashed ${COLORS.PRIMARY}30`,
              }}
            >
              <Settings
                size={48}
                className="mx-auto mb-4"
                style={{ color: COLORS.PRIMARY, opacity: 0.5 }}
              />
              <p
                className="text-xl text-gray-400"
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                暂无可用房间
              </p>
              <p
                className="text-gray-500 mt-2"
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                创建一个新房间或等待其他玩家加入
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map((room) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  onJoin={() => handleJoinRoom(room.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {showCreateModal && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: 'rgba(0,0,0,0.8)' }}
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="rounded-2xl p-8 max-w-md w-full mx-4"
            style={{
              background: 'linear-gradient(135deg, rgba(26,26,46,0.95) 0%, rgba(18,18,26,0.98) 100%)',
              border: `2px solid ${COLORS.PRIMARY}60`,
              boxShadow: `0 0 50px ${COLORS.PRIMARY}30`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              className="text-2xl font-bold mb-6 text-center"
              style={{
                color: COLORS.PRIMARY,
                fontFamily: "'Orbitron', monospace",
                textShadow: `0 0 20px ${COLORS.PRIMARY}80`,
              }}
            >
              创建房间
            </h3>

            <div className="space-y-4">
              <div>
                <label
                  className="block text-sm mb-2"
                  style={{ color: '#aaa', fontFamily: "'JetBrains Mono', monospace" }}
                >
                  房间名称
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="输入房间名称..."
                  className="w-full px-4 py-3 rounded-lg outline-none"
                  style={{
                    background: COLORS.SURFACE,
                    border: `1px solid ${COLORS.PRIMARY}40`,
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                  maxLength={20}
                />
              </div>

              <div>
                <label
                  className="block text-sm mb-2"
                  style={{ color: '#aaa', fontFamily: "'JetBrains Mono', monospace" }}
                >
                  选择赛道
                </label>
                <select
                  value={selectedTrack}
                  onChange={(e) => setSelectedTrack(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg outline-none"
                  style={{
                    background: COLORS.SURFACE,
                    border: `1px solid ${COLORS.PRIMARY}40`,
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                >
                  {tracks.map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className="block text-sm mb-2"
                  style={{ color: '#aaa', fontFamily: "'JetBrains Mono', monospace" }}
                >
                  最大玩家数: {maxPlayers}
                </label>
                <input
                  type="range"
                  min="2"
                  max="8"
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(parseInt(e.target.value))}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>2人</span>
                  <span>8人</span>
                </div>
              </div>

              <div>
                <label
                  className="block text-sm mb-2"
                  style={{ color: '#aaa', fontFamily: "'JetBrains Mono', monospace" }}
                >
                  房间密码 (可选)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="留空表示公开房间"
                  className="w-full px-4 py-3 rounded-lg outline-none"
                  style={{
                    background: COLORS.SURFACE,
                    border: `1px solid ${COLORS.PRIMARY}40`,
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                  maxLength={16}
                />
              </div>
            </div>

            <div className="flex gap-4 mt-8">
              <NeonButton
                onClick={() => setShowCreateModal(false)}
                variant="secondary"
                className="flex-1"
              >
                取消
              </NeonButton>
              <NeonButton
                onClick={handleCreateRoom}
                variant="success"
                className="flex-1"
              >
                创建
              </NeonButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
