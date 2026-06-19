import React from 'react';
import { Users, Lock, Play } from 'lucide-react';
import type { RoomInfo } from '../../../shared/types';
import { COLORS } from '../../../shared/constants';
import { getTrackById } from '../../../shared/tracks/tracks';

interface RoomCardProps {
  room: RoomInfo;
  onJoin: () => void;
}

export const RoomCard: React.FC<RoomCardProps> = ({ room, onJoin }) => {
  const track = getTrackById(room.trackId);
  const isFull = room.players.length >= room.maxPlayers;
  const isRacing = room.status === 'racing' || room.status === 'countdown';

  const statusColors: Record<string, string> = {
    waiting: COLORS.SUCCESS,
    countdown: COLORS.WARNING,
    racing: COLORS.DANGER,
    finished: COLORS.SECONDARY,
  };

  const statusText: Record<string, string> = {
    waiting: '等待中',
    countdown: '准备中',
    racing: '比赛中',
    finished: '已结束',
  };

  return (
    <div
      className="rounded-xl p-5 transition-all duration-300 hover:scale-102 cursor-pointer group"
      style={{
        background: 'linear-gradient(135deg, rgba(26,26,46,0.8) 0%, rgba(18,18,26,0.9) 100%)',
        border: `1px solid ${COLORS.PRIMARY}30`,
        boxShadow: `0 0 20px ${COLORS.PRIMARY}10`,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = `${COLORS.PRIMARY}80`;
        e.currentTarget.style.boxShadow = `0 0 40px ${COLORS.PRIMARY}30`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = `${COLORS.PRIMARY}30`;
        e.currentTarget.style.boxShadow = `0 0 20px ${COLORS.PRIMARY}10`;
      }}
    >
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3
            className="text-xl font-bold mb-1"
            style={{
              color: '#fff',
              fontFamily: "'Orbitron', monospace",
            }}
          >
            {room.name}
          </h3>
          <div className="text-sm text-gray-400" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
            {track?.name || '未知赛道'}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="px-2 py-1 rounded text-xs font-medium"
            style={{
              background: `${statusColors[room.status]}20`,
              color: statusColors[room.status],
              border: `1px solid ${statusColors[room.status]}40`,
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            {statusText[room.status]}
          </span>
          {room.hasPassword && (
            <Lock size={16} style={{ color: COLORS.WARNING }} />
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 mb-4">
        <div className="flex items-center gap-2 text-gray-400">
          <Users size={18} />
          <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>
            {room.players.length}/{room.maxPlayers}
          </span>
        </div>

        <div className="flex -space-x-2">
          {room.players.slice(0, 4).map((player) => (
            <div
              key={player.id}
              className="w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold"
              style={{
                background: player.color,
                borderColor: COLORS.SURFACE,
                boxShadow: `0 0 10px ${player.color}60`,
                color: '#000',
              }}
              title={player.name}
            >
              {player.name.charAt(0).toUpperCase()}
            </div>
          ))}
          {room.players.length > 4 && (
            <div
              className="w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold"
              style={{
                background: COLORS.SURFACE_LIGHT,
                borderColor: COLORS.SURFACE,
                color: '#888',
              }}
            >
              +{room.players.length - 4}
            </div>
          )}
        </div>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onJoin();
        }}
        disabled={isFull || isRacing}
        className="w-full py-2 rounded-lg font-bold transition-all duration-300 flex items-center justify-center gap-2"
        style={{
          background: isFull || isRacing ? '#333' : `${COLORS.PRIMARY}20`,
          border: `2px solid ${isFull || isRacing ? '#555' : COLORS.PRIMARY}`,
          color: isFull || isRacing ? '#666' : COLORS.PRIMARY,
          fontFamily: "'Orbitron', monospace",
          cursor: isFull || isRacing ? 'not-allowed' : 'pointer',
          boxShadow: isFull || isRacing ? 'none' : `0 0 15px ${COLORS.PRIMARY}30`,
        }}
      >
        <Play size={18} />
        {isFull ? '房间已满' : isRacing ? '比赛进行中' : '加入房间'}
      </button>
    </div>
  );
};
